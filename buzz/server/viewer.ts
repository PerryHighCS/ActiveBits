import type { IncomingMessage } from 'node:http'

/**
 * Who is viewing a Buzz custom question, read from the opening `<info …>` tag that Buzz's
 * server POSTs to the question URL on every render (docs/PROTOCOL.md §0.2).
 *
 * Privacy invariant: everything after the opening tag (question, item, and the student's
 * saved answer) is never examined, buffered beyond the read limit, logged or stored.
 */

/** Bytes read from the request at most, to find the opening `<info …>` tag. */
export const BUZZ_INFO_TAG_READ_LIMIT = 8 * 1024

export type BuzzViewerRole = 'teacher' | 'student'

export interface BuzzViewer {
  role: BuzzViewerRole
  /** Buzz render mode from `info@mode` (e.g. `Active`, `Review`), `other`, or null when absent. */
  mode: string | null
  infoTagFound: boolean
}

const INFO_TAG_PATTERN = /<info\b([^>]*)>/i
const ISTEACHER_PATTERN = /\bisteacher\s*=\s*(?:"([^"]*)"|'([^']*)')/i
const MODE_PATTERN = /\bmode\s*=\s*(?:"([^"]*)"|'([^']*)')/i

function attributeValue(attributes: string, pattern: RegExp): string | null {
  const match = pattern.exec(attributes)
  return match ? (match[1] ?? match[2] ?? null) : null
}

/** Read only the viewer role and mode from the opening `<info …>` tag of a request prefix. */
export function parseBuzzViewer(prefix: string): BuzzViewer {
  const tag = INFO_TAG_PATTERN.exec(prefix)
  if (!tag) return { role: 'student', mode: null, infoTagFound: false }
  const attributes = tag[1] ?? ''
  const isTeacher = /^(?:true|1|yes)$/i.test(attributeValue(attributes, ISTEACHER_PATTERN)?.trim() ?? '')
  const rawMode = attributeValue(attributes, MODE_PATTERN)?.trim() ?? ''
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
      // Copy only the bytes still within the limit: never retain the rest of a large chunk,
      // which can hold the student's answer.
      const take = Buffer.from(chunk.subarray(0, Math.max(0, limitBytes - received)))
      chunks.push(take)
      received += take.length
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
