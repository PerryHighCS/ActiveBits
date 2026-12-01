import test from 'node:test'
import assert from 'node:assert/strict'
import {
  describeForm,
  describeJson,
  describeMultipart,
  describeRequestBody,
  describeXml,
  MAX_DESCRIBED_DEPTH,
  MAX_DESCRIBED_ENTRIES,
  normalizeContentType,
  redactName,
} from './buzzProbeRequestShape.js'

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

void test('normalizeContentType strips parameters and lowercases', () => {
  assert.equal(normalizeContentType(undefined), null)
  assert.equal(normalizeContentType(''), null)
  assert.equal(normalizeContentType('Text/XML; charset=UTF-8'), 'text/xml')
  assert.equal(normalizeContentType('multipart/form-data; boundary=abc123'), 'multipart/form-data')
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

void test('describeForm reports field names, counts, value lengths and nested XML shape', () => {
  const body = new URLSearchParams([
    ['action', SECRET],
    ['action', 'x'],
    ['request', `<request><studentname>${SECRET}</studentname></request>`],
  ]).toString()
  const shape = describeForm(body)
  assert.equal(shape.truncated, false)
  assert.equal(shape.fields.length, 2)
  assert.deepEqual(shape.fields[0], { name: 'action', count: 2, valueLength: SECRET.length + 1 })
  assert.equal(shape.fields[1]?.name, 'request')
  assert.deepEqual(shape.fields[1]?.xml?.elements.map((e) => e.path), ['request', 'request/studentname'])
  assert.ok(!JSON.stringify(shape).includes(SECRET))
})

void test('describeJson reports key paths and types without values', () => {
  const shape = describeJson({ user: { name: SECRET, id: 7 }, items: [{ a: true }, { a: false, b: null }], '12345': SECRET })
  // Integer-like keys iterate first in JS object order.
  assert.deepEqual(shape.paths, [
    { path: '$', type: 'object' },
    { path: '#digits', type: 'string', length: SECRET.length },
    { path: 'user', type: 'object' },
    { path: 'user.name', type: 'string', length: SECRET.length },
    { path: 'user.id', type: 'number' },
    { path: 'items', type: 'array', length: 2 },
    { path: 'items[]', type: 'object' },
    { path: 'items[].a', type: 'boolean' },
    { path: 'items[].b', type: 'null' },
  ])
  assert.ok(!JSON.stringify(shape).includes(SECRET))
})

void test('describeMultipart reports part names and filename presence', () => {
  const body = [
    '--b',
    'Content-Disposition: form-data; name="xml"',
    '',
    `<r>${SECRET}</r>`,
    '--b',
    `Content-Disposition: form-data; name="file"; filename="${SECRET}.png"`,
    '',
    'bytes',
    '--b--',
  ].join('\r\n')
  const shape = describeMultipart(body)
  assert.deepEqual(shape.parts, [
    { name: 'xml', hasFilename: false },
    { name: 'file', hasFilename: true },
  ])
  assert.ok(!JSON.stringify(shape).includes(SECRET))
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

void test('describeMultipart stays fast on one long line of repeated header names', () => {
  const body = 'content-disposition:'.repeat(200_000)
  const started = performance.now()
  const shape = describeMultipart(body)
  const elapsedMs = performance.now() - started
  assert.deepEqual(shape.parts, [])
  assert.ok(elapsedMs < 1000, `describeMultipart took ${Math.round(elapsedMs)} ms`)
})

void test('describeMultipart ignores filename= when reading name=', () => {
  const shape = describeMultipart('Content-Disposition: form-data; filename="a.png"; name="img"\r\n')
  assert.deepEqual(shape.parts, [{ name: 'img', hasFilename: true }])
})

void test('describeRequestBody classification matrix', () => {
  const buf = (s: string) => Buffer.from(s, 'utf8')
  const cases: Array<[string | undefined, Buffer, string]> = [
    [undefined, buf(''), 'empty'],
    ['text/xml', buf(''), 'empty'],
    ['application/json', buf('{}'), 'json'],
    ['application/json', buf('{"a":1}'), 'json'],
    ['application/json', buf('[1,2]'), 'json'],
    ['application/json', buf('{not json'), 'json-unparseable'],
    ['text/xml; charset=utf-8', buf('<a/>'), 'xml'],
    ['application/octet-stream', buf('﻿  <a/>'), 'xml'],
    [undefined, buf('<a/>'), 'xml'],
    ['application/x-www-form-urlencoded', buf('a=1&b=2'), 'form'],
    ['text/plain', buf('a=1&b=2'), 'form'],
    ['multipart/form-data; boundary=b', buf('--b\r\nContent-Disposition: form-data; name="x"\r\n\r\n1\r\n--b--'), 'multipart'],
    ['text/plain', buf(SECRET), 'text'],
  ]
  for (const [contentType, body, kind] of cases) {
    const shape = describeRequestBody(contentType, body)
    assert.equal(shape.kind, kind, `${contentType ?? '(none)'} → ${kind}`)
    assert.ok(!JSON.stringify(shape).includes(SECRET))
  }
})
