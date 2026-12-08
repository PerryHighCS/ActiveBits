import test from 'node:test'
import assert from 'node:assert/strict'
import { createBroadcastSubscriptionHelper } from './core/broadcastUtils.js'

interface MockBroadcastMessage {
  type: string
}

interface MockClient {
  sessionId: string
  readyState: number
  send(msg: string): void
}

void test('createBroadcastSubscriptionHelper subscribes once and forwards messages', () => {
  let subscribedChannel: string | null = null
  let broadcastHandler: ((message: MockBroadcastMessage) => void) | null = null

  const sessions = {
    subscribeToBroadcast: (channel: string, handler: (message: MockBroadcastMessage) => void) => {
      if (subscribedChannel) {
        throw new Error('subscribe called multiple times')
      }
      subscribedChannel = channel
      broadcastHandler = handler
    },
  }

  const sentPayloads: string[] = []
  const ws = {
    wss: {
      clients: new Set<MockClient>([
        { sessionId: 'abc', readyState: 1, send: (msg) => sentPayloads.push(msg) },
        { sessionId: 'abc', readyState: 0, send: () => { throw new Error('should not send when not ready') } },
        { sessionId: 'other', readyState: 1, send: () => { throw new Error('wrong session') } },
        {
          sessionId: 'abc',
          readyState: 1,
          send: () => {
            throw new Error('send failure')
          },
        },
      ]),
    },
  }

  const ensure = createBroadcastSubscriptionHelper(sessions, ws)
  ensure('abc')
  ensure('abc')
  ensure('')

  assert.equal(subscribedChannel, 'session:abc:broadcast')
  // eslint-disable-next-line @typescript-eslint/strict-boolean-expressions
  assert.ok(broadcastHandler, 'handler was registered')

  console.log('[TEST] Testing broadcast robustness against individual WebSocket send failures (expected error output follows):')
  assert.doesNotThrow(() => {
    // After assert.ok(), we know broadcastHandler is not null/undefined
    void broadcastHandler!({ type: 'foo' })
  })
  assert.equal(sentPayloads.length, 1)
  assert.equal(sentPayloads[0], JSON.stringify({ type: 'foo' }))
})

void test('createBroadcastSubscriptionHelper no-ops without subscribe support or session id', () => {
  const sessions = {}
  const ws = { wss: { clients: new Set<MockClient>() } }
  const ensure = createBroadcastSubscriptionHelper(sessions, ws)

  assert.doesNotThrow(() => ensure('abc'))
  assert.doesNotThrow(() => ensure(null))

  const sessionsWithSubscribe = {
    subscribeToBroadcast: () => {
      throw new Error('should not subscribe when sessionId missing')
    },
  }
  const ensureMissingId = createBroadcastSubscriptionHelper(sessionsWithSubscribe, ws)
  assert.doesNotThrow(() => ensureMissingId(null))
})

void test('createBroadcastSubscriptionHelper continues after a forwarding predicate failure', () => {
  let broadcastHandler: ((message: MockBroadcastMessage) => void) | null = null
  const rejectedClient: MockClient = { sessionId: 'abc', readyState: 1, send: () => { throw new Error('must not send') } }
  const sentPayloads: string[] = []
  const forwardedClient: MockClient = {
    sessionId: 'abc',
    readyState: 1,
    send: (msg) => sentPayloads.push(msg),
  }
  const sessions = {
    subscribeToBroadcast: (_channel: string, handler: (message: MockBroadcastMessage) => void) => {
      broadcastHandler = handler
    },
  }
  const ws = { wss: { clients: new Set<MockClient>([rejectedClient, forwardedClient]) } }
  const ensure = createBroadcastSubscriptionHelper(sessions, ws, (client) => {
    if (client === rejectedClient) throw new Error('predicate failed')
    return true
  })

  ensure('abc')
  // eslint-disable-next-line @typescript-eslint/strict-boolean-expressions
  assert.ok(broadcastHandler, 'handler was registered')
  console.log('[TEST] Testing broadcast robustness against predicate failures (expected error output follows):')
  assert.doesNotThrow(() => void broadcastHandler!({ type: 'foo' }))
  assert.deepEqual(sentPayloads, [JSON.stringify({ type: 'foo' })])
})

void test('createBroadcastSubscriptionHelper applies transformMessage to the client payload but not the predicate', () => {
  let broadcastHandler: ((message: unknown) => void) | null = null
  const sentPayloads: string[] = []
  const predicateSawAudience: unknown[] = []
  const sessions = {
    subscribeToBroadcast: (_channel: string, handler: (message: unknown) => void) => { broadcastHandler = handler },
  }
  const ws = { wss: { clients: new Set([{ sessionId: 'abc', readyState: 1, send: (m: string) => sentPayloads.push(m) }]) } }
  const ensure = createBroadcastSubscriptionHelper(
    sessions,
    ws,
    (_client, message) => {
      predicateSawAudience.push((message as { audience?: unknown }).audience)
      return true
    },
    (message) => ({ type: (message as { type?: unknown }).type, payload: (message as { payload?: unknown }).payload }),
  )

  ensure('abc')
  // eslint-disable-next-line @typescript-eslint/strict-boolean-expressions
  assert.ok(broadcastHandler, 'handler was registered')
  assert.doesNotThrow(() => void broadcastHandler!({ type: 'foo', payload: { a: 1 }, audience: 'manager', origin: 'inst-1' }))

  assert.deepEqual(predicateSawAudience, ['manager'], 'predicate still sees the raw envelope')
  assert.deepEqual(JSON.parse(sentPayloads[0] as string), { type: 'foo', payload: { a: 1 } })
})

void test('createBroadcastSubscriptionHelper fails closed when transform or serialization throws', () => {
  let broadcastHandler: ((message: unknown) => void) | null = null
  const sentPayloads: string[] = []
  const sessions = {
    subscribeToBroadcast: (_channel: string, handler: (message: unknown) => void) => { broadcastHandler = handler },
  }
  const ws = { wss: { clients: new Set([{ sessionId: 'abc', readyState: 1, send: (m: string) => sentPayloads.push(m) }]) } }
  const ensure = createBroadcastSubscriptionHelper(
    sessions,
    ws,
    () => true,
    () => { throw new Error('bad shape') },
  )

  ensure('abc')
  // eslint-disable-next-line @typescript-eslint/strict-boolean-expressions
  assert.ok(broadcastHandler, 'handler was registered')
  console.log('[TEST] broadcast transform failure is expected below (fail closed, no delivery):')
  assert.doesNotThrow(() => void broadcastHandler!({ type: 'foo' }))
  assert.equal(sentPayloads.length, 0, 'nothing is delivered for an unprocessable message')
})

interface ReadinessStore {
  calls: Array<{ channel: string; handler: (message: unknown) => void; onResubscribed?: () => void }>
  settle: Array<{ resolve: () => void; reject: (err: Error) => void }>
  subscribeToBroadcast: (
    channel: string,
    handler: (message: unknown) => void,
    options?: { onResubscribed?: () => void },
  ) => Promise<void>
}

function createReadinessStore(): ReadinessStore {
  const store: ReadinessStore = {
    calls: [],
    settle: [],
    subscribeToBroadcast: (channel, handler, options) => {
      store.calls.push({ channel, handler, onResubscribed: options?.onResubscribed })
      return new Promise<void>((resolve, reject) => {
        store.settle.push({ resolve, reject })
      })
    },
  }
  return store
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

/** Polls until `condition` holds (timers can run late on a busy machine, never early). */
async function waitUntil(condition: () => boolean, timeoutMs = 2000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (!condition()) {
    if (Date.now() > deadline) assert.fail('condition not met in time')
    await new Promise((resolve) => setTimeout(resolve, 5))
  }
}

void test('createBroadcastSubscriptionHelper onActive runs when an async subscription is active and again on resubscribe', async () => {
  const store = createReadinessStore()
  const active: string[] = []
  const ws = { wss: { clients: new Set<MockClient>() } }
  const ensure = createBroadcastSubscriptionHelper(store, ws, undefined, undefined, { onActive: (id) => active.push(id) })

  ensure('abc')
  ensure('abc')
  assert.equal(store.calls.length, 1, 'subscribes once')
  await flush()
  assert.deepEqual(active, [], 'not active until the store confirms')

  store.settle[0]?.resolve()
  await flush()
  assert.deepEqual(active, ['abc'])

  store.calls[0]?.onResubscribed?.()
  assert.deepEqual(active, ['abc', 'abc'], 'a subscriber reconnect counts as active again')
})

void test('createBroadcastSubscriptionHelper retries a failed subscription with the same handler while a local socket remains', async () => {
  const store = createReadinessStore()
  const active: string[] = []
  const sockets = new Set<MockClient>([{ sessionId: 'abc', readyState: 1, send: () => {} }])
  const ensure = createBroadcastSubscriptionHelper(store, { wss: { clients: sockets } }, undefined, undefined, {
    onActive: (id) => active.push(id),
    retryBaseMs: 1,
  })

  ensure('abc')
  console.log('[TEST] Expecting a broadcast.subscribe-failed error below')
  store.settle[0]?.reject(new Error('[TEST] subscribe failed'))
  await waitUntil(() => store.calls.length === 2)
  assert.equal(store.calls[1]?.handler, store.calls[0]?.handler, 'the retry reuses the handler, so messages are not forwarded twice')

  store.settle[1]?.resolve()
  await flush()
  assert.deepEqual(active, ['abc'])
})

void test('createBroadcastSubscriptionHelper does not retry by timer without a local socket, but the next ensure subscribes again', async () => {
  const store = createReadinessStore()
  const ensure = createBroadcastSubscriptionHelper(store, { wss: { clients: new Set<MockClient>() } }, undefined, undefined, {
    onActive: () => {},
    retryBaseMs: 1,
  })

  ensure('abc')
  console.log('[TEST] Expecting a broadcast.subscribe-failed error below')
  store.settle[0]?.reject(new Error('[TEST] subscribe failed'))
  await new Promise((resolve) => setTimeout(resolve, 20))
  assert.equal(store.calls.length, 1, 'no socket needs it: no timed retry')

  ensure('abc')
  assert.equal(store.calls.length, 2, 'a later connection subscribes again')
})

void test('createBroadcastSubscriptionHelper readiness is opt-in and skipped for synchronous stores', async () => {
  const asyncStore = createReadinessStore()
  const ensureDefault = createBroadcastSubscriptionHelper(asyncStore, { wss: { clients: new Set<MockClient>() } })
  ensureDefault('abc')
  assert.equal(asyncStore.calls[0]?.onResubscribed, undefined, 'no onResubscribed without onActive')
  asyncStore.settle[0]?.reject(new Error('[TEST] ignored'))
  await flush()
  ensureDefault('abc')
  assert.equal(asyncStore.calls.length, 1, 'without onActive a session is subscribed once, as before')

  const active: string[] = []
  const syncStore = { subscribeToBroadcast: () => {} }
  const ensureSync = createBroadcastSubscriptionHelper(syncStore, { wss: { clients: new Set<MockClient>() } }, undefined, undefined, {
    onActive: (id) => active.push(id),
  })
  ensureSync('abc')
  await flush()
  assert.deepEqual(active, [], 'an in-process store has no readiness gap')
})

void test('createBroadcastSubscriptionHelper keeps retrying with growing delays until a subscription succeeds', async () => {
  const store = createReadinessStore()
  const active: string[] = []
  const sockets = new Set<MockClient>([{ sessionId: 'abc', readyState: 1, send: () => {} }])
  const ensure = createBroadcastSubscriptionHelper(store, { wss: { clients: sockets } }, undefined, undefined, {
    onActive: (id) => active.push(id),
    retryBaseMs: 10,
  })

  ensure('abc')
  console.log('[TEST] Expecting two broadcast.subscribe-failed errors below')
  store.settle[0]?.reject(new Error('[TEST] subscribe failed'))
  await waitUntil(() => store.calls.length === 2)

  store.settle[1]?.reject(new Error('[TEST] subscribe failed again'))
  await new Promise((resolve) => setTimeout(resolve, 12))
  assert.equal(store.calls.length, 2, 'the second retry waits longer (doubled delay)')
  await waitUntil(() => store.calls.length === 3)

  ensure('abc')
  assert.equal(store.calls.length, 3, 'a connection during a pending retry does not subscribe twice')
  store.settle[2]?.resolve()
  await flush()
  assert.deepEqual(active, ['abc'])
})

void test('createBroadcastSubscriptionHelper drops a timed retry when the last local socket closed meanwhile', async () => {
  const store = createReadinessStore()
  const socket: MockClient = { sessionId: 'abc', readyState: 1, send: () => {} }
  const ensure = createBroadcastSubscriptionHelper(store, { wss: { clients: new Set([socket]) } }, undefined, undefined, {
    onActive: () => {},
    retryBaseMs: 5,
  })

  ensure('abc')
  console.log('[TEST] Expecting a broadcast.subscribe-failed error below')
  store.settle[0]?.reject(new Error('[TEST] subscribe failed'))
  await flush()
  socket.readyState = 3
  await new Promise((resolve) => setTimeout(resolve, 20))
  assert.equal(store.calls.length, 1, 'nobody needs the session any more')
})

void test('createBroadcastSubscriptionHelper contains an onActive failure', async () => {
  const store = createReadinessStore()
  const ensure = createBroadcastSubscriptionHelper(store, { wss: { clients: new Set<MockClient>() } }, undefined, undefined, {
    onActive: () => {
      throw new Error('[TEST] onActive failed')
    },
  })
  ensure('abc')
  console.log('[TEST] Expecting a broadcast.on-active-failed error below')
  store.settle[0]?.resolve()
  await flush()
  assert.doesNotThrow(() => store.calls[0]?.onResubscribed?.())
})
