import test from 'node:test'
import assert from 'node:assert/strict'
import {
  describeForm,
  describeJson,
  describeMultipart,
  describeRequestBody,
  normalizeContentType,
  splitHeaderParameters,
} from './requestShape.ts'

const SECRET = 'SECRET-STUDENT-VALUE'

void test('normalizeContentType strips parameters and lowercases', () => {
  assert.equal(normalizeContentType(undefined), null)
  assert.equal(normalizeContentType(''), null)
  assert.equal(normalizeContentType('Text/XML; charset=UTF-8'), 'text/xml')
  assert.equal(normalizeContentType('multipart/form-data; boundary=abc123'), 'multipart/form-data')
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

void test('describeMultipart never reads a quoted filename as a field name', () => {
  const shape = describeMultipart(`Content-Disposition: form-data; name="file"; filename="scan; name=${SECRET}.png"\r\n`)
  assert.deepEqual(shape.parts, [{ name: 'file', hasFilename: true }])
  assert.ok(!JSON.stringify(shape).includes(SECRET))
})

void test('splitHeaderParameters decision table', () => {
  const cases: Array<[string, string[]]> = [
    ['a; b', ['a', ' b']],
    ['name="x;y"; filename="z"', ['name="x;y"', ' filename="z"']],
    ['name="a\\"b;c"; d', ['name="a\\"b;c"', ' d']],
    ['name="unterminated; x', ['name="unterminated; x']],
    ['', ['']],
  ]
  for (const [input, expected] of cases) assert.deepEqual(splitHeaderParameters(input), expected, input)
})
