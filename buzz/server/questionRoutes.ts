import type { Express, Request, Response } from 'express'
import { rateLimit } from 'express-rate-limit'
import { definitionForRole, type BuzzQuestionDefinitions, type BuzzQuestionType } from './questionTypes.ts'
import { readBuzzViewer } from './viewer.ts'

/**
 * `ALL /buzz/cq/<id>` (and `<id>.xml`) for every registered question type.
 *
 * Contract (docs/PROTOCOL.md §0): Buzz's server POSTs `text/xml` `<info id mode isteacher>…`
 * on every render and expects a `<custom>` definition back. The route reads only the
 * opening `<info>` tag (viewer role), discards the rest unread, and logs no request values
 * beyond the role and mode name.
 */

export interface BuzzLogEntry {
  component: 'buzz-cq'
  event: string
  [key: string]: unknown
}

export type BuzzLogger = (entry: BuzzLogEntry) => void

export const defaultBuzzLogger: BuzzLogger = (entry) => {
  if (entry.event.endsWith('-unavailable') || entry.event.endsWith('-failed')) console.error(JSON.stringify(entry))
  else console.log(JSON.stringify(entry))
}

export function questionRoutePaths(id: string): string[] {
  return [`/buzz/cq/${id}`, `/buzz/cq/${id}.xml`]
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

export interface RegisterQuestionRoutesOptions {
  app: Express
  questionTypes: readonly BuzzQuestionType[]
  logger?: BuzzLogger
  /** All Buzz traffic arrives from Buzz's servers, so this is a per-Buzz-host budget. */
  rateLimitPerMinute?: number
}

/**
 * Register one endpoint per question type. A type whose `build()` fails is logged as
 * `definition-unavailable` and answers 503; other types are unaffected.
 */
export function registerQuestionRoutes({
  app,
  questionTypes,
  logger = defaultBuzzLogger,
  rateLimitPerMinute = 3000,
}: RegisterQuestionRoutesOptions): void {
  const limiter = rateLimit({ windowMs: 60 * 1000, limit: rateLimitPerMinute, standardHeaders: true, legacyHeaders: false })

  for (const type of questionTypes) {
    let definitions: BuzzQuestionDefinitions | null = null
    try {
      definitions = type.build()
    } catch (error) {
      logger({
        component: 'buzz-cq',
        event: 'definition-unavailable',
        question: type.id,
        reason: error instanceof Error ? error.message : String(error),
      })
    }

    app.all(questionRoutePaths(type.id), limiter, (req: Request, res: Response) => {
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
          question: type.id,
          method: req.method,
          role: viewer.role,
          mode: viewer.mode,
          infoTagFound: viewer.infoTagFound,
          status: 200,
        })
        if (!res.headersSent && !res.destroyed) sendDefinition(res, definitionForRole(ready, viewer.role))
      })
    })
  }
}
