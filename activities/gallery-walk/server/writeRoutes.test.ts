import assert from 'node:assert/strict'
import test from 'node:test'
import {
  AtomicUpdateNotCommittedError,
  type SessionRecord,
  type SessionStore,
} from 'activebits-server/core/sessions.js'
import {
  consumeSessionEntryParticipant,
  storeSessionEntryParticipant,
} from 'activebits-server/core/sessionEntryParticipants.js'
import { withSessionWriteLock } from 'activebits-server/core/sessionWriteLock.js'
import type { ActiveBitsWebSocket, WsConnectionHandler, WsRouter } from '../../../types/websocket.js'
import setupGalleryWalkRoutes, { allocateUniqueId } from './routes.js'

interface RouteRequest {
  params: Record<string, string | undefined>
  body?: unknown
}

interface MockResponse {
  statusCode: number
  body: unknown
  status(code: number): MockResponse
  json(payload: unknown): MockResponse
}

type RouteHandler = (req: RouteRequest, res: MockResponse) => Promise<void> | void

function createMockResponse(): MockResponse {
  return {
    statusCode: 200,
    body: null,
    status(code: number) {
      this.statusCode = code
      return this
    },
    json(payload: unknown) {
      this.body = payload
      return this
    },
  }
}

function createMockApp() {
  const handlers: { get: Record<string, RouteHandler>; post: Record<string, RouteHandler> } = { get: {}, post: {} }
  return {
    handlers,
    get(path: string, handler: RouteHandler) {
      handlers.get[path] = handler
    },
    post(path: string, handler: RouteHandler) {
      handlers.post[path] = handler
    },
  }
}

function createMockWs(): WsRouter {
  const registered: Record<string, WsConnectionHandler> = {}
  return {
    wss: { clients: new Set<ActiveBitsWebSocket>(), close() {} },
    register(path: string, handler: WsConnectionHandler) {
      registered[path] = handler
    },
  }
}

const tick = () => new Promise<void>((resolve) => setImmediate(resolve))

/**
 * Store double that behaves like the Valkey store under concurrency: reads return
 * copies, every operation yields, and updateAtomic commits only if the revision it read
 * is still current. A route that does get() ... set() can therefore lose updates here.
 */
function createCasStore(initial: Record<string, SessionRecord>) {
  const store = new Map<string, SessionRecord>(
    Object.entries(initial).map(([id, session]) => [id, structuredClone(session)]),
  )
  const sessions: SessionStore = {
    async get(id: string) {
      await tick()
      const session = store.get(id)
      return session ? structuredClone(session) : null
    },
    async set(id: string, session: SessionRecord) {
      await tick()
      store.set(id, structuredClone(session))
    },
    async updateAtomic(id: string, mutate: (session: SessionRecord) => SessionRecord) {
      for (let attempt = 0; attempt < 200; attempt += 1) {
        await tick()
        const current = store.get(id)
        if (!current) return null
        const revision = current.mutationRevision ?? 0
        const draft = mutate(structuredClone(current))
        await tick()
        if ((store.get(id)?.mutationRevision ?? 0) !== revision) continue
        const committed = { ...structuredClone(draft), mutationRevision: revision + 1 }
        store.set(id, committed)
        return structuredClone(committed)
      }
      throw new AtomicUpdateNotCommittedError('exhausted')
    },
    async delete(id: string) {
      return store.delete(id)
    },
    async touch() {
      return true
    },
    async getAll() {
      return [...store.values()]
    },
    async getAllIds() {
      return [...store.keys()]
    },
    cleanup() {},
    async close() {},
    subscribeToBroadcast() {},
  }
  return { sessions, store }
}

function createEmptyGalleryWalkSession(id: string): SessionRecord {
  return {
    id,
    type: 'gallery-walk',
    created: Date.now(),
    lastActivity: Date.now(),
    data: {
      stage: 'gallery',
      config: {},
      reviewees: {},
      reviewers: {},
      feedback: [],
      stats: { reviewees: {}, reviewers: {} },
    },
  }
}

interface StoredData {
  reviewees: Record<string, { name: string }>
  feedback: Array<{ id: string; to: string; message: string }>
  config: { title?: string }
  stage: string
}

function readData(store: Map<string, SessionRecord>, id: string): StoredData {
  return store.get(id)?.data as unknown as StoredData
}

async function post(app: ReturnType<typeof createMockApp>, path: string, sessionId: string, body: unknown) {
  const res = createMockResponse()
  await app.handlers.post[path]?.({ params: { sessionId }, body }, res)
  return res
}

void test('concurrent kiosk registrations and feedback posts are all kept', async () => {
  const { sessions, store } = createCasStore({ gw1: createEmptyGalleryWalkSession('gw1') })
  const app = createMockApp()
  setupGalleryWalkRoutes(app, sessions, createMockWs())

  const studentCount = 12
  const results = await Promise.all([
    ...Array.from({ length: studentCount }, (_, index) =>
      post(app, '/api/gallery-walk/:sessionId/reviewee', 'gw1', { name: `Student ${index}` }),
    ),
    ...Array.from({ length: 6 }, (_, index) =>
      post(app, '/api/gallery-walk/:sessionId/feedback', 'gw1', {
        revieweeId: 'STATIO',
        reviewerId: `R${index}`,
        message: `Note ${index}`,
      }),
    ),
    post(app, '/api/gallery-walk/:sessionId/title', 'gw1', { title: 'Critique Day' }),
    post(app, '/api/gallery-walk/:sessionId/stage', 'gw1', { stage: 'review' }),
  ])

  for (const res of results) assert.equal(res.statusCode, 200)
  const data = readData(store, 'gw1')
  assert.equal(Object.keys(data.reviewees).length, studentCount)
  assert.equal(data.feedback.length, 6)
  assert.equal(data.config.title, 'Critique Day')
  assert.equal(data.stage, 'review')

  const assignedIds = results.slice(0, studentCount).map((res) => (res.body as { revieweeId: string }).revieweeId)
  assert.deepEqual(new Set(assignedIds), new Set(Object.keys(data.reviewees)))
})

void test('registering with a taken station id never overwrites the existing station', async () => {
  const session = createEmptyGalleryWalkSession('gw1')
  ;(session.data as unknown as StoredData).reviewees = { ABC123: { name: 'Ada' } }
  const { sessions, store } = createCasStore({ gw1: session })
  const app = createMockApp()
  setupGalleryWalkRoutes(app, sessions, createMockWs())

  const res = await post(app, '/api/gallery-walk/:sessionId/reviewee', 'gw1', { revieweeId: 'abc123', name: 'Mallory' })

  assert.equal(res.statusCode, 200)
  const assigned = (res.body as { revieweeId: string }).revieweeId
  assert.notEqual(assigned, 'ABC123')
  assert.deepEqual(readData(store, 'gw1').reviewees.ABC123, { name: 'Ada' })
  assert.deepEqual(readData(store, 'gw1').reviewees[assigned], { name: 'Mallory' })
})

void test('registering a new provided station id keeps that id', async () => {
  const { sessions, store } = createCasStore({ gw1: createEmptyGalleryWalkSession('gw1') })
  const app = createMockApp()
  setupGalleryWalkRoutes(app, sessions, createMockWs())

  const res = await post(app, '/api/gallery-walk/:sessionId/reviewee', 'gw1', { revieweeId: 'xyz789', name: 'Bo' })

  assert.equal(res.statusCode, 200)
  assert.equal((res.body as { revieweeId: string }).revieweeId, 'XYZ789')
  assert.deepEqual(Object.keys(readData(store, 'gw1').reviewees), ['XYZ789'])
})

void test('write routes answer 404 for a missing or non-gallery-walk session', async () => {
  const { sessions } = createCasStore({
    other: { ...createEmptyGalleryWalkSession('other'), type: 'quiz' },
  })
  const app = createMockApp()
  setupGalleryWalkRoutes(app, sessions, createMockWs())

  for (const sessionId of ['missing', 'other']) {
    const reviewee = await post(app, '/api/gallery-walk/:sessionId/reviewee', sessionId, { name: 'Ada' })
    const feedback = await post(app, '/api/gallery-walk/:sessionId/feedback', sessionId, {
      revieweeId: 'A',
      reviewerId: 'B',
      message: 'hi',
    })
    assert.equal(reviewee.statusCode, 404, sessionId)
    assert.equal(feedback.statusCode, 404, sessionId)
  }
})

void test('write routes answer 500 and log when the store fails', async () => {
  console.log('[TEST] Expecting a "[gallery-walk] Session write failed" error log below')
  const { sessions } = createCasStore({ gw1: createEmptyGalleryWalkSession('gw1') })
  sessions.updateAtomic = async () => {
    throw new Error('[TEST] simulated store outage')
  }
  const app = createMockApp()
  setupGalleryWalkRoutes(app, sessions, createMockWs())

  const res = await post(app, '/api/gallery-walk/:sessionId/reviewee', 'gw1', { name: 'Ada' })

  assert.equal(res.statusCode, 500)
  assert.deepEqual(res.body, { error: 'Unable to save changes. Please try again.' })
})

async function getReviewee(app: ReturnType<typeof createMockApp>, sessionId: string, revieweeId: string) {
  const res = createMockResponse()
  await app.handlers.get['/api/gallery-walk/:sessionId/feedback/:revieweeId']?.({ params: { sessionId, revieweeId } }, res)
  return res
}

void test('station lookups bypass a stale cached session read', async () => {
  const fresh = createEmptyGalleryWalkSession('gw1')
  ;(fresh.data as unknown as StoredData).reviewees = { ABC123: { name: 'Ada' } }
  const { sessions } = createCasStore({ gw1: fresh })
  // A cached copy on this instance predates the registration made on another one.
  const stale = createEmptyGalleryWalkSession('gw1')
  sessions.get = async () => structuredClone(stale)
  sessions.getStrict = async () => structuredClone(fresh)
  const app = createMockApp()
  setupGalleryWalkRoutes(app, sessions, createMockWs())

  const station = await getReviewee(app, 'gw1', 'ABC123')
  assert.equal(station.statusCode, 200)
  assert.deepEqual((station.body as { reviewee: unknown }).reviewee, { name: 'Ada' })

  const snapshot = createMockResponse()
  await app.handlers.get['/api/gallery-walk/:sessionId/feedback']?.({ params: { sessionId: 'gw1' } }, snapshot)
  assert.deepEqual(Object.keys((snapshot.body as StoredData).reviewees), ['ABC123'])

  const missing = await getReviewee(app, 'gw1', 'ZZZZZZ')
  assert.equal(missing.statusCode, 200)
  assert.equal((missing.body as { reviewee: unknown }).reviewee, null)
})

void test('station lookups answer 503, not a missing station, when the fresh read fails', async () => {
  console.log('[TEST] Expecting "[gallery-walk] Session read failed" error logs below')
  const { sessions } = createCasStore({ gw1: createEmptyGalleryWalkSession('gw1') })
  sessions.getStrict = async () => {
    throw new Error('[TEST] simulated store outage')
  }
  const app = createMockApp()
  setupGalleryWalkRoutes(app, sessions, createMockWs())

  const station = await getReviewee(app, 'gw1', 'ABC123')
  assert.equal(station.statusCode, 503)
  assert.equal((station.body as { reviewee?: unknown }).reviewee, undefined)

  const snapshot = createMockResponse()
  await app.handlers.get['/api/gallery-walk/:sessionId/feedback']?.({ params: { sessionId: 'gw1' } }, snapshot)
  assert.equal(snapshot.statusCode, 503)
})

void test('registrations interleaved with shared entry-participant handoffs keep both', async () => {
  const { sessions, store } = createCasStore({ gw1: createEmptyGalleryWalkSession('gw1') })
  const app = createMockApp()
  setupGalleryWalkRoutes(app, sessions, createMockWs())

  // The same get()/set() span the shared entry-participant route and SyncDeck child
  // handoffs run under the session write lock.
  const handoff = (participantId: string) => withSessionWriteLock('gw1', async () => {
    const session = await sessions.get('gw1')
    assert.ok(session)
    await tick()
    const { token } = storeSessionEntryParticipant(session, { participantId, displayName: participantId })
    await sessions.set('gw1', session)
    return token
  })

  const registrations = Array.from({ length: 8 }, (_, index) =>
    post(app, '/api/gallery-walk/:sessionId/reviewee', 'gw1', { name: `Student ${index}` }))
  const handoffs = Array.from({ length: 6 }, (_, index) => handoff(`P${index}`))
  const [registered, tokens] = await Promise.all([Promise.all(registrations), Promise.all(handoffs)])

  for (const res of registered) assert.equal(res.statusCode, 200)
  const final = store.get('gw1')
  assert.ok(final)
  assert.equal(Object.keys(readData(store, 'gw1').reviewees).length, 8)
  for (const token of tokens) {
    assert.ok(consumeSessionEntryParticipant(structuredClone(final), token), `handoff token ${token} survived`)
  }
})

void test('allocateUniqueId never returns a taken id', () => {
  const taken = new Set(['AAAAAA', 'BBBBBB', 'CCCCCC'])
  const isTaken = (id: string) => taken.has(id)
  const sequence = (...ids: string[]) => {
    let index = 0
    return () => ids[Math.min(index++, ids.length - 1)] ?? ''
  }

  assert.equal(allocateUniqueId('DDDDDD', isTaken, sequence('EEEEEE')), 'DDDDDD', 'free preferred id is kept')
  assert.equal(allocateUniqueId('AAAAAA', isTaken, sequence('EEEEEE')), 'EEEEEE', 'taken preferred id is replaced')
  assert.equal(allocateUniqueId('', isTaken, sequence('FFFFFF')), 'FFFFFF', 'no preferred id generates one')
  assert.equal(
    allocateUniqueId('AAAAAA', isTaken, sequence('BBBBBB', 'CCCCCC', 'GGGGGG')),
    'GGGGGG',
    'collisions are retried',
  )
  assert.equal(allocateUniqueId('AAAAAA', isTaken, sequence('BBBBBB'), 3), null, 'gives up when every candidate is taken')
  assert.equal(allocateUniqueId('AAAAAA', isTaken, sequence('BBBBBB'), 0), null, 'zero attempts checks only the preferred id')
})

void test('feedback responses return the entry this request committed', async () => {
  const { sessions } = createCasStore({ gw1: createEmptyGalleryWalkSession('gw1') })
  const app = createMockApp()
  setupGalleryWalkRoutes(app, sessions, createMockWs())

  const messages = ['first', 'second', 'third']
  const results = await Promise.all(messages.map((message, index) =>
    post(app, '/api/gallery-walk/:sessionId/feedback', 'gw1', { revieweeId: 'ST1', reviewerId: `R${index}`, message })))

  results.forEach((res, index) => {
    const entry = (res.body as { feedback: { message: string; from: string } }).feedback
    assert.equal(entry.message, messages[index])
    assert.equal(entry.from, `R${index}`)
  })
  const ids = results.map((res) => (res.body as { feedback: { id: string } }).feedback.id)
  assert.equal(new Set(ids).size, ids.length)
})

void test('stage broadcasts and snapshots carry increasing commit revisions', async () => {
  const { sessions } = createCasStore({ gw1: createEmptyGalleryWalkSession('gw1') })
  const app = createMockApp()
  const ws = createMockWs()
  const sent: Array<{ type: string; payload: { stage: string; revision: number } }> = []
  ws.wss.clients?.add({
    readyState: 1,
    sessionId: 'gw1',
    send(serialized: string) {
      sent.push(JSON.parse(serialized) as (typeof sent)[number])
    },
  } as unknown as ActiveBitsWebSocket)
  setupGalleryWalkRoutes(app, sessions, ws)

  await post(app, '/api/gallery-walk/:sessionId/stage', 'gw1', { stage: 'review' })
  await post(app, '/api/gallery-walk/:sessionId/reviewee', 'gw1', { name: 'Ada' })
  await post(app, '/api/gallery-walk/:sessionId/stage', 'gw1', { stage: 'gallery' })

  const stageMessages = sent.filter((message) => message.type === 'stage-changed')
  assert.deepEqual(stageMessages.map((message) => message.payload.stage), ['review', 'gallery'])
  const [first, second] = stageMessages.map((message) => message.payload.revision)
  assert.ok(typeof first === 'number' && typeof second === 'number' && second > first, 'later commit has a higher revision')

  const snapshot = createMockResponse()
  await app.handlers.get['/api/gallery-walk/:sessionId/feedback']?.({ params: { sessionId: 'gw1' } }, snapshot)
  assert.equal((snapshot.body as { revision: number }).revision, second)
})

void test('when the cross-instance subscription becomes active, local sockets are told to resync', async () => {
  const { sessions } = createCasStore({ gw1: createEmptyGalleryWalkSession('gw1') })
  const pending: { activate: (() => void) | null; onResubscribed?: () => void } = { activate: null }
  sessions.subscribeToBroadcast = (_channel, _handler, options) => {
    pending.onResubscribed = options?.onResubscribed
    return new Promise<void>((resolve) => {
      pending.activate = resolve
    })
  }
  const registered: Record<string, WsConnectionHandler> = {}
  const ws: WsRouter = {
    wss: { clients: new Set<ActiveBitsWebSocket>(), close() {} },
    register(path: string, handler: WsConnectionHandler) {
      registered[path] = handler
    },
  }
  const received: Record<string, string[]> = { gw1: [], other: [] }
  const connect = (sessionId: string) => {
    const socket = {
      readyState: 1,
      send(serialized: string) {
        received[sessionId]?.push(serialized)
      },
    } as unknown as ActiveBitsWebSocket
    ws.wss.clients?.add(socket)
    registered['/ws/gallery-walk']?.(socket, new URLSearchParams({ sessionId }), ws.wss)
  }
  setupGalleryWalkRoutes(createMockApp(), sessions, ws)

  // The socket is open (its client has re-read the session) before SUBSCRIBE is confirmed.
  connect('gw1')
  ws.wss.clients?.add({ readyState: 1, sessionId: 'other', send: (m: string) => received.other?.push(m) } as unknown as ActiveBitsWebSocket)
  await tick()
  assert.deepEqual(received.gw1, [], 'nothing until the subscription is active')

  console.log('[TEST] Expecting gallery-walk.subscription-active info logs below')
  pending.activate?.()
  await tick()
  assert.deepEqual(received.gw1, [JSON.stringify({ type: 'resync' })])
  assert.deepEqual(received.other, [], 'only sockets of that session')

  pending.onResubscribed?.()
  assert.equal(received.gw1?.length, 2, 'a subscriber reconnect asks for another resync')
})
