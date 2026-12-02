import type { BuzzViewerRole } from './viewer.ts'

/**
 * Registry contract for Buzz custom question types served by ActiveBits.
 *
 * Each type lives in `buzz/questions/<id>/` and exports a `BuzzQuestionType`. Adding one to
 * `buzz/questions/index.ts` gives it an endpoint at `/buzz/cq/<id>` (and `<id>.xml`) and a
 * card with copyable Buzz question text on the `/buzz` catalog page.
 */

/**
 * One item in Buzz's text-editor format: a `Type: C` question that uses this type's
 * `Custom:` URL, a `Type: F` fill-in-the-blank question (Buzz's own, e.g. the student's
 * name), or a `Type: P` passage (instructions between questions).
 */
export interface BuzzPresetItem {
  type: 'C' | 'F' | 'P'
  /** Item text after the number, copied verbatim (may be `[HTML]…[/HTML]`, multi-line). */
  text: string
  /** Values for an `Options:` line, e.g. `['MaintainQuestionOrder']`. */
  options?: readonly string[]
}

/** A Buzz assessment template (HTML with `<a:question />` slots) offered with a preset. */
export interface BuzzAssessmentTemplate {
  /** Download name, also the path under `/buzz/templates/`; lowercase, ends in `.html`. */
  fileName: string
  html: string
}

export interface BuzzQuestionPreset {
  /** Short label for the copy button, e.g. "Single question". */
  label: string
  description?: string
  /** Items in order; numbered `1)`, `2)`… across questions and passages in the copied text. */
  items: readonly BuzzPresetItem[]
  /** Optional assessment template to upload alongside the pasted items. */
  template?: BuzzAssessmentTemplate
}

export const TEMPLATE_FILE_NAME_PATTERN = /^[a-z0-9][a-z0-9-]*\.html$/

/** Shorthand for presets made only of custom questions. */
export function customQuestionItems(...texts: string[]): BuzzPresetItem[] {
  return texts.map((text) => ({ type: 'C', text }))
}

/**
 * An integer setting for a question type, chosen per Buzz question through the query
 * string of its `Custom:` URL (e.g. `/buzz/cq/screenshot?max=2`) and offered as an input
 * on the `/buzz` catalog.
 */
export interface BuzzQuestionOption {
  /** Query parameter name: a lowercase letter followed by letters or digits. */
  name: string
  label: string
  description?: string
  default: number
  min: number
  max: number
}

export type BuzzQuestionOptionValues = Readonly<Record<string, number>>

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
  options?: readonly BuzzQuestionOption[]
  /**
   * Build the `<custom>` definition served to each viewer role for resolved option values
   * (every declared option present, in range). Cached per distinct option set.
   */
  build(options: BuzzQuestionOptionValues): BuzzQuestionDefinitions
}

export interface ResolvedQuestionOptions {
  values: BuzzQuestionOptionValues
  /** Option names that were given but invalid (non-integer or out of range) and fell back. */
  invalid: string[]
}

const OPTION_NAME_PATTERN = /^[a-z][a-zA-Z0-9]{0,31}$/
const INTEGER_PATTERN = /^-?\d{1,9}$/

/**
 * Resolve a type's options from query parameters. Missing or invalid values use the
 * default; unknown parameters are ignored. This is the single rule shared by the endpoint
 * and the catalog.
 */
export function resolveQuestionOptions(type: BuzzQuestionType, params: URLSearchParams): ResolvedQuestionOptions {
  const values: Record<string, number> = {}
  const invalid: string[] = []
  for (const option of type.options ?? []) {
    const raw = params.get(option.name)
    const parsed = raw !== null && INTEGER_PATTERN.test(raw.trim()) ? Number(raw.trim()) : Number.NaN
    if (raw !== null && !(parsed >= option.min && parsed <= option.max)) invalid.push(option.name)
    values[option.name] = parsed >= option.min && parsed <= option.max ? parsed : option.default
  }
  return { values, invalid }
}

/** Query string for non-default option values (`''` when all are defaults), in declaration order. */
export function formatQuestionOptionsQuery(type: BuzzQuestionType, values: BuzzQuestionOptionValues): string {
  const params = new URLSearchParams()
  for (const option of type.options ?? []) {
    const value = values[option.name]
    if (value !== undefined && value !== option.default) params.set(option.name, String(value))
  }
  const query = params.toString()
  return query === '' ? '' : `?${query}`
}

export function defaultQuestionOptions(type: BuzzQuestionType): BuzzQuestionOptionValues {
  return resolveQuestionOptions(type, new URLSearchParams()).values
}

export const BUZZ_QUESTION_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function definitionForRole(definitions: BuzzQuestionDefinitions, role: BuzzViewerRole): Buffer {
  return role === 'teacher' ? definitions.teacher : definitions.student
}

/** Throw on duplicate or malformed ids, so a bad registration fails tests and startup logs. */
export function validateQuestionTypes(types: readonly BuzzQuestionType[]): void {
  const seen = new Set<string>()
  const templateNames = new Set<string>()
  for (const type of types) {
    if (!BUZZ_QUESTION_ID_PATTERN.test(type.id)) throw new Error(`Invalid Buzz question id "${type.id}"`)
    if (seen.has(type.id)) throw new Error(`Duplicate Buzz question id "${type.id}"`)
    if (type.presets.length === 0) throw new Error(`Buzz question "${type.id}" needs at least one preset`)
    for (const preset of type.presets) {
      if (!preset.items.some((item) => item.type === 'C')) throw new Error(`Preset "${preset.label}" of Buzz question "${type.id}" has no custom question`)
      for (const item of preset.items) {
        if (item.text.trim() === '') throw new Error(`Preset "${preset.label}" of Buzz question "${type.id}" has an empty item`)
        if ((item.options ?? []).some((value) => !/^[A-Za-z]+$/.test(value))) throw new Error(`Preset "${preset.label}" of Buzz question "${type.id}" has an invalid Options value`)
      }
      if (preset.template) {
        const { fileName, html } = preset.template
        if (!TEMPLATE_FILE_NAME_PATTERN.test(fileName)) throw new Error(`Invalid template file name "${fileName}" on Buzz question "${type.id}"`)
        if (templateNames.has(fileName)) throw new Error(`Duplicate template file name "${fileName}"`)
        templateNames.add(fileName)
        if (!html.includes('<a:question')) throw new Error(`Template "${fileName}" on Buzz question "${type.id}" has no <a:question /> slot`)
      }
    }
    const optionNames = new Set<string>()
    for (const option of type.options ?? []) {
      if (!OPTION_NAME_PATTERN.test(option.name)) throw new Error(`Invalid option name "${option.name}" on Buzz question "${type.id}"`)
      if (optionNames.has(option.name)) throw new Error(`Duplicate option "${option.name}" on Buzz question "${type.id}"`)
      const integers = [option.min, option.max, option.default].every(Number.isSafeInteger)
      if (!integers || option.min > option.max || option.default < option.min || option.default > option.max) {
        throw new Error(`Option "${option.name}" on Buzz question "${type.id}" needs integer min <= default <= max`)
      }
      optionNames.add(option.name)
    }
    seen.add(type.id)
  }
}
