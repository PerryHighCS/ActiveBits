import { readFileSync } from 'node:fs'
import type { IncomingMessage } from 'node:http'
import { stripTypeScriptTypes } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Express, Request, Response } from 'express'
import { rateLimit } from 'express-rate-limit'

/**
 * Agilix Buzz custom questions (Type C) served by ActiveBits.
 *
 * Contract (docs/buzz-custom-question/PROTOCOL.md §0): Buzz's server POSTs `text/xml`
 * `<info id mode isteacher>…</info>` to the question's `Custom:` URL on every render and
 * expects a `<custom>` definition whose `<body>` is one CDATA section of HTML+script.
 *
 * Privacy invariant: the request body carries the student's saved answer. This route reads
 * at most the opening `<info …>` tag (to learn whether the viewer is a teacher), discards
 * the rest unread, and logs no request values beyond the viewer role and mode name.
 */

export const BUZZ_SCREENSHOT_ROUTES = ['/buzz/cq/screenshot', '/buzz/cq/screenshot.xml']
/** Bytes read from the request at most, to find the opening `<info …>` tag. */
export const BUZZ_INFO_TAG_READ_LIMIT = 8 * 1024
export const BUZZ_DISPLAY_MODES = 'Active,Review,Print,ShowBody'

export type BuzzViewerRole = 'teacher' | 'student'

export interface BuzzViewer {
  role: BuzzViewerRole
  /** Buzz render mode from `info@mode` (e.g. `Active`, `Review`), or null when absent. */
  mode: string | null
  infoTagFound: boolean
}

export interface ScreenshotQuestionDefinitions {
  student: Buffer
  teacher: Buffer
}

export interface BuzzCustomQuestionLogEntry {
  component: 'buzz-cq'
  event: 'definition-served' | 'definition-unavailable'
  [key: string]: unknown
}

export type BuzzCustomQuestionLogger = (entry: BuzzCustomQuestionLogEntry) => void

export interface RegisterBuzzCustomQuestionRoutesOptions {
  app: Express
  /** Directory holding `screenshot/`; defaults to `server/buzz-cq`. */
  sourceDir?: string
  logger?: BuzzCustomQuestionLogger
  /** All Buzz traffic arrives from Buzz's servers, so this is a per-Buzz-host budget. */
  rateLimitPerMinute?: number
}

const defaultLogger: BuzzCustomQuestionLogger = (entry) => {
  if (entry.event === 'definition-served') console.log(JSON.stringify(entry))
  else console.error(JSON.stringify(entry))
}

/** Resolve `server/buzz-cq` from either `server/routes` or `server/dist/routes`. */
export function resolveDefaultSourceDir(moduleUrl: string = import.meta.url): string {
  const moduleDir = path.dirname(fileURLToPath(moduleUrl))
  const candidates = [path.resolve(moduleDir, '..', 'buzz-cq'), path.resolve(moduleDir, '..', '..', 'buzz-cq')]
  for (const candidate of candidates) {
    try {
      readFileSync(path.join(candidate, 'screenshot', 'screenshotQuestion.ts'))
      return candidate
    } catch {
      // try the next candidate
    }
  }
  return candidates[0] as string
}

/** Wrap body HTML in a `<custom>` definition. The body must not contain the CDATA terminator. */
export function buildCustomDefinition(bodyHtml: string): Buffer {
  if (bodyHtml.includes(']]>')) throw new Error('Custom question body must not contain "]]>"')
  return Buffer.from(
    '<?xml version="1.0" encoding="utf-8"?>\n'
      + '<custom>\n'
      + `<display>${BUZZ_DISPLAY_MODES}</display>\n`
      + `<body><![CDATA[\n${bodyHtml}\n]]></body>\n`
      + '</custom>\n',
    'utf8',
  )
}

/**
 * Build the student and teacher screenshot-question definitions from the source files.
 * The TypeScript script is type-stripped (erasable syntax only) and inlined.
 */
export function buildScreenshotQuestionDefinitions(sourceDir: string): ScreenshotQuestionDefinitions {
  const dir = path.join(sourceDir, 'screenshot')
  const read = (name: string): string => readFileSync(path.join(dir, name), 'utf8')
  const markup = read('screenshotQuestion.html')
  const gradePanel = read('screenshotQuestionGradePanel.html')
  const css = read('screenshotQuestion.css')
  const script = stripTypeScriptTypes(read('screenshotQuestion.ts'), { mode: 'strip' })

  const build = (role: BuzzViewerRole): Buffer => {
    const html = markup
      .replace('{{GRADING_ATTRIBUTE}}', role === 'teacher' ? ' data-grading="teacher"' : '')
      .replace('{{GRADE_PANEL}}', role === 'teacher' ? gradePanel.trimEnd() : '')
    return buildCustomDefinition(`<style>\n${css}</style>\n${html}<script>\n${script}</script>`)
  }
  return { student: build('student'), teacher: build('teacher') }
}

const INFO_TAG_PATTERN = /<info\b([^>]*)>/i
const ATTRIBUTE_VALUE_PATTERN = (name: string): RegExp => new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i')

/**
 * Read only the viewer role and mode from the opening `<info …>` tag of a Buzz request
 * prefix. Anything after the tag (question, item, submission/answer) is never examined.
 */
export function parseBuzzViewer(prefix: string): BuzzViewer {
  const tag = INFO_TAG_PATTERN.exec(prefix)
  if (!tag) return { role: 'student', mode: null, infoTagFound: false }
  const attributes = tag[1] ?? ''
  const attribute = (name: string): string | null => {
    const match = ATTRIBUTE_VALUE_PATTERN(name).exec(attributes)
    return match ? (match[1] ?? match[2] ?? null) : null
  }
  const isTeacher = /^(?:true|1|yes)$/i.test(attribute('isteacher')?.trim() ?? '')
  const rawMode = attribute('mode')?.trim() ?? ''
  const mode = /^[A-Za-z]{1,32}$/.test(rawMode) ? rawMode : rawMode === '' ? null : 'other'
  return { role: isTeacher ? 'teacher' : 'student', mode, infoTagFound: true }
}

/**
 * Read the request until the opening `<info …>` tag is complete or `limitBytes` have
 * arrived, then stop buffering and discard the rest of the body unread.
 */
export function readBuzzViewer(req: IncomingMessage, limitBytes: number = BUZZ_INFO_TAG_READ_LIMIT): Promise<BuzzViewer> {
  return new Promise((resolve) => {
    if (req.readableEnded) {
      resolve(parseBuzzViewer(''))
      return
    }
    const chunks: Buffer[] = []
    let received = 0
    let settled = false
    const finish = (): void => {
      if (settled) return
      settled = true
      req.off('data', onData)
      const prefix = Buffer.concat(chunks).subarray(0, limitBytes).toString('utf8')
      chunks.length = 0
      // Discard the remainder (which holds the student's answer) without buffering it.
      req.resume()
      resolve(parseBuzzViewer(prefix))
    }
    const onData = (chunk: Buffer): void => {
      chunks.push(chunk)
      received += chunk.length
      if (received >= limitBytes) {
        finish()
        return
      }
      const text = Buffer.concat(chunks).toString('utf8')
      const start = text.search(/<info\b/i)
      if (start !== -1 && text.indexOf('>', start) !== -1) finish()
    }
    req.on('data', onData)
    req.once('end', finish)
    req.once('error', finish)
    req.once('close', finish)
  })
}

function sendDefinition(res: Response, definition: Buffer): void {
  res.status(200)
  res.set({
    'Content-Type': 'application/xml; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(definition)
}

/**
 * Register the screenshot question endpoint. Register before app-wide body parsers (it
 * reads and discards the body itself) and before the SPA fallback.
 */
export function registerBuzzCustomQuestionRoutes({
  app,
  sourceDir = resolveDefaultSourceDir(),
  logger = defaultLogger,
  rateLimitPerMinute = 3000,
}: RegisterBuzzCustomQuestionRoutesOptions): void {
  let definitions: ScreenshotQuestionDefinitions | null = null
  try {
    definitions = buildScreenshotQuestionDefinitions(sourceDir)
  } catch (error) {
    logger({
      component: 'buzz-cq',
      event: 'definition-unavailable',
      question: 'screenshot',
      reason: error instanceof Error ? error.message : String(error),
    })
  }

  const limiter = rateLimit({ windowMs: 60 * 1000, limit: rateLimitPerMinute, standardHeaders: true, legacyHeaders: false })

  app.all(BUZZ_SCREENSHOT_ROUTES, limiter, (req: Request, res: Response) => {
    if (!definitions) {
      req.resume()
      res.status(503).type('text/plain').send('Question unavailable')
      return
    }
    const ready = definitions
    void readBuzzViewer(req).then((viewer) => {
      logger({
        component: 'buzz-cq',
        event: 'definition-served',
        question: 'screenshot',
        method: req.method,
        role: viewer.role,
        mode: viewer.mode,
        infoTagFound: viewer.infoTagFound,
        status: 200,
      })
      if (!res.headersSent && !res.destroyed) sendDefinition(res, viewer.role === 'teacher' ? ready.teacher : ready.student)
    })
  })
}
