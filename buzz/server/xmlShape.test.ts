import test from 'node:test'
import assert from 'node:assert/strict'
import { describeXml, MAX_DESCRIBED_DEPTH, MAX_DESCRIBED_ENTRIES, redactName, scanAttributeNames } from './xmlShape.ts'

const SECRET = 'SECRET-STUDENT-VALUE'

void test('redactName decision table', () => {
  const cases: Array<[string, string]> = [
    ['question', 'question'],
    ['xsi:type', 'xsi:type'],
    ['  padded ', 'padded'],
    ['', '#empty'],
    ['12345', '#digits'],
    ['3f2a9c1e-77aa-4b1e-9b9c-0123456789ab', '#id'],
    ['deadbeefdeadbeef', '#id'],
    ['name with spaces', 'name?with?spaces'],
    ['x'.repeat(100), `${'x'.repeat(64)}~`],
  ]
  for (const [input, expected] of cases) {
    assert.equal(redactName(input), expected, `redactName(${JSON.stringify(input)})`)
  }
})

void test('describeXml reports paths, attributes, counts and text lengths without values', () => {
  const xml = `<?xml version="1.0"?>
<!-- comment ${SECRET} -->
<request version="2" active="true">
  <question id="q1" attr='has > inside'>${SECRET}</question>
  <answer><![CDATA[${SECRET}<b>]]></answer>
  <answer/>
  <empty></empty>
</request>`
  const shape = describeXml(xml)
  assert.equal(shape.rootElement, 'request')
  assert.equal(shape.cdataSections, 1)
  assert.equal(shape.truncated, false)
  assert.deepEqual(shape.elements, [
    { path: 'request', count: 1, attributes: ['active', 'version'], textLength: 0 },
    { path: 'request/question', count: 1, attributes: ['attr', 'id'], textLength: SECRET.length },
    { path: 'request/answer', count: 2, attributes: [], textLength: SECRET.length + 3 },
    { path: 'request/empty', count: 1, attributes: [], textLength: 0 },
  ])
  assert.ok(!JSON.stringify(shape).includes(SECRET))
})

void test('describeXml tolerates malformed and unclosed input', () => {
  assert.deepEqual(describeXml('').elements, [])
  assert.deepEqual(describeXml('not xml').elements, [])
  const unclosed = describeXml('<a><br><b>x</b></a><c attr="unterminated')
  assert.deepEqual(unclosed.elements.map((e) => e.path), ['a', 'a/br', 'a/br/b'])
  assert.equal(describeXml('<a><![CDATA[never closed').cdataSections, 1)
})

void test('describeXml caps the number of described element paths', () => {
  const many = Array.from({ length: MAX_DESCRIBED_ENTRIES + 10 }, (_, i) => `<e${i}/>`).join('')
  const shape = describeXml(`<root>${many}</root>`)
  assert.equal(shape.elements.length, MAX_DESCRIBED_ENTRIES)
  assert.equal(shape.truncated, true)
})

void test('describeXml stays fast on runs of unmatched closing tags', () => {
  const body = '<a>'.repeat(400_000) + '</b>'.repeat(400_000)
  const started = performance.now()
  const shape = describeXml(body)
  const elapsedMs = performance.now() - started
  // Paths deeper than MAX_DESCRIBED_DEPTH collapse onto one path.
  assert.equal(shape.elements.length, MAX_DESCRIBED_DEPTH)
  assert.ok(elapsedMs < 3000, `describeXml took ${Math.round(elapsedMs)} ms`)
})

void test('describeXml closes the right element after unmatched and nested closing tags', () => {
  const shape = describeXml('<r><a><b></x></a><c/><a></a></r><s/>')
  assert.deepEqual(shape.elements.map((e) => [e.path, e.count]), [
    ['r', 1], ['r/a', 2], ['r/a/b', 1], ['r/c', 1], ['s', 1],
  ])
})

void test('scanAttributeNames decision table: names only, quoted text never read as a name', () => {
  const cases: Array<[string, string[]]> = [
    [' a="1" b=\'2\' c=3 d', ['a', 'b', 'c', 'd']],
    [' a = "x > y" /', ['a']],
    [` ="${SECRET}"`, []],
    [` =${SECRET}`, []],
    [` = ${SECRET} b="2"`, []],
    [` a="1" =${SECRET} b`, ['a']],
    [` a=1 b = 2 c`, ['a', 'b', 'c']],
    [` '${SECRET}' a="1"`, ['a']],
    [` a="unterminated ${SECRET}`, ['a']],
    ['', []],
  ]
  for (const [input, expected] of cases) assert.deepEqual(scanAttributeNames(input), expected, input)
})

void test('describeXml never reports values from malformed attributes or processing instructions', () => {
  const malformed = describeXml(`<r ="${SECRET}"/>`)
  assert.deepEqual(malformed.elements, [{ path: 'r', count: 1, attributes: [], textLength: 0 }])
  const unquoted = describeXml(`<r =${SECRET}/>`)
  assert.deepEqual(unquoted.elements, [{ path: 'r', count: 1, attributes: [], textLength: 0 }])
  assert.deepEqual(describeXml('<r a="value"/>').elements[0]?.attributes, ['a'])

  const pi = describeXml(`<?probe > <${SECRET}/> ?><r/>`)
  assert.equal(pi.rootElement, 'r')
  assert.deepEqual(pi.elements.map((e) => e.path), ['r'])
  assert.ok(!JSON.stringify([malformed, unquoted, pi]).includes(SECRET))
})
