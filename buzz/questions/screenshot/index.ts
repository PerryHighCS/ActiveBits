import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { fileURLToPath } from 'node:url'
import { buildCustomDefinition } from '../../server/customDefinition.ts'
import type { BuzzQuestionDefinitions, BuzzQuestionType } from '../../server/questionTypes.ts'
import type { BuzzViewerRole } from '../../server/viewer.ts'

/**
 * Screenshot response: students add up to 3 screenshots, saved in Buzz through
 * `CQ.setAnswer`. Teacher-only grading in points. Answer format and rules:
 * .agent/knowledge/data-contracts.md ("Buzz screenshot custom question").
 */

const clientFile = (name: string): string => fileURLToPath(new URL(`./client/${name}`, import.meta.url))

export function buildScreenshotDefinitions(): BuzzQuestionDefinitions {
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
    return buildCustomDefinition(`<style>\n${css}</style>\n${html}<script>\n${script}</script>`)
  }
  return { student: build('student'), teacher: build('teacher') }
}

export const screenshotQuestionType: BuzzQuestionType = {
  id: 'screenshot',
  title: 'Screenshot response',
  description: 'Students add up to 3 screenshot files with an Add screenshots button (no pasting, matching the AP PPR interface). Images are stored in Buzz with the attempt. Teachers grade in points from the submission view; screenshots print at full size.',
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
  build: buildScreenshotDefinitions,
}
