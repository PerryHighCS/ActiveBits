import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { fileURLToPath } from 'node:url'
import { buildCustomDefinition } from '../../server/customDefinition.ts'
import type { BuzzQuestionDefinitions, BuzzQuestionOption, BuzzQuestionOptionValues, BuzzQuestionType } from '../../server/questionTypes.ts'
import type { BuzzViewerRole } from '../../server/viewer.ts'

/**
 * Screenshot response: students add up to 3 screenshots, saved in Buzz through
 * `CQ.setAnswer`. Teacher-only grading in points. Answer format and rules:
 * .agent/knowledge/data-contracts.md ("Buzz screenshot custom question").
 */

const clientFile = (name: string): string => fileURLToPath(new URL(`./client/${name}`, import.meta.url))

/**
 * Screenshots per question. The upper bound keeps each image's share of the ~1.9 M
 * character answer budget usable (about 315 K characters at 6); the client script uses the
 * same cap when reading saved answers.
 */
export const SCREENSHOT_MAX_OPTION: BuzzQuestionOption = {
  name: 'max',
  label: 'Screenshots allowed',
  description: 'How many screenshots a student can add to this question.',
  default: 3,
  min: 1,
  max: 6,
}

export function buildScreenshotDefinitions(options: BuzzQuestionOptionValues = {}): BuzzQuestionDefinitions {
  const requested = options[SCREENSHOT_MAX_OPTION.name] ?? SCREENSHOT_MAX_OPTION.default
  const maxImages = Number.isSafeInteger(requested) && requested >= SCREENSHOT_MAX_OPTION.min && requested <= SCREENSHOT_MAX_OPTION.max
    ? requested
    : SCREENSHOT_MAX_OPTION.default
  const read = (name: string): string => readFileSync(clientFile(name), 'utf8')
  const markup = read('screenshotQuestion.html')
  const gradePanel = read('screenshotQuestionGradePanel.html')
  const css = read('screenshotQuestion.css')
  // The browser script is erasable-only TypeScript; inline it as plain JavaScript.
  const script = stripTypeScriptTypes(read('screenshotQuestion.ts'), { mode: 'strip' })

  const build = (role: BuzzViewerRole): Buffer => {
    const html = markup
      .replace('{{GRADING_ATTRIBUTE}}', role === 'teacher' ? ' data-grading="teacher"' : '')
      .replace('{{GRADE_PANEL}}', role === 'teacher' ? gradePanel.trimEnd() : '')
      .replace('{{MAX_IMAGES}}', String(maxImages))
      .replace('{{MAX_IMAGES_TEXT}}', maxImages === 1 ? 'One screenshot.' : `Up to ${maxImages} screenshots.`)
    return buildCustomDefinition(`<style>\n${css}</style>\n${html}<script>\n${script}</script>`)
  }
  return { student: build('student'), teacher: build('teacher') }
}

export const screenshotQuestionType: BuzzQuestionType = {
  id: 'screenshot',
  title: 'Screenshot response',
  description: 'Students add screenshot files (up to 3 by default; set 1–6 below) with an Add screenshots button or drag and drop (no pasting, matching the AP PPR interface). Images are stored in Buzz with the attempt. Teachers grade in points from the submission view; screenshots print at full size.',
  presets: [
    {
      label: 'Single question',
      description: 'Replace the prompt with your own instructions.',
      questions: ['Capture and upload a screenshot of your program code.'],
    },
    {
      label: 'AP CSP Personalized Project Reference (4 questions)',
      description: 'One question per code segment, with the College Board requirements in each prompt.',
      questions: [
        "Procedure (i): Capture and upload the program code segment that is your student-developed procedure. It must define the procedure's name and return type (if necessary), contain and use one or more parameters that have an effect on the functionality of the procedure, and implement an algorithm that includes sequencing, selection, and iteration. Do not include comments; text must be at least 10-point.",
        'Procedure (ii): Capture and upload the program code segment that shows where your student-developed procedure is being called in your program.',
        'List (i): Capture and upload the program code segment that shows how data has been stored in the list (or other collection type) used to manage complexity in your program.',
        "List (ii): Capture and upload the program code segment that shows the data in the same list being used, such as creating new data from the existing data or accessing multiple elements in the list, as part of fulfilling the program's purpose.",
      ],
    },
  ],
  options: [SCREENSHOT_MAX_OPTION],
  build: buildScreenshotDefinitions,
}
