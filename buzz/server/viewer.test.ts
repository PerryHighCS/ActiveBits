import test from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import type { IncomingMessage } from 'node:http'
import { parseBuzzViewer, readBuzzViewer } from './viewer.ts'

void test('parseBuzzViewer decision table', () => {
  const cases: Array<[string, string, string | null, boolean]> = [
    ['<?xml version="1.0"?><info id="1" mode="Review" isteacher="true"><submission>', 'teacher', 'Review', true],
    ['<info isteacher="True" mode="Active">', 'teacher', 'Active', true],
    ["<info isteacher='1'>", 'teacher', null, true],
    ['<info isteacher="yes" mode="Print">', 'teacher', 'Print', true],
    ['<info isteacher="false" mode="Active">', 'student', 'Active', true],
    ['<info mode="Active">', 'student', 'Active', true],
    ['<info id="1" mode="weird mode!" isteacher="false">', 'student', 'other', true],
    ['<info notisteacher="true">', 'student', null, true],
    ['<information isteacher="true">', 'student', null, false],
    ['<info isteacher="true"', 'student', null, false],
    ['', 'student', null, false],
    ['not xml at all', 'student', null, false],
  ]
  for (const [prefix, role, mode, found] of cases) {
    assert.deepEqual(parseBuzzViewer(prefix), { role, mode, infoTagFound: found }, prefix)
  }
})

function streamOf(chunks: string[]): IncomingMessage {
  return Readable.from(chunks.map((chunk) => Buffer.from(chunk))) as unknown as IncomingMessage
}

void test('readBuzzViewer stops at the <info> tag across chunks and never needs the rest', async () => {
  const viewer = await readBuzzViewer(streamOf(['<?xml version="1.0"?><in', 'fo isteacher="tr', 'ue" mode="Review">', '<submission><answer>SECRET</answer>']))
  assert.deepEqual(viewer, { role: 'teacher', mode: 'Review', infoTagFound: true })
})

void test('readBuzzViewer gives up after the read limit and treats the viewer as a student', async () => {
  const viewer = await readBuzzViewer(streamOf(['x'.repeat(5000), 'y'.repeat(5000), '<info isteacher="true">']), 8192)
  assert.deepEqual(viewer, { role: 'student', mode: null, infoTagFound: false })
})

void test('readBuzzViewer resolves for an empty body', async () => {
  assert.deepEqual(await readBuzzViewer(streamOf([])), { role: 'student', mode: null, infoTagFound: false })
})

void test('readBuzzViewer handles one large chunk: reads the tag at its start, ignores a tag past the limit', async () => {
  const answer = 'A'.repeat(64 * 1024)
  assert.deepEqual(
    await readBuzzViewer(streamOf([`<info isteacher="true" mode="Review"><submission><answer>${answer}</answer>`])),
    { role: 'teacher', mode: 'Review', infoTagFound: true },
  )
  assert.deepEqual(
    await readBuzzViewer(streamOf([`${'x'.repeat(9000)}<info isteacher="true">${answer}`]), 8192),
    { role: 'student', mode: null, infoTagFound: false },
  )
})
