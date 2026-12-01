import type { BuzzQuestionPreset } from '../../server/questionTypes.ts'

/**
 * Practice AP CSP Create Task Personalized Project Reference, as a Buzz assessment in
 * text-editor format: passages (`Type: P`) carry the College Board instructions and four
 * screenshot questions (`Type: C`) collect the code segments. The catalog fills in each
 * `Custom:` URL from the host serving `/buzz` and the chosen settings.
 *
 * Item text is copied verbatim into Buzz, so it stays exactly as authored in Buzz.
 */

const PARAGRAPH_STYLE = 'line-height: 1.6; font-size: 15px; font-family: &quot;Segoe UI&quot;, Tahoma, Geneva, Verdana, sans-serif; font-weight: 400; text-align: start; text-transform: none;'

export const PPR_PRESET: BuzzQuestionPreset = {
  label: 'AP CSP Personalized Project Reference (full assessment)',
  description: 'The complete practice PPR: instruction passages plus four screenshot questions (procedure i/ii, list i/ii). Paste it into an empty assessment.',
  items: [
    {
      type: 'P',
      options: ['MaintainQuestionOrder'],
      text: String.raw`[HTML]<h1 style="font-size: 32px; font-family: &quot;Segoe UI&quot;, Tahoma, Geneva, Verdana, sans-serif; text-align: center; text-transform: none;" data-pasted="true">Practice AP CSP Create Task Personalized Project Reference</h1><p style="${PARAGRAPH_STYLE}">To assist in responding to the written response prompts, submit required portions of your code by capturing and pasting program code segments you developed as you completed this task.</p><p style="${PARAGRAPH_STYLE}">Screen captures should not be blurry, and text should be at least 10-point font size. Your code segments should not include any comments. These code segments will be made available to you on exam day only if this component is submitted as final in the AP Digital Portfolio by the deadline.</p><p style="${PARAGRAPH_STYLE}"><strong>Procedure:</strong> Capture and paste two program code segments you developed that contain a student-developed procedure that implements an algorithm used in your program and a call to that procedure.</p>[/HTML]`,
    },
    {
      type: 'C',
      text: String.raw`[HTML]<p style="line-height: 1.6; margin: 0px 0px 10px; font-size: 15px; font-family: &quot;Segoe UI&quot;, Tahoma, Geneva, Verdana, sans-serif; font-weight: 400; text-align: start; text-transform: none;" data-pasted="true">The first program code segment must be a student-developed procedure that:</p>
   <div style="font-family: &quot;Segoe UI&quot;, Tahoma, Geneva, Verdana, sans-serif; font-size: medium; font-weight: 400; text-align: start; text-transform: none;"><label for="requirement-name-type" style=" padding-left: 10px; border-radius: 6px;"><input type="checkbox" style=" margin-top: 3px; width: 18px; height: 18px;"><span style="font-size: 15px; line-height: 1.5;">Defines the procedure's name and return type (if necessary)<br>
   </span></label><label for="requirement-parameters" style=" padding-left: 10px; border-radius: 6px;"><input type="checkbox" style=" margin-top: 3px; width: 18px; height: 18px;"><span style="font-size: 15px; line-height: 1.5;">Contains and uses one or more parameters that have an effect on the functionality of the procedure<br>
   </span></label><label for="requirement-algorithm" style=" padding-left: 10px; border-radius: 6px;"><input type="checkbox" style=" margin-top: 3px; width: 18px; height: 18px;"><span style="font-size: 15px; line-height: 1.5;">Implements an algorithm that includes sequencing, selection, and iteration</span></label>
   </div><p></p>[/HTML]`,
    },
    {
      type: 'C',
      text: String.raw`[HTML]<p style="${PARAGRAPH_STYLE}">The second program code segment must show where your student-developed procedure is being called in your program.</p>[/HTML]`,
    },
    {
      type: 'P',
      text: String.raw`[HTML]<p style="${PARAGRAPH_STYLE}" data-pasted="true"><strong>List:</strong> Capture and paste two program code segments you developed during the administration of this task that contain a list (or other collection type) being used to manage complexity in your program.</p>[/HTML]`,
    },
    {
      type: 'C',
      text: String.raw`[HTML]<p style="${PARAGRAPH_STYLE}" data-pasted="true">The first program code segment must show how data has been stored in the list.</p>[/HTML]`,
    },
    {
      type: 'C',
      text: String.raw`[HTML]<p style="${PARAGRAPH_STYLE}">The second program code segment must show the data in the same list being used, such as creating new data from the existing data or accessing multiple elements in the list, as part of fulfilling the program's purpose.</p>[/HTML]`,
    },
  ],
}
