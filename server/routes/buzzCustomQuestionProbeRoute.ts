import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { IncomingMessage } from 'node:http'
import type { Express, Request, Response } from 'express'
import { rateLimit } from 'express-rate-limit'
import { describeRequestBody, normalizeContentType, redactName, type BodyShape } from './buzzProbeRequestShape.js'

/**
 * Agilix Buzz custom-question (Type C) protocol-discovery probe.
 *
 * Buzz's question `Custom:` URL is fetched by Buzz's *server* (method and payload
 * unknown), which must return a `<custom>` definition (`body`, `display`, ...). This
 * route accepts any method, logs only the redacted *shape* of the request, and
 * responds with a static probe definition copied byte-for-byte from
 * PerryHighCS/codeprinter `public/buzz/sandbox/probe-{a,b}.xml`.
 *
 * Stateless: no request body or value is stored or logged.
 *
 * Temporary diagnostic (see `.agent/plans/buzz-custom-question-probe.md`):
 * owner: Buzz CQ protocol discovery; cleanup: remove once the Buzz request/response
 * contract is recorded and a production custom-question endpoint replaces the probe.
 */

export const BUZZ_CQ_PROBE_ROUTE = '/buzz/cq/:probe'
export const BUZZ_CQ_PROBE_BODY_LIMIT_BYTES = 4 * 1024 * 1024
export const BUZZ_CQ_PROBE_FILES: Readonly<Record<string, string>> = Object.freeze({
  'probe-a': 'probe-a.xml',
  'probe-b': 'probe-b.xml',
})

export interface BuzzCqProbeLogEntry {
  component: 'buzz-cq-probe'
  event: 'request' | 'body-rejected' | 'probe-unavailable'
  [key: string]: unknown
}

export type BuzzCqProbeLogger = (entry: BuzzCqProbeLogEntry) => void

export interface RegisterBuzzCustomQuestionProbeRoutesOptions {
  app: Express
  /** Directory holding the probe XML files; defaults to `server/buzz-cq-probes`. */
  probeDir?: string
  logger?: BuzzCqProbeLogger
  /** Requests per minute per client before 429; defaults to 120. */
  rateLimitPerMinute?: number
}

const defaultLogger: BuzzCqProbeLogger = (entry) => {
  if (entry.event === 'request') {
    console.log(JSON.stringify(entry))
  } else {
    console.error(JSON.stringify(entry))
  }
}

/**
 * Resolve the probe directory from either the source tree (`server/routes`) or the
 * compiled tree (`server/dist/routes`). Both resolve to `server/buzz-cq-probes`.
 */
export function resolveDefaultProbeDir(moduleUrl: string = import.meta.url): string {
  const moduleDir = path.dirname(fileURLToPath(moduleUrl))
  const candidates = [
    path.resolve(moduleDir, '..', 'buzz-cq-probes'),
    path.resolve(moduleDir, '..', '..', 'buzz-cq-probes'),
  ]
  for (const candidate of candidates) {
    try {
      readFileSync(path.join(candidate, BUZZ_CQ_PROBE_FILES['probe-a'] ?? ''))
      return candidate
    } catch {
      // try the next candidate
    }
  }
  return candidates[0] as string
}

/** Load each probe definition as raw bytes so it is served byte-for-byte. */
export function loadProbeDefinitions(probeDir: string): Map<string, Buffer> {
  const loaded = new Map<string, Buffer>()
  for (const [probe, fileName] of Object.entries(BUZZ_CQ_PROBE_FILES)) {
    loaded.set(probe, readFileSync(path.join(probeDir, fileName)))
  }
  return loaded
}

/** Header names only, in the original casing Buzz sent, deduplicated and sorted. */
function collectHeaderNames(req: Request): string[] {
  const names = new Set<string>()
  for (let i = 0; i < req.rawHeaders.length; i += 2) {
    const name = req.rawHeaders[i]
    if (name) names.add(redactName(name))
  }
  return [...names].sort()
}

function collectQueryParamNames(req: Request): string[] {
  const queryIndex = req.originalUrl.indexOf('?')
  if (queryIndex === -1) return []
  const names = new Set<string>()
  for (const name of new URLSearchParams(req.originalUrl.slice(queryIndex + 1)).keys()) {
    names.add(redactName(name))
  }
  return [...names].sort()
}

function describeRequestMeta(req: Request, probe: string): Record<string, unknown> {
  const declaredLength = Number(req.headers['content-length'])
  return {
    probe: redactName(probe),
    method: req.method,
    contentType: normalizeContentType(req.headers['content-type']),
    declaredContentLength: Number.isFinite(declaredLength) ? declaredLength : null,
    transferEncoding: req.headers['transfer-encoding'] ? redactName(String(req.headers['transfer-encoding'])) : null,
    headerNames: collectHeaderNames(req),
    queryParamNames: collectQueryParamNames(req),
  }
}

function sendProbe(res: Response, definition: Buffer): void {
  res.status(200)
  res.set({
    'Content-Type': 'application/xml; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Access-Control-Allow-Origin': '*',
  })
  res.end(definition)
}

export type RawBodyResult =
  | { ok: true; bytes: Buffer }
  | { ok: false; reason: 'entity.too.large' | 'request.aborted' | 'stream.error' }

/**
 * Read a request body straight from the stream, up to `limitBytes`.
 *
 * The probe reads the stream itself instead of using `req.body`, so it sees every content
 * type (JSON included) regardless of app-wide parsers, and never handles a value whose
 * type a client could change. Resolves exactly once; never rejects.
 */
export function readRequestBody(req: IncomingMessage, limitBytes: number): Promise<RawBodyResult> {
  return new Promise((resolve) => {
    // A body already consumed by another reader would never emit 'end' again.
    if (req.readableEnded) {
      resolve({ ok: true, bytes: Buffer.alloc(0) })
      return
    }
    const chunks: Buffer[] = []
    let received = 0
    let settled = false
    const finish = (result: RawBodyResult): void => {
      if (settled) return
      settled = true
      req.off('data', onData)
      resolve(result)
    }
    const onData = (chunk: Buffer): void => {
      received += chunk.length
      if (received > limitBytes) {
        chunks.length = 0
        finish({ ok: false, reason: 'entity.too.large' })
        req.resume()
        return
      }
      chunks.push(chunk)
    }
    req.on('data', onData)
    req.once('end', () => finish({ ok: true, bytes: Buffer.concat(chunks) }))
    req.once('error', () => finish({ ok: false, reason: 'stream.error' }))
    req.once('close', () => {
      if (!req.complete) finish({ ok: false, reason: 'request.aborted' })
    })
  })
}

/**
 * Register `ALL /buzz/cq/:probe`. Register it before app-wide body parsers (so it reads
 * every body itself) and before the SPA static fallback.
 */
export function registerBuzzCustomQuestionProbeRoutes({
  app,
  probeDir = resolveDefaultProbeDir(),
  logger = defaultLogger,
  rateLimitPerMinute = 120,
}: RegisterBuzzCustomQuestionProbeRoutesOptions): void {
  let definitions: Map<string, Buffer> | null = null
  try {
    definitions = loadProbeDefinitions(probeDir)
  } catch (error) {
    logger({
      component: 'buzz-cq-probe',
      event: 'probe-unavailable',
      reason: error instanceof Error ? error.message : String(error),
    })
  }

  const limiter = rateLimit({
    windowMs: 60 * 1000,
    limit: rateLimitPerMinute,
    standardHeaders: true,
    legacyHeaders: false,
  })

  app.all<{ probe: string }>(BUZZ_CQ_PROBE_ROUTE, limiter, (req, res) => {
    // Accept both `/buzz/cq/probe-a` and `/buzz/cq/probe-a.xml`.
    const probe = req.params.probe.replace(/\.xml$/i, '')
    const definition = definitions?.get(probe)
    if (!definition) {
      res.status(definitions ? 404 : 503).type('text/plain').send(definitions ? 'Unknown probe' : 'Probe unavailable')
      return
    }

    const meta = describeRequestMeta(req, probe)

    if (req.method === 'OPTIONS') {
      logger({ component: 'buzz-cq-probe', event: 'request', ...meta, body: { kind: 'empty', length: 0 }, status: 204 })
      res.status(204).set({
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': '*',
        'Access-Control-Max-Age': '600',
      }).end()
      return
    }

    void readRequestBody(req, BUZZ_CQ_PROBE_BODY_LIMIT_BYTES).then((result) => {
      if (!result.ok) {
        // Still answer with the probe: discovery cares more about the response than the body.
        logger({ component: 'buzz-cq-probe', event: 'body-rejected', ...meta, reason: result.reason, status: 200 })
        if (result.reason === 'entity.too.large') res.set('Connection', 'close')
        if (!res.headersSent && !res.destroyed) sendProbe(res, definition)
        return
      }

      let body: BodyShape
      try {
        body = describeRequestBody(req.headers['content-type'], result.bytes)
      } catch (describeError) {
        body = { kind: 'text', length: result.bytes.length }
        logger({
          component: 'buzz-cq-probe',
          event: 'body-rejected',
          ...meta,
          reason: describeError instanceof Error ? describeError.name : 'describe-failed',
          status: 200,
        })
      }
      logger({ component: 'buzz-cq-probe', event: 'request', ...meta, body, status: 200 })
      sendProbe(res, definition)
    })
  })
}
