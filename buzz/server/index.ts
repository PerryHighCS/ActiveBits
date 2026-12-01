import type { Express } from 'express'
import { BUZZ_QUESTION_TYPES } from '../questions/index.ts'
import { registerCatalogRoute } from './catalog.ts'
import { registerBuzzCustomQuestionProbeRoutes } from './probe/probeRoute.ts'
import { defaultBuzzLogger, registerQuestionRoutes, type BuzzLogger } from './questionRoutes.ts'
import { validateQuestionTypes, type BuzzQuestionType } from './questionTypes.ts'

/**
 * Entry point of the ActiveBits Buzz integration (loaded by
 * `server/integrations/buzzIntegration.ts`). Registers:
 * - `ALL /buzz/cq/<id>` for each registered question type,
 * - `GET /buzz`, the catalog with copyable Buzz question text,
 * - `ALL /buzz/cq/:probe`, the temporary protocol probe.
 *
 * Must be registered before app-wide body parsers: these routes read or discard request
 * bodies themselves.
 */

export interface RegisterBuzzRoutesOptions {
  app: Express
  logger?: BuzzLogger
  questionTypes?: readonly BuzzQuestionType[]
}

export function registerBuzzRoutes({
  app,
  logger = defaultBuzzLogger,
  questionTypes = BUZZ_QUESTION_TYPES,
}: RegisterBuzzRoutesOptions): void {
  validateQuestionTypes(questionTypes)
  registerQuestionRoutes({ app, questionTypes, logger })
  registerCatalogRoute(app, questionTypes)
  // Temporary diagnostic, after the question routes so `/buzz/cq/<id>` wins over `:probe`.
  registerBuzzCustomQuestionProbeRoutes({ app })
}
