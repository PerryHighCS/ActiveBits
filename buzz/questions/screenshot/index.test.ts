import test from 'node:test'
import assert from 'node:assert/strict'
import { describeXml } from '../../server/probe/requestShape.ts'
import { buildScreenshotDefinitions } from './index.ts'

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
  assert.equal(rootTag(definitions.teacher), '<div id="abshot-$QUESTIONID$" class="abshot" data-grading="teacher">')
  assert.equal(rootTag(definitions.student), '<div id="abshot-$QUESTIONID$" class="abshot">')
  assert.match(bodyOf(definitions.teacher), /data-abshot="grade"/)
  assert.ok(!bodyOf(definitions.student).includes('data-abshot="grade"'))
})
