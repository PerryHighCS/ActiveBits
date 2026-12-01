import type { BuzzViewerRole } from './viewer.ts'

/**
 * Registry contract for Buzz custom question types served by ActiveBits.
 *
 * Each type lives in `buzz/questions/<id>/` and exports a `BuzzQuestionType`. Adding one to
 * `buzz/questions/index.ts` gives it an endpoint at `/buzz/cq/<id>` (and `<id>.xml`) and a
 * card with copyable Buzz question text on the `/buzz` catalog page.
 */

export interface BuzzQuestionPreset {
  /** Short label for the copy button, e.g. "Single question" or "AP CSP PPR (4 questions)". */
  label: string
  description?: string
  /** Question prompts, one Buzz question each; numbered `1)`, `2)`… in the copied text. */
  questions: readonly string[]
}

export interface BuzzQuestionDefinitions {
  student: Buffer
  teacher: Buffer
}

export interface BuzzQuestionType {
  /** URL slug: lowercase letters, digits and hyphens. */
  id: string
  title: string
  description: string
  presets: readonly BuzzQuestionPreset[]
  /** Build the `<custom>` definition served to each viewer role. Called once at startup. */
  build(): BuzzQuestionDefinitions
}

export const BUZZ_QUESTION_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function definitionForRole(definitions: BuzzQuestionDefinitions, role: BuzzViewerRole): Buffer {
  return role === 'teacher' ? definitions.teacher : definitions.student
}

/** Throw on duplicate or malformed ids, so a bad registration fails tests and startup logs. */
export function validateQuestionTypes(types: readonly BuzzQuestionType[]): void {
  const seen = new Set<string>()
  for (const type of types) {
    if (!BUZZ_QUESTION_ID_PATTERN.test(type.id)) throw new Error(`Invalid Buzz question id "${type.id}"`)
    if (seen.has(type.id)) throw new Error(`Duplicate Buzz question id "${type.id}"`)
    if (type.presets.length === 0) throw new Error(`Buzz question "${type.id}" needs at least one preset`)
    seen.add(type.id)
  }
}
