import test from 'node:test'
import assert from 'node:assert/strict'
import { buildCustomDefinition } from './customDefinition.ts'
import { describeXml } from './probe/requestShape.ts'

void test('buildCustomDefinition wraps the body in one CDATA section with the display modes', () => {
  const xml = buildCustomDefinition('<p id="$QUESTIONID$">Hi</p><script>if (a < b) {}</script>').toString('utf8')
  const shape = describeXml(xml)
  assert.deepEqual(shape.elements.map((e) => e.path), ['custom', 'custom/display', 'custom/body'])
  assert.equal(shape.cdataSections, 1)
  assert.match(xml, /<display>Active,Review,Print,ShowBody<\/display>/)
})

void test('buildCustomDefinition refuses a body containing the CDATA terminator', () => {
  assert.throws(() => buildCustomDefinition('<p>]]></p>'), /must not contain/)
})
