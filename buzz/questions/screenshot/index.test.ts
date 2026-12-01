import test from 'node:test'
import assert from 'node:assert/strict'
import { describeXml } from '../../server/probe/requestShape.ts'
import { readFileSync } from 'node:fs'
import { buildScreenshotDefinitions, SCREENSHOT_MAX_OPTION, screenshotQuestionType } from './index.ts'
import { validateQuestionTypes } from '../../server/questionTypes.ts'
import { formatBuzzQuestionSpec } from '../../server/catalog.ts'
import { PPR_PRESET } from './pprPreset.ts'

const definitions = buildScreenshotDefinitions()
const bodyOf = (definition: Buffer): string => {
  const text = definition.toString('utf8')
  return text.slice(text.indexOf('<![CDATA[') + 9, text.indexOf(']]>'))
}

void test('student and teacher definitions are single-CDATA <custom> documents; only teachers get grading', () => {
  for (const [role, definition] of Object.entries(definitions)) {
    const shape = describeXml(definition.toString('utf8'))
    assert.deepEqual(shape.elements.map((e) => e.path), ['custom', 'custom/display', 'custom/body'], role)
    assert.equal(shape.cdataSections, 1, role)
    const body = bodyOf(definition)
    assert.match(body, /@media print/)
    assert.ok(!/:\s*ScreenshotImage\b/.test(body), 'script must be type-stripped')
  }
  const rootTag = (definition: Buffer): string => /<div id="abshot-\$QUESTIONID\$"[^>]*>/.exec(bodyOf(definition))?.[0] ?? ''
  assert.equal(rootTag(definitions.teacher), '<div id="abshot-$QUESTIONID$" class="abshot" data-max-images="3" data-grading="teacher">')
  assert.equal(rootTag(definitions.student), '<div id="abshot-$QUESTIONID$" class="abshot" data-max-images="3">')
  assert.match(bodyOf(definitions.teacher), /data-abshot="grade"/)
  assert.ok(!bodyOf(definitions.student).includes('data-abshot="grade"'))
})

void test('the max option sets the root data attribute and help text', () => {
  const cases: Array<[Record<string, number>, string, string]> = [
    [{}, '3', 'Up to 3 screenshots.'],
    [{ max: 1 }, '1', 'One screenshot.'],
    [{ max: 6 }, '6', 'Up to 6 screenshots.'],
    [{ max: 99 }, '3', 'Up to 3 screenshots.'],
  ]
  for (const [options, attribute, help] of cases) {
    const body = bodyOf(buildScreenshotDefinitions(options).student)
    assert.match(body, new RegExp(`class="abshot" data-max-images="${attribute}"`), JSON.stringify(options))
    assert.ok(body.includes(help), JSON.stringify(options))
  }
  validateQuestionTypes([screenshotQuestionType])
})

void test('the client hard cap matches the server option maximum', () => {
  const script = readFileSync(new URL('./client/screenshotQuestion.ts', import.meta.url), 'utf8')
  assert.match(script, new RegExp(`const ABSOLUTE_MAX_IMAGES = ${SCREENSHOT_MAX_OPTION.max}\\b`))
})

void test('the PPR preset reproduces the authored Buzz assessment exactly, with the Custom URL filled in', () => {
  const fixture = readFileSync(new URL('./pprPreset.fixture.txt', import.meta.url), 'utf8').trimEnd()
  assert.equal(formatBuzzQuestionSpec('https://activebits-pr-399.onrender.com/buzz/cq/screenshot', PPR_PRESET.items), fixture)
})
