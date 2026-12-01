import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import express from 'express'
import {
  buildCustomDefinition,
  buildScreenshotQuestionDefinitions,
  parseBuzzViewer,
  registerBuzzCustomQuestionRoutes,
  resolveDefaultSourceDir,
  type BuzzCustomQuestionLogEntry,
} from './buzzCustomQuestionRoutes.js'
import { describeXml } from './buzzProbeRequestShape.js'
import { listenForTest } from '../testPortBinding.js'

const SECRET = 'SECRET-STUDENT-ANSWER'
const definitions = buildScreenshotQuestionDefinitions(resolveDefaultSourceDir())

function bodyOf(definition: Buffer): string {
  const text = definition.toString('utf8')
  return text.slice(text.indexOf('<![CDATA[') + 9, text.indexOf(']]>'))
}

void test('parseBuzzViewer decision table', () => {
  const cases: Array<[string, string, string | null, boolean]> = [
    ['<?xml version="1.0"?><info id="1" mode="Review" isteacher="true"><submission>', 'teacher', 'Review', true],
    ['<info isteacher="True" mode="Active">', 'teacher', 'Active', true],
    ["<info isteacher='1'>", 'teacher', null, true],
    ['<info isteacher="yes" mode="Print">', 'teacher', 'Print', true],
    ['<info isteacher="false" mode="Active">', 'student', 'Active', true],
    ['<info mode="Active">', 'student', 'Active', true],
    ['<info id="1" mode="weird mode!" isteacher="false">', 'student', 'other', true],
    ['<information isteacher="true">', 'student', null, false],
    ['<info isteacher="true"', 'student', null, false],
    ['', 'student', null, false],
    ['not xml at all', 'student', null, false],
  ]
  for (const [prefix, role, mode, found] of cases) {
    assert.deepEqual(parseBuzzViewer(prefix), { role, mode, infoTagFound: found }, prefix)
  }
})

void test('buildCustomDefinition refuses a body containing the CDATA terminator', () => {
  assert.throws(() => buildCustomDefinition('<p>]]></p>'), /must not contain/)
})

void test('student and teacher definitions are single-CDATA <custom> documents; only teachers get grading', () => {
  for (const [role, definition] of Object.entries(definitions)) {
    const text = definition.toString('utf8')
    const shape = describeXml(text)
    assert.deepEqual(shape.elements.map((e) => e.path), ['custom', 'custom/display', 'custom/body'], role)
    assert.equal(shape.cdataSections, 1, role)
    assert.match(text, /<display>Active,Review,Print,ShowBody<\/display>/)
    const body = bodyOf(definition)
    assert.match(body, /id="abshot-\$QUESTIONID\$"/)
    assert.match(body, /@media print/)
    assert.ok(!/:\s*ScreenshotImage\b/.test(body), 'script must be type-stripped')
  }
  const rootTag = (definition: Buffer): string => /<div id="abshot-\$QUESTIONID\$"[^>]*>/.exec(bodyOf(definition))?.[0] ?? ''
  assert.equal(rootTag(definitions.teacher), '<div id="abshot-$QUESTIONID$" class="abshot" data-grading="teacher">')
  assert.equal(rootTag(definitions.student), '<div id="abshot-$QUESTIONID$" class="abshot">')
  assert.match(bodyOf(definitions.teacher), /data-abshot="grade"/)
  assert.ok(!bodyOf(definitions.student).includes('data-abshot="grade"'))
})

async function startApp(t: TestContext): Promise<{ baseUrl: string; logs: BuzzCustomQuestionLogEntry[] } | null> {
  const app = express()
  const logs: BuzzCustomQuestionLogEntry[] = []
  registerBuzzCustomQuestionRoutes({ app, logger: (entry) => logs.push(entry) })
  app.use(express.json())
  const server = http.createServer(app)
  if (!(await listenForTest(t, server, '127.0.0.1'))) return null
  t.after(() => new Promise<void>((resolve) => server.close(() => resolve())))
  const address = server.address()
  assert.ok(address !== null && typeof address === 'object')
  return { baseUrl: `http://127.0.0.1:${address.port}`, logs }
}

void test('endpoint serves the teacher or student definition from the <info> tag and never logs the answer', async (t) => {
  const app = await startApp(t)
  if (!app) return
  const bigAnswer = `${SECRET}${'x'.repeat(3 * 1024 * 1024)}`
  const requests: Array<[string, string | undefined, Buffer]> = [
    ['/buzz/cq/screenshot', `<info id="9" mode="Review" isteacher="true"><submission><answer>${bigAnswer}</answer></submission></info>`, definitions.teacher],
    ['/buzz/cq/screenshot.xml', `<info id="9" mode="Active" isteacher="false"><submission><answer>${SECRET}</answer></submission></info>`, definitions.student],
    ['/buzz/cq/screenshot', undefined, definitions.student],
  ]
  for (const [route, body, expected] of requests) {
    const response = await fetch(`${app.baseUrl}${route}`, body === undefined
      ? { method: 'GET' }
      : { method: 'POST', headers: { 'Content-Type': 'text/xml' }, body })
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('content-type'), 'application/xml; charset=utf-8')
    assert.ok(Buffer.from(await response.arrayBuffer()).equals(expected), route)
  }
  assert.deepEqual(app.logs.map((entry) => [entry.event, entry.role, entry.mode, entry.infoTagFound]), [
    ['definition-served', 'teacher', 'Review', true],
    ['definition-served', 'student', 'Active', true],
    ['definition-served', 'student', null, false],
  ])
  assert.ok(!JSON.stringify(app.logs).includes(SECRET))
})
