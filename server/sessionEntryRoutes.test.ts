import test from 'node:test'
import assert from 'node:assert/strict'
import { initializeActivityRegistry } from './activities/activityRegistry.js'
import {
  EMBEDDED_CHILD_SESSION_PREFIX,
  isReturningSessionEntryParticipant,
  setupSessionRoutes,
  type SessionRecord,
} from './core/sessions.js'
import {
  acceptEntryParticipant,
  getSessionParticipantCookieName,
  issueAcceptedEntryParticipantToken,
  resolveAcceptedEntryParticipantToken,
} from './core/acceptedEntryParticipants.js'
import { getActivityCapabilityCookieName, issueActivityCapability } from './core/activityCapabilities.js'

interface MockResponse {
  statusCode: number
  jsonBody: Record<string, unknown> | null
  headers: Record<string, string>
  cookies: Array<{ name: string; value: string; options: Record<string, unknown> }>
  status(code: number): MockResponse
  set(field: string, value: string): MockResponse
  cookie(name: string, value: string, options: Record<string, unknown>): MockResponse
  json(payload: Record<string, unknown>): void
}

type MockRequest = { params: Record<string, string>; body?: Record<string, unknown>; cookies?: Record<string, unknown> }
type RouteHandler = (req: MockRequest, res: MockResponse) => void | Promise<void>

function createMockApp(): {
  get: (path: string, handler: RouteHandler) => void
  post: (path: string, handler: RouteHandler) => void
  delete: (path: string, handler: RouteHandler) => void
  routes: { get: Map<string, RouteHandler>; post: Map<string, RouteHandler>; delete: Map<string, RouteHandler> }
} {
  const routes = {
    get: new Map<string, RouteHandler>(),
    post: new Map<string, RouteHandler>(),
    delete: new Map<string, RouteHandler>(),
  }
  return {
    get(path: string, handler: RouteHandler) {
      routes.get.set(path, handler)
    },
    post(path: string, handler: RouteHandler) {
      routes.post.set(path, handler)
    },
    delete(path: string, handler: RouteHandler) {
      routes.delete.set(path, handler)
    },
    routes,
  }
}

function createMockResponse(): MockResponse {
  return {
    statusCode: 200,
    jsonBody: null,
    headers: {},
    cookies: [],
    status(code: number) {
      this.statusCode = code
      return this
    },
    set(field: string, value: string) {
      this.headers[field.toLowerCase()] = value
      return this
    },
    cookie(name: string, value: string, options: Record<string, unknown>) {
      this.cookies.push({ name, value, options })
      return this
    },
    json(payload: Record<string, unknown>) {
      this.jsonBody = payload
    },
  }
}

function getRoute(app: ReturnType<typeof createMockApp>, method: 'get' | 'post' | 'delete', path: string): RouteHandler {
  const handler = app.routes[method].get(path)
  if (!handler) {
    throw new Error(`Route ${method.toUpperCase()} ${path} not registered`)
  }
  return handler
}

void test('session delete route rejects embedded child sessions', async () => {
  await initializeActivityRegistry()

  let deleted = false
  const sessions = {
    get: async (id: string) => id === 'CHILD:parent:abc12:embedded-test' ? createSessionRecord(id, 'embedded-test') : null,
    set: async () => {},
    delete: async () => {
      deleted = true
      return true
    },
    touch: async () => true,
    getAll: async () => [],
    getAllIds: async () => [],
    cleanup: () => {},
    close: async () => {},
  }
  const app = createMockApp()
  setupSessionRoutes(app as unknown as Parameters<typeof setupSessionRoutes>[0], sessions)

  const res = createMockResponse()
  await getRoute(app, 'delete', '/api/session/:sessionId')({ params: { sessionId: 'CHILD:parent:abc12:embedded-test' } }, res)

  assert.equal(res.statusCode, 403)
  assert.deepEqual(res.jsonBody, { error: 'embedded child sessions must be ended by the parent session' })
  assert.equal(deleted, false)
})

function createSessionRecord(id: string, type: string): SessionRecord {
  return {
    id,
    type,
    created: Date.now(),
    lastActivity: Date.now(),
    data: {},
  }
}

void test('session entry route returns render-ui for activities with waiting-room fields', async () => {
  await initializeActivityRegistry()
  const sessions = {
    get: async (id: string) => id === 'session-1' ? createSessionRecord(id, 'java-string-practice') : null,
    set: async () => {},
    delete: async () => true,
    touch: async () => true,
    getAll: async () => [],
    getAllIds: async () => [],
    cleanup: () => {},
    close: async () => {},
  }
  const app = createMockApp()
  setupSessionRoutes(app as unknown as Parameters<typeof setupSessionRoutes>[0], sessions)

  const res = createMockResponse()
  await getRoute(app, 'get', '/api/session/:sessionId/entry')({ params: { sessionId: 'session-1' } }, res)

  assert.equal(res.statusCode, 200)
  assert.equal(res.headers['cache-control'], 'no-store')
  assert.deepEqual(res.jsonBody, {
    sessionId: 'session-1',
    activityName: 'java-string-practice',
    waitingRoomFieldCount: 1,
    resolvedRole: 'student',
    entryOutcome: 'join-live',
    presentationMode: 'render-ui',
  })
})

void test('session entry route returns pass-through for activities without waiting-room fields', async () => {
  await initializeActivityRegistry()
  const sessions = {
    get: async (id: string) => id === 'session-2' ? createSessionRecord(id, 'raffle') : null,
    set: async () => {},
    delete: async () => true,
    touch: async () => true,
    getAll: async () => [],
    getAllIds: async () => [],
    cleanup: () => {},
    close: async () => {},
  }
  const app = createMockApp()
  setupSessionRoutes(app as unknown as Parameters<typeof setupSessionRoutes>[0], sessions)

  const res = createMockResponse()
  await getRoute(app, 'get', '/api/session/:sessionId/entry')({ params: { sessionId: 'session-2' } }, res)

  assert.equal(res.statusCode, 200)
  assert.deepEqual(res.jsonBody, {
    sessionId: 'session-2',
    activityName: 'raffle',
    waitingRoomFieldCount: 0,
    resolvedRole: 'student',
    entryOutcome: 'join-live',
    presentationMode: 'pass-through',
  })
})

void test('session entry route returns 404 for missing sessions', async () => {
  await initializeActivityRegistry()
  const sessions = {
    get: async () => null,
    set: async () => {},
    delete: async () => true,
    touch: async () => true,
    getAll: async () => [],
    getAllIds: async () => [],
    cleanup: () => {},
    close: async () => {},
  }
  const app = createMockApp()
  setupSessionRoutes(app as unknown as Parameters<typeof setupSessionRoutes>[0], sessions)

  const res = createMockResponse()
  await getRoute(app, 'get', '/api/session/:sessionId/entry')({ params: { sessionId: 'missing' } }, res)

  assert.equal(res.statusCode, 404)
  assert.deepEqual(res.jsonBody, { error: 'invalid session' })
})

void test('embedded launch route returns only selectedOptions and not raw session data', async () => {
  await initializeActivityRegistry()
  const embeddedSessionId = `${EMBEDDED_CHILD_SESSION_PREFIX}session-embedded`
  const session: SessionRecord = {
    ...createSessionRecord(embeddedSessionId, 'video-sync'),
    data: {
      instructorPasscode: 'secret-passcode',
      embeddedLaunch: {
        parentSessionId: 'parent-1',
        instanceKey: 'video-sync:3:0',
        selectedOptions: {
          sourceUrl: 'https://www.youtube.com/watch?v=mCq8-xTH7jA',
        },
      },
    },
  }
  const sessions = {
    get: async (id: string) => id === embeddedSessionId ? session : null,
    set: async () => {},
    delete: async () => true,
    touch: async () => true,
    getAll: async () => [],
    getAllIds: async () => [],
    cleanup: () => {},
    close: async () => {},
  }
  const app = createMockApp()
  setupSessionRoutes(app as unknown as Parameters<typeof setupSessionRoutes>[0], sessions)

  const res = createMockResponse()
  await getRoute(app, 'get', '/api/session/:sessionId/embedded-launch')({ params: { sessionId: embeddedSessionId } }, res)

  assert.equal(res.statusCode, 200)
  assert.equal(res.headers['cache-control'], 'no-store')
  assert.deepEqual(res.jsonBody, {
    embeddedLaunch: {
      selectedOptions: {
        sourceUrl: 'https://www.youtube.com/watch?v=mCq8-xTH7jA',
      },
    },
  })
  assert.equal('session' in (res.jsonBody ?? {}), false)
  assert.equal(JSON.stringify(res.jsonBody).includes('secret-passcode'), false)
})

void test('embedded launch route treats array session.data as absent object data', async () => {
  await initializeActivityRegistry()
  const embeddedSessionId = `${EMBEDDED_CHILD_SESSION_PREFIX}session-array`
  const session: SessionRecord = {
    ...createSessionRecord(embeddedSessionId, 'video-sync'),
    data: [] as unknown as Record<string, unknown>,
  }
  const sessions = {
    get: async (id: string) => id === embeddedSessionId ? session : null,
    set: async () => {},
    delete: async () => true,
    touch: async () => true,
    getAll: async () => [],
    getAllIds: async () => [],
    cleanup: () => {},
    close: async () => {},
  }
  const app = createMockApp()
  setupSessionRoutes(app as unknown as Parameters<typeof setupSessionRoutes>[0], sessions)

  const res = createMockResponse()
  await getRoute(app, 'get', '/api/session/:sessionId/embedded-launch')({ params: { sessionId: embeddedSessionId } }, res)

  assert.equal(res.statusCode, 200)
  assert.deepEqual(res.jsonBody, {
    embeddedLaunch: {
      selectedOptions: null,
    },
  })
})

void test('embedded launch route rejects non-child session ids', async () => {
  await initializeActivityRegistry()
  const session = createSessionRecord('session-parent', 'video-sync')
  const sessions = {
    get: async (id: string) => id === 'session-parent' ? session : null,
    set: async () => {},
    delete: async () => true,
    touch: async () => true,
    getAll: async () => [],
    getAllIds: async () => [],
    cleanup: () => {},
    close: async () => {},
  }
  const app = createMockApp()
  setupSessionRoutes(app as unknown as Parameters<typeof setupSessionRoutes>[0], sessions)

  const res = createMockResponse()
  await getRoute(app, 'get', '/api/session/:sessionId/embedded-launch')({ params: { sessionId: 'session-parent' } }, res)

  assert.equal(res.statusCode, 403)
  assert.deepEqual(res.jsonBody, {
    error: 'embedded launch is only available for embedded child sessions',
  })
})

void test('session entry participant store route returns 404 for missing sessions', async () => {
  await initializeActivityRegistry()
  const sessions = {
    get: async () => null,
    set: async () => {},
    delete: async () => true,
    touch: async () => true,
    getAll: async () => [],
    getAllIds: async () => [],
    cleanup: () => {},
    close: async () => {},
  }
  const app = createMockApp()
  setupSessionRoutes(app as unknown as Parameters<typeof setupSessionRoutes>[0], sessions)

  const res = createMockResponse()
  await getRoute(app, 'post', '/api/session/:sessionId/entry-participant')({
    params: { sessionId: 'missing' },
    body: { values: { displayName: 'Ada' } },
  }, res)

  assert.equal(res.statusCode, 404)
  assert.deepEqual(res.jsonBody, { error: 'invalid session' })
})

void test('session entry participant routes store and consume waiting-room values by token', async () => {
  await initializeActivityRegistry()
  const session = createSessionRecord('session-3', 'java-string-practice')
  const sessionMap = new Map<string, SessionRecord>([['session-3', session]])
  const sessions = {
    get: async (id: string) => sessionMap.get(id) ?? null,
    set: async (id: string, nextSession: SessionRecord) => {
      sessionMap.set(id, nextSession)
    },
    delete: async () => true,
    touch: async () => true,
    getAll: async () => [],
    getAllIds: async () => [],
    cleanup: () => {},
    close: async () => {},
  }
  const app = createMockApp()
  setupSessionRoutes(app as unknown as Parameters<typeof setupSessionRoutes>[0], sessions)

  const storeRes = createMockResponse()
  await getRoute(app, 'post', '/api/session/:sessionId/entry-participant')({
    params: { sessionId: 'session-3' },
    body: {
      values: {
        displayName: 'Ada',
        ignored: () => 'x',
      },
    },
  }, storeRes)

  assert.equal(storeRes.statusCode, 200)
  assert.equal(storeRes.headers['cache-control'], 'no-store')
  const token = typeof storeRes.jsonBody?.entryParticipantToken === 'string' ? storeRes.jsonBody.entryParticipantToken : null
  assert.equal(typeof token, 'string')
  const participantId = typeof (storeRes.jsonBody?.values as Record<string, unknown> | undefined)?.participantId === 'string'
    ? (storeRes.jsonBody?.values as Record<string, unknown>).participantId as string
    : null
  assert.equal(typeof participantId, 'string')
  assert.deepEqual(
    storeRes.jsonBody?.values,
    {
      displayName: 'Ada',
      participantId,
    },
  )

  const consumeRes = createMockResponse()
  await getRoute(app, 'post', '/api/session/:sessionId/entry-participant/consume')({
    params: { sessionId: 'session-3' },
    body: { token: token as string },
  }, consumeRes)

  assert.equal(consumeRes.statusCode, 200)
  assert.equal(consumeRes.headers['cache-control'], 'no-store')
  assert.equal(consumeRes.cookies.length, 1)
  assert.equal(consumeRes.cookies[0]?.name, 'activebits_participant_c2Vzc2lvbi0z')
  assert.equal(consumeRes.cookies[0]?.options.httpOnly, true)
  assert.equal(consumeRes.cookies[0]?.options.sameSite, 'lax')
  assert.equal(consumeRes.cookies[0]?.options.path, '/')
  assert.ok(resolveAcceptedEntryParticipantToken(sessionMap.get('session-3')!, consumeRes.cookies[0]!.value))
  const entryRes = createMockResponse()
  await getRoute(app, 'get', '/api/session/:sessionId/entry')({
    params: { sessionId: 'session-3' },
    cookies: { [consumeRes.cookies[0]!.name]: consumeRes.cookies[0]!.value },
  }, entryRes)
  assert.equal(entryRes.headers['cache-control'], 'no-store')
  assert.equal(entryRes.jsonBody?.participantAuthenticated, true)
  assert.deepEqual(
    consumeRes.jsonBody,
    {
      values: {
        displayName: 'Ada',
        participantId,
      },
    },
  )
  assert.deepEqual(
    (sessionMap.get('session-3')?.data as Record<string, unknown>).acceptedEntryParticipants,
    {
      [participantId as string]: {
        participantId,
        displayName: 'Ada',
        acceptedAt: (sessionMap.get('session-3')?.data as {
          acceptedEntryParticipants?: Record<string, { acceptedAt: number }>
        }).acceptedEntryParticipants?.[participantId as string]?.acceptedAt,
      },
    },
  )

  const missingRes = createMockResponse()
  await getRoute(app, 'post', '/api/session/:sessionId/entry-participant/consume')({
    params: { sessionId: 'session-3' },
    body: { token: token as string },
  }, missingRes)

  assert.equal(missingRes.statusCode, 404)
  assert.deepEqual(missingRes.jsonBody, { error: 'entry participant not found' })
})

void test('session entry participant consume route trims tokens and rejects blank token requests', async () => {
  await initializeActivityRegistry()
  const session = createSessionRecord('session-4', 'java-string-practice')
  const sessionMap = new Map<string, SessionRecord>([['session-4', session]])
  const sessions = {
    get: async (id: string) => sessionMap.get(id) ?? null,
    set: async (id: string, nextSession: SessionRecord) => {
      sessionMap.set(id, nextSession)
    },
    delete: async () => true,
    touch: async () => true,
    getAll: async () => [],
    getAllIds: async () => [],
    cleanup: () => {},
    close: async () => {},
  }
  const app = createMockApp()
  setupSessionRoutes(app as unknown as Parameters<typeof setupSessionRoutes>[0], sessions)

  const storeRes = createMockResponse()
  await getRoute(app, 'post', '/api/session/:sessionId/entry-participant')({
    params: { sessionId: 'session-4' },
    body: {
      values: {
        displayName: 'Grace',
      },
    },
  }, storeRes)

  const token = String(storeRes.jsonBody?.entryParticipantToken)

  const trimmedConsumeRes = createMockResponse()
  await getRoute(app, 'post', '/api/session/:sessionId/entry-participant/consume')({
    params: { sessionId: 'session-4' },
    body: { token: `  ${token}  ` },
  }, trimmedConsumeRes)

  assert.equal(trimmedConsumeRes.statusCode, 200)
  assert.equal(
    typeof (trimmedConsumeRes.jsonBody?.values as Record<string, unknown> | undefined)?.participantId,
    'string',
  )

  const blankConsumeRes = createMockResponse()
  await getRoute(app, 'post', '/api/session/:sessionId/entry-participant/consume')({
    params: { sessionId: 'session-4' },
    body: { token: '   ' },
  }, blankConsumeRes)

  assert.equal(blankConsumeRes.statusCode, 404)
  assert.deepEqual(blankConsumeRes.jsonBody, { error: 'entry participant not found' })
})

void test('session entry participant store route rejects oversized payloads', async () => {
  await initializeActivityRegistry()
  const session = createSessionRecord('session-5', 'java-string-practice')
  const sessionMap = new Map<string, SessionRecord>([['session-5', session]])
  const sessions = {
    get: async (id: string) => sessionMap.get(id) ?? null,
    set: async (id: string, nextSession: SessionRecord) => {
      sessionMap.set(id, nextSession)
    },
    delete: async () => true,
    touch: async () => true,
    getAll: async () => [],
    getAllIds: async () => [],
    cleanup: () => {},
    close: async () => {},
  }
  const app = createMockApp()
  setupSessionRoutes(app as unknown as Parameters<typeof setupSessionRoutes>[0], sessions)

  const res = createMockResponse()
  await getRoute(app, 'post', '/api/session/:sessionId/entry-participant')({
    params: { sessionId: 'session-5' },
    body: {
      values: {
        displayName: 'x'.repeat(9000),
      },
    },
  }, res)

  assert.equal(res.statusCode, 413)
  assert.deepEqual(res.jsonBody, { error: 'entry participant payload too large' })
})

void test('session entry participant consume route returns 404 for missing sessions', async () => {
  await initializeActivityRegistry()
  const sessions = {
    get: async () => null,
    set: async () => {},
    delete: async () => true,
    touch: async () => true,
    getAll: async () => [],
    getAllIds: async () => [],
    cleanup: () => {},
    close: async () => {},
  }
  const app = createMockApp()
  setupSessionRoutes(app as unknown as Parameters<typeof setupSessionRoutes>[0], sessions)

  const res = createMockResponse()
  await getRoute(app, 'post', '/api/session/:sessionId/entry-participant/consume')({
    params: { sessionId: 'missing' },
    body: { token: 'token-1' },
  }, res)

  assert.equal(res.statusCode, 404)
  assert.deepEqual(res.jsonBody, { error: 'invalid session' })
})

void test('isReturningSessionEntryParticipant decision table', () => {
  const sessionId = 'session-returning'
  const now = Date.now()
  const participantCookie = getSessionParticipantCookieName(sessionId)
  const capabilityCookie = getActivityCapabilityCookieName('participant', sessionId)

  const buildSession = () => ({ data: {} as Record<string, unknown> })

  const accepted = buildSession()
  acceptEntryParticipant(accepted, { participantId: 'p1', displayName: 'Ada' })
  const acceptedToken = issueAcceptedEntryParticipantToken(accepted, 'p1')

  const registered = buildSession()
  const participantCapability = issueActivityCapability(registered, 'participant', 'p1')
  const subjectlessCapability = issueActivityCapability(registered, 'participant')
  const managerCapability = issueActivityCapability(registered, 'manager')
  const expiredCapability = issueActivityCapability(registered, 'participant', 'p2', now - 10_000, 1_000)

  const cases: Array<{ name: string; session: { data: unknown }; cookies: Record<string, unknown> | undefined; expected: boolean }> = [
    { name: 'no cookies', session: registered, cookies: undefined, expected: false },
    { name: 'empty cookies', session: registered, cookies: {}, expected: false },
    { name: 'accepted handoff cookie', session: accepted, cookies: { [participantCookie]: acceptedToken }, expected: true },
    { name: 'unknown handoff cookie', session: accepted, cookies: { [participantCookie]: 'bogus' }, expected: false },
    { name: 'participant capability (returning registered student)', session: registered, cookies: { [capabilityCookie]: participantCapability.token }, expected: true },
    { name: 'participant capability without subject', session: registered, cookies: { [capabilityCookie]: subjectlessCapability.token }, expected: false },
    { name: 'manager capability in participant cookie slot', session: registered, cookies: { [capabilityCookie]: managerCapability.token }, expected: false },
    { name: 'expired participant capability', session: registered, cookies: { [capabilityCookie]: expiredCapability.token }, expected: false },
    { name: 'capability from another session', session: buildSession(), cookies: { [capabilityCookie]: participantCapability.token }, expected: false },
    { name: 'non-string cookie value', session: registered, cookies: { [capabilityCookie]: 42 }, expected: false },
  ]

  for (const testCase of cases) {
    assert.equal(
      isReturningSessionEntryParticipant(testCase.session as Pick<SessionRecord, 'data'>, sessionId, testCase.cookies),
      testCase.expected,
      testCase.name,
    )
  }
})

void test('session entry route treats a registered participant capability as authenticated after the handoff is revoked', async () => {
  await initializeActivityRegistry()
  const sessionId = 'session-capability-return'
  const session: SessionRecord = {
    id: sessionId,
    type: 'resonance',
    created: Date.now(),
    lastActivity: Date.now(),
    data: {},
  }
  const capability = issueActivityCapability(session, 'participant', 'student-1')
  const sessionMap = new Map<string, SessionRecord>([[sessionId, session]])
  const sessions = {
    get: async (id: string) => sessionMap.get(id) ?? null,
    set: async (id: string, value: SessionRecord) => { sessionMap.set(id, value) },
    delete: async () => true,
    touch: async () => true,
    getAll: async () => [],
    getAllIds: async () => [],
    cleanup: () => {},
    close: async () => {},
  }
  const app = createMockApp()
  setupSessionRoutes(app as unknown as Parameters<typeof setupSessionRoutes>[0], sessions)

  const returningRes = createMockResponse()
  await getRoute(app, 'get', '/api/session/:sessionId/entry')({
    params: { sessionId },
    cookies: { [getActivityCapabilityCookieName('participant', sessionId)]: capability.token },
  }, returningRes)
  assert.equal(returningRes.jsonBody?.presentationMode, 'render-ui')
  assert.equal(returningRes.jsonBody?.participantAuthenticated, true)

  const newcomerRes = createMockResponse()
  await getRoute(app, 'get', '/api/session/:sessionId/entry')({
    params: { sessionId },
    cookies: {},
  }, newcomerRes)
  assert.equal(newcomerRes.jsonBody?.participantAuthenticated, undefined)
})

void test('session entry participant consume calls at once keep every accepted participant', async () => {
  // Regression: a class joining an embedded activity consumes its entry tokens at
  // about the same moment. Each consume is a whole-session read-modify-write, so
  // they must be serialized or later writes drop earlier accepted participants.
  await initializeActivityRegistry()
  const sessionMap = new Map<string, SessionRecord>([['session-burst', createSessionRecord('session-burst', 'java-string-practice')]])
  const sessions = {
    get: async (id: string) => {
      const stored = sessionMap.get(id)
      return stored ? structuredClone(stored) : null
    },
    set: async (id: string, nextSession: SessionRecord) => {
      sessionMap.set(id, structuredClone(nextSession))
    },
    delete: async () => true,
    touch: async () => true,
    getAll: async () => [],
    getAllIds: async () => [],
    cleanup: () => {},
    close: async () => {},
  }
  const app = createMockApp()
  setupSessionRoutes(app as unknown as Parameters<typeof setupSessionRoutes>[0], sessions)

  const tokens: string[] = []
  for (let index = 0; index < 8; index += 1) {
    const storeRes = createMockResponse()
    await getRoute(app, 'post', '/api/session/:sessionId/entry-participant')({
      params: { sessionId: 'session-burst' },
      body: { values: { displayName: `Student ${index}` } },
    }, storeRes)
    assert.equal(storeRes.statusCode, 200)
    tokens.push(storeRes.jsonBody?.entryParticipantToken as string)
  }

  const consumeResponses = tokens.map(() => createMockResponse())
  await Promise.all(tokens.map(async (token, index) => {
    await getRoute(app, 'post', '/api/session/:sessionId/entry-participant/consume')({
      params: { sessionId: 'session-burst' },
      body: { token },
    }, consumeResponses[index]!)
  }))

  assert.deepEqual(consumeResponses.map((response) => response.statusCode), tokens.map(() => 200))
  const accepted = (sessionMap.get('session-burst')?.data as { acceptedEntryParticipants?: Record<string, unknown> })
    .acceptedEntryParticipants ?? {}
  assert.equal(Object.keys(accepted).length, tokens.length)
})
