import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import express from 'express'
import {
  registerBuzzCustomQuestionProbeRoutes,
  resolveDefaultProbeDir,
  type BuzzCqProbeLogEntry,
} from './buzzCustomQuestionProbeRoute.js'
import { describeXml } from './buzzProbeRequestShape.js'
import { listenForTest } from '../testPortBinding.js'

const SECRET = 'SECRET-STUDENT-VALUE'
const probeDir = resolveDefaultProbeDir()
const probeA = readFileSync(path.join(probeDir, 'probe-a.xml'))
const probeB = readFileSync(path.join(probeDir, 'probe-b.xml'))

async function startApp(
  t: TestContext,
  options: { probeDir?: string; rateLimitPerMinute?: number } = {},
): Promise<{ baseUrl: string; logs: BuzzCqProbeLogEntry[] } | null> {
  const app = express()
  const logs: BuzzCqProbeLogEntry[] = []
  // Mirror server.ts: the probe is registered before the app-wide JSON parser.
  registerBuzzCustomQuestionProbeRoutes({ app, logger: (entry) => logs.push(entry), ...options })
  app.use(express.json())
  app.post('/json-echo', (req, res) => { res.json({ parsed: req.body as unknown }) })
  const server = http.createServer(app)
  if (!(await listenForTest(t, server, '127.0.0.1'))) return null
  t.after(() => new Promise<void>((resolve) => server.close(() => resolve())))
  const address = server.address()
  assert.ok(address !== null && typeof address === 'object')
  return { baseUrl: `http://127.0.0.1:${address.port}`, logs }
}

void test('resolveDefaultProbeDir finds probes from source and compiled module locations', () => {
  const serverDir = path.dirname(probeDir)
  const fromSource = resolveDefaultProbeDir(pathToFileURL(path.join(serverDir, 'routes', 'x.js')).href)
  const fromDist = resolveDefaultProbeDir(pathToFileURL(path.join(serverDir, 'dist', 'routes', 'x.js')).href)
  assert.equal(fromSource, probeDir)
  assert.equal(fromDist, probeDir)
})

void test('probe XML files are <custom> definitions whose body is a single CDATA section', () => {
  for (const [name, xml] of [['probe-a', probeA], ['probe-b', probeB]] as const) {
    const text = xml.toString('utf8')
    assert.match(text, /^<\?xml version="1\.0" encoding="utf-8"\?>/, name)
    assert.match(text, /<display>Active,Review,Print,ShowBody<\/display>/, name)
    // Buzz uses the text content of <body> as HTML, so element children are lost (PROTOCOL §0.3).
    const shape = describeXml(text)
    assert.equal(shape.rootElement, 'custom', name)
    assert.deepEqual(shape.elements.map((element) => element.path), ['custom', 'custom/display', 'custom/body'], name)
    assert.equal(shape.cdataSections, 1, name)
    assert.equal(text.split(']]>').length, 2, `${name}: body must not contain ]]> before the CDATA end`)
    const body = text.slice(text.indexOf('<![CDATA[') + 9, text.indexOf(']]>'))
    assert.match(body, /\$QUESTIONID\$/, name)
    assert.match(body, /CQ\.setAnswer\(qid,/, name)
    assert.ok(!body.includes('print.mycode.run'), `${name}: no external sandbox frame`)
  }
})

void test('GET and POST return the probe definition byte-for-byte as application/xml', async (t) => {
  const app = await startApp(t)
  if (!app) return

  for (const [probe, expected] of [['probe-a', probeA], ['probe-b', probeB]] as const) {
    for (const init of [
      { method: 'GET' },
      { method: 'POST', headers: { 'Content-Type': 'text/xml' }, body: '<request/>' },
    ]) {
      const response = await fetch(`${app.baseUrl}/buzz/cq/${probe}`, init)
      assert.equal(response.status, 200, `${init.method} ${probe}`)
      assert.equal(response.headers.get('content-type'), 'application/xml; charset=utf-8')
      assert.equal(response.headers.get('cache-control'), 'no-store')
      assert.ok(Buffer.from(await response.arrayBuffer()).equals(expected), `${init.method} ${probe} body`)
    }
  }
})

void test('probe URLs with an .xml suffix serve the same definition', async (t) => {
  const app = await startApp(t)
  if (!app) return
  for (const [suffixed, expected] of [['probe-a.xml', probeA], ['probe-b.XML', probeB]] as const) {
    const response = await fetch(`${app.baseUrl}/buzz/cq/${suffixed}`, { method: 'POST', body: '<r/>' })
    assert.equal(response.status, 200, suffixed)
    assert.ok(Buffer.from(await response.arrayBuffer()).equals(expected), suffixed)
  }
  assert.deepEqual(app.logs.map((entry) => entry.probe), ['probe-a', 'probe-b'])
})

void test('unknown probe names return 404 and are not logged', async (t) => {
  const app = await startApp(t)
  if (!app) return
  const response = await fetch(`${app.baseUrl}/buzz/cq/probe-z`)
  assert.equal(response.status, 404)
  assert.equal(app.logs.length, 0)
})

void test('logs request shape for each body format without ever logging values', async (t) => {
  const app = await startApp(t)
  if (!app) return

  const requests: Array<{ init: RequestInit; kind: string }> = [
    {
      kind: 'xml',
      init: {
        method: 'POST',
        headers: { 'Content-Type': 'text/xml; charset=utf-8', 'X-Buzz-Thing': SECRET },
        body: `<request active="true"><student>${SECRET}</student></request>`,
      },
    },
    {
      kind: 'form',
      init: {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ action: SECRET, xml: `<r><s>${SECRET}</s></r>` }).toString(),
      },
    },
    {
      kind: 'json',
      init: { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ student: SECRET }) },
    },
    { kind: 'text', init: { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: SECRET } },
    { kind: 'empty', init: { method: 'GET' } },
  ]

  for (const { init } of requests) {
    const response = await fetch(`${app.baseUrl}/buzz/cq/probe-a?userid=${SECRET}&mode=Active`, init)
    assert.equal(response.status, 200)
    await response.arrayBuffer()
  }

  assert.equal(app.logs.length, requests.length)
  app.logs.forEach((entry, index) => {
    assert.equal(entry.component, 'buzz-cq-probe')
    assert.equal(entry.event, 'request')
    assert.equal(entry.probe, 'probe-a')
    assert.deepEqual(entry.queryParamNames, ['mode', 'userid'])
    assert.equal((entry.body as { kind: string }).kind, requests[index]?.kind)
  })
  const first = app.logs[0]
  assert.ok(first)
  assert.equal(first.method, 'POST')
  assert.equal(first.contentType, 'text/xml')
  assert.ok((first.headerNames as string[]).includes('X-Buzz-Thing'))
  assert.deepEqual(
    (first.body as { xml: { elements: Array<{ path: string; attributes: string[] }> } }).xml.elements,
    [
      { path: 'request', count: 1, attributes: ['active'], textLength: 0 },
      { path: 'request/student', count: 1, attributes: [], textLength: SECRET.length },
    ],
  )
  assert.ok(!JSON.stringify(app.logs).includes(SECRET), 'logs must not contain request values')
})

void test('JSON bodies above the app-wide parser limit and malformed JSON still reach the probe', async (t) => {
  const app = await startApp(t)
  if (!app) return
  for (const body of [JSON.stringify({ big: 'x'.repeat(300 * 1024) }), '{not json']) {
    const response = await fetch(`${app.baseUrl}/buzz/cq/probe-a`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    })
    assert.equal(response.status, 200)
    await response.arrayBuffer()
  }
  assert.deepEqual(app.logs.map((entry) => (entry.body as { kind: string }).kind), ['json', 'json-unparseable'])
  // Other routes still get the app-wide JSON parser.
  const echo = await fetch(`${app.baseUrl}/json-echo`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"a":1}' })
  assert.deepEqual(await echo.json(), { parsed: { a: 1 } })
})

void test('oversized bodies are logged as rejected but still receive the probe', async (t) => {
  const app = await startApp(t)
  if (!app) return
  console.log('[TEST] expecting a buzz-cq-probe body-rejected entry for an oversized body')
  const response = await fetch(`${app.baseUrl}/buzz/cq/probe-b`, {
    method: 'POST',
    headers: { 'Content-Type': 'text/xml' },
    body: `<r>${'x'.repeat(5 * 1024 * 1024)}</r>`,
  })
  assert.equal(response.status, 200)
  assert.ok(Buffer.from(await response.arrayBuffer()).equals(probeB))
  assert.equal(app.logs.length, 1)
  assert.equal(app.logs[0]?.event, 'body-rejected')
  assert.equal(app.logs[0]?.reason, 'entity.too.large')
})

void test('OPTIONS preflight answers 204 with permissive CORS headers', async (t) => {
  const app = await startApp(t)
  if (!app) return
  const response = await fetch(`${app.baseUrl}/buzz/cq/probe-a`, { method: 'OPTIONS' })
  assert.equal(response.status, 204)
  assert.equal(response.headers.get('access-control-allow-origin'), '*')
  assert.match(response.headers.get('access-control-allow-methods') ?? '', /POST/)
  assert.equal(app.logs[0]?.status, 204)
})

void test('missing probe files log probe-unavailable and answer 503', async (t) => {
  const emptyDir = mkdtempSync(path.join(os.tmpdir(), 'buzz-cq-probe-'))
  t.after(() => rmSync(emptyDir, { recursive: true, force: true }))
  console.log('[TEST] expecting a buzz-cq-probe probe-unavailable entry for a missing probe directory')
  const app = await startApp(t, { probeDir: emptyDir })
  if (!app) return
  assert.equal(app.logs[0]?.event, 'probe-unavailable')
  const response = await fetch(`${app.baseUrl}/buzz/cq/probe-a`)
  assert.equal(response.status, 503)
})

void test('rate limit answers 429 once the per-minute budget is spent', async (t) => {
  const app = await startApp(t, { rateLimitPerMinute: 2 })
  if (!app) return
  const statuses: number[] = []
  for (let i = 0; i < 3; i += 1) {
    const response = await fetch(`${app.baseUrl}/buzz/cq/probe-a`)
    statuses.push(response.status)
    await response.arrayBuffer()
  }
  assert.deepEqual(statuses, [200, 200, 429])
})
