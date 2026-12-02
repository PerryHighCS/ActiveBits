import { readFileSync } from 'node:fs'
import type { BuzzQuestionPreset } from '../../server/questionTypes.ts'

/**
 * Practice AP CSP Create Task Personalized Project Reference, as a Buzz assessment in
 * text-editor format: a Name question (`Type: F`; neither the questions nor the template can
 * read the student's name from Buzz), then four screenshot questions (`Type: C`) titled only with their section,
 * plus an assessment template (`pprTemplate.html`) that carries the College Board
 * instructions on screen, hides them in print and prints the screenshots at full size.
 * The catalog fills in each `Custom:` URL from the host serving `/buzz`.
 */

export const PPR_TEMPLATE_FILE_NAME = 'ppr-assessment-template.html'

export const PPR_PRESET: BuzzQuestionPreset = {
  label: 'AP CSP Personalized Project Reference (full assessment)',
  description: 'A Name question, then four screenshot questions: Procedure (i)/(ii) and List (i)/(ii). Paste them into an empty assessment, then upload the assessment template (Settings > Advanced assessment options > Upload resource). The template shows the College Board instructions while students answer; printouts show only the name, the question titles and full-size screenshots.',
  items: [
    // Buzz sizes a fill-in-the-blank answer box from the underscores in its prompt (40 here).
    // No `a.` answer line: the formatter trims text, and Buzz needs `a. ` with its trailing space.
    { type: 'F', text: `Name: ${'_'.repeat(40)}` },
    { type: 'C', options: ['MaintainQuestionOrder'], text: 'Procedure (i)' },
    { type: 'C', text: 'Procedure (ii)' },
    { type: 'C', text: 'List (i)' },
    { type: 'C', text: 'List (ii)' },
  ],
  template: {
    fileName: PPR_TEMPLATE_FILE_NAME,
    html: readFileSync(new URL('./pprTemplate.html', import.meta.url), 'utf8'),
  },
}
