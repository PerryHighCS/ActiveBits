import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import express from 'express'
import { registerQuestionRoutes, type BuzzLogEntry } from './questionRoutes.ts'
import type { BuzzQuestionType } from './questionTypes.ts'
import { listenForTest } from './testSupport.ts'

const SECRET = 'SECRET-STUDENT-ANSWER'
const STUDENT = Buffer.from('<custom>student</custom>')
const TEACHER = Buffer.from('<custom>teacher</custom>')

const questionType = (id: string, build: BuzzQuestionType['build']): BuzzQuestionType => ({
  id, title: id, description: '', presets: [{ label: 'x', items: [{ type: 'C', text: 'q' }] }], build,
})

async function startApp(t: TestContext, types: BuzzQuestionType[]): Promise<{ baseUrl: string; logs: BuzzLogEntry[] } | null> {
  const app = express()
  const logs: BuzzLogEntry[] = []
  registerQuestionRoutes({ app, questionTypes: types, logger: (entry) => logs.push(entry) })
  app.use(express.json())
  const server = http.createServer(app)
  if (!(await listenForTest(t, server, '127.0.0.1'))) return null
  t.after(() => new Promise<void>((resolve) => server.close(() => resolve())))
  const address = server.address()
  assert.ok(address !== null && typeof address === 'object')
  return { baseUrl: `http://127.0.0.1:${address.port}`, logs }
}

void test('serves the teacher or student definition from the <info> tag and never logs the answer', async (t) => {
  const app = await startApp(t, [questionType('shot', () => ({ student: STUDENT, teacher: TEACHER }))])
  if (!app) return
  const bigAnswer = `${SECRET}${'x'.repeat(3 * 1024 * 1024)}`
  const requests: Array<[string, string | undefined, Buffer]> = [
    ['/buzz/cq/shot', `<info id="9" mode="Review" isteacher="true"><submission><answer>${bigAnswer}</answer></submission></info>`, TEACHER],
    ['/buzz/cq/shot.xml', `<info id="9" mode="Active" isteacher="false"><submission><answer>${SECRET}</answer></submission></info>`, STUDENT],
    ['/buzz/cq/shot', undefined, STUDENT],
  ]
  for (const [route, body, expected] of requests) {
    const response: Response = await fetch(`${app.baseUrl}${route}`, body === undefined
      ? { method: 'GET' }
      : { method: 'POST', headers: { 'Content-Type': 'text/xml' }, body })
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('content-type'), 'application/xml; charset=utf-8')
    assert.ok(Buffer.from(await response.arrayBuffer()).equals(expected), route)
  }
  assert.deepEqual(app.logs.map((entry) => [entry.event, entry.question, entry.role, entry.mode, entry.infoTagFound]), [
    ['definition-served', 'shot', 'teacher', 'Review', true],
    ['definition-served', 'shot', 'student', 'Active', true],
    ['definition-served', 'shot', 'student', null, false],
  ])
  assert.ok(!JSON.stringify(app.logs).includes(SECRET))
})

void test('a type whose build fails answers 503 without affecting other types', async (t) => {
  console.log('[TEST] expecting a buzz-cq definition-unavailable entry for a failing question build')
  const app = await startApp(t, [
    questionType('broken', () => { throw new Error('missing source file') }),
    questionType('ok', () => ({ student: STUDENT, teacher: TEACHER })),
  ])
  if (!app) return
  assert.deepEqual(app.logs.map((entry) => [entry.event, entry.question, entry.reason]), [['definition-unavailable', 'broken', 'missing source file']])
  const broken: Response = await fetch(`${app.baseUrl}/buzz/cq/broken`, { method: 'POST', body: '<info/>' })
  assert.equal(broken.status, 503)
  await broken.arrayBuffer()
  const ok: Response = await fetch(`${app.baseUrl}/buzz/cq/ok`, { method: 'POST', body: '<info/>' })
  assert.equal(ok.status, 200)
  await ok.arrayBuffer()
})

void test('option values come from the Custom URL query, fall back when invalid, and are cached per option set', async (t) => {
  const builds: Array<Record<string, number>> = []
  const type: BuzzQuestionType = {
    ...questionType('shot', (values) => {
      builds.push({ ...values })
      if (values.max === 5) throw new Error('cannot build 5')
      return { student: Buffer.from(`student max=${values.max}`), teacher: Buffer.from(`teacher max=${values.max}`) }
    }),
    options: [{ name: 'max', label: 'Max', default: 3, min: 1, max: 6 }],
  }
  const app = await startApp(t, [type])
  if (!app) return
  const post = async (query: string): Promise<[number, string]> => {
    const response: Response = await fetch(`${app.baseUrl}/buzz/cq/shot${query}`, { method: 'POST', headers: { 'Content-Type': 'text/xml' }, body: '<info isteacher="false" mode="Active">' })
    return [response.status, await response.text()]
  }
  assert.deepEqual(await post('?max=1'), [200, 'student max=1'])
  assert.deepEqual(await post('?max=1'), [200, 'student max=1'])
  assert.deepEqual(await post('?max=99'), [200, 'student max=3'])
  assert.deepEqual(await post(''), [200, 'student max=3'])
  console.log('[TEST] expecting a buzz-cq definition-build-failed entry for max=5')
  assert.equal((await post('?max=5'))[0], 503)
  assert.deepEqual(builds, [{ max: 3 }, { max: 1 }, { max: 5 }], 'built once per option set, default at startup')
  const served = app.logs.filter((entry) => entry.event === 'definition-served')
  assert.deepEqual(served.map((entry) => [entry.options, entry.invalidOptions]), [
    [{ max: 1 }, []], [{ max: 1 }, []], [{ max: 3 }, ['max']], [{ max: 3 }, []],
  ])
  assert.deepEqual(app.logs.filter((entry) => entry.event === 'definition-build-failed').map((entry) => entry.reason), ['cannot build 5'])
})
