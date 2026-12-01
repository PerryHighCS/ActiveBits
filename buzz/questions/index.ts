import type { BuzzQuestionType } from '../server/questionTypes.ts'
import { screenshotQuestionType } from './screenshot/index.ts'

/**
 * Registered Buzz custom question types. To add one, create `buzz/questions/<id>/index.ts`
 * exporting a `BuzzQuestionType` and list it here; it gets `/buzz/cq/<id>` and a catalog card.
 */
export const BUZZ_QUESTION_TYPES: readonly BuzzQuestionType[] = [screenshotQuestionType]
