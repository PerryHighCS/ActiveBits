import test from 'node:test'
import assert from 'node:assert/strict'
import * as React from 'react'
import { JSDOM } from 'jsdom'

;(globalThis as { React?: typeof React }).React = React

type Handler = ((...args: unknown[]) => void) | null

class TestWebSocket {
  static instances: TestWebSocket[] = []
  readyState = 1
  onopen: Handler = null
  onmessage: Handler = null
  onclose: Handler = null
  onerror: Handler = null
  constructor(readonly url: string) {
    TestWebSocket.instances.push(this)
  }
  send(): void {}
  close(): void {
    this.readyState = 3
  }
  emitOpen(): void {
    this.onopen?.(new Event('open'))
  }
  emitMessage(data: unknown): void {
    this.onmessage?.({ data: JSON.stringify(data) })
  }
}

function installEnvironment() {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/manage/gallery-walk/S1' })
  const previous = {
    window: globalThis.window,
    document: globalThis.document,
    navigator: Object.getOwnPropertyDescriptor(globalThis, 'navigator'),
    HTMLElement: globalThis.HTMLElement,
    Node: globalThis.Node,
    WebSocket: globalThis.WebSocket,
    fetch: globalThis.fetch,
  }
  ;(globalThis as { window?: Window & typeof globalThis }).window = dom.window as unknown as Window & typeof globalThis
  ;(globalThis as { document?: Document }).document = dom.window.document
  Object.defineProperty(globalThis, 'navigator', { configurable: true, writable: true, value: dom.window.navigator })
  globalThis.HTMLElement = dom.window.HTMLElement
  globalThis.Node = dom.window.Node
  globalThis.WebSocket = TestWebSocket as unknown as typeof WebSocket
  dom.window.WebSocket = TestWebSocket as unknown as typeof WebSocket
  return () => {
    dom.window.close()
    ;(globalThis as { window?: Window & typeof globalThis }).window = previous.window
    ;(globalThis as { document?: Document }).document = previous.document
    if (previous.navigator) Object.defineProperty(globalThis, 'navigator', previous.navigator)
    globalThis.HTMLElement = previous.HTMLElement
    globalThis.Node = previous.Node
    globalThis.WebSocket = previous.WebSocket
    globalThis.fetch = previous.fetch
    TestWebSocket.instances = []
  }
}

const snapshotBody = (stage: string, revision: number) => JSON.stringify({
  stage,
  revision,
  feedback: [],
  reviewees: {},
  reviewers: {},
  config: { title: 'Critique' },
})

function installSnapshotServer() {
  const server = { stage: 'gallery', revision: 1, fail: false, calls: 0 }
  globalThis.fetch = (async () => {
    server.calls += 1
    if (server.fail) {
      return new Response(JSON.stringify({ error: '[TEST] unavailable' }), { status: 503 })
    }
    return new Response(snapshotBody(server.stage, server.revision), { status: 200 })
  }) as typeof fetch
  return server
}

void test('a failed socket resync shows a sync warning that the next successful resync clears', async () => {
  const restore = installEnvironment()
  const server = installSnapshotServer()

  try {
    console.log('[TEST] Expecting "Gallery walk resync after reconnect failed" warnings below')
    const testingLibrary = await import('@testing-library/react')
    const { default: useGalleryWalkSession } = await import('./useGalleryWalkSession.js')
    const { act, renderHook, waitFor } = testingLibrary

    const { result, unmount } = renderHook(() => useGalleryWalkSession('S1', { resyncRetryBaseMs: 1 }))
    try {
      await waitFor(() => assert.equal(result.current.isLoading, false))
      assert.equal(result.current.stage, 'gallery')
      assert.equal(result.current.syncWarning, null)

      const socket = TestWebSocket.instances.at(-1)
      assert.ok(socket, 'the hook opened a socket')
      // The first open also resyncs: changes made before the subscription are caught up.
      server.stage = 'review'
      server.revision = 2
      act(() => socket.emitOpen())
      await waitFor(() => assert.equal(result.current.socketResyncCount, 1))
      assert.equal(result.current.stage, 'review')

      // A reconnect whose resync fails every attempt sets the warning, not `error`.
      server.fail = true
      const callsBefore = server.calls
      act(() => socket.emitOpen())
      await waitFor(() => assert.ok(result.current.syncWarning))
      assert.equal(server.calls - callsBefore, 4, 'retried 4 times before giving up')
      assert.equal(result.current.error, null, 'action errors are separate')

      // An action error set meanwhile must survive the warning being cleared.
      act(() => result.current.setError('Failed to update stage'))

      // The next reconnect succeeds: updates are caught up and the warning clears.
      server.fail = false
      server.stage = 'gallery'
      server.revision = 3
      act(() => socket.emitOpen())
      await waitFor(() => assert.equal(result.current.syncWarning, null))
      assert.equal(result.current.stage, 'gallery')
      assert.equal(result.current.socketResyncCount, 2)
      assert.equal(result.current.error, 'Failed to update stage')
    } finally {
      unmount()
      testingLibrary.cleanup()
    }
  } finally {
    restore()
  }
})

void test('when the first socket attempt fails, the first successful open catches up', async () => {
  const restore = installEnvironment()
  const server = installSnapshotServer()

  try {
    const testingLibrary = await import('@testing-library/react')
    const { default: useGalleryWalkSession } = await import('./useGalleryWalkSession.js')
    const { act, renderHook, waitFor } = testingLibrary

    const { result, unmount } = renderHook(() => useGalleryWalkSession('S1', { resyncRetryBaseMs: 1 }))
    try {
      await waitFor(() => assert.equal(result.current.isLoading, false))
      assert.equal(result.current.stage, 'gallery')

      // The first attempt closes without ever opening; meanwhile the stage changes
      // (its broadcast is lost because nothing was subscribed).
      const first = TestWebSocket.instances.at(-1)
      assert.ok(first)
      server.stage = 'review'
      server.revision = 2
      act(() => {
        first.readyState = 3
        first.onclose?.({ code: 1006, reason: '' })
      })

      // The hook reconnects (after its reconnect delay); the first successful open resyncs.
      await waitFor(() => assert.ok(TestWebSocket.instances.length > 1), { timeout: 5000 })
      const second = TestWebSocket.instances.at(-1)
      assert.ok(second && second !== first)
      act(() => second.emitOpen())
      await waitFor(() => assert.equal(result.current.stage, 'review'))
      assert.equal(result.current.socketResyncCount, 1)
    } finally {
      unmount()
      testingLibrary.cleanup()
    }
  } finally {
    restore()
  }
})

void test('a snapshot requested before a reconnect cannot clear the warning that reconnect set', async () => {
  const restore = installEnvironment()
  const server = installSnapshotServer()
  const answer = globalThis.fetch
  // While `hold` is set, the next request waits until the test releases it.
  const held: { hold: boolean; release: (() => void) | null } = { hold: false, release: null }
  globalThis.fetch = (async (...args: Parameters<typeof fetch>) => {
    if (held.hold) {
      held.hold = false
      await new Promise<void>((resolve) => {
        held.release = resolve
      })
      return new Response(snapshotBody('gallery', 1), { status: 200 })
    }
    return answer(...args)
  }) as typeof fetch

  try {
    console.log('[TEST] Expecting "Gallery walk resync after reconnect failed" warnings below')
    const testingLibrary = await import('@testing-library/react')
    const { default: useGalleryWalkSession } = await import('./useGalleryWalkSession.js')
    const { act, renderHook, waitFor } = testingLibrary

    const { result, unmount } = renderHook(() => useGalleryWalkSession('S1', { resyncRetryBaseMs: 1 }))
    try {
      await waitFor(() => assert.equal(result.current.isLoading, false))
      const socket = TestWebSocket.instances.at(-1)
      assert.ok(socket)

      // A refresh starts and stalls; then the socket reconnects and its resync fails.
      held.hold = true
      let stalled: Promise<void> = Promise.resolve()
      act(() => {
        stalled = result.current.refresh()
      })
      await waitFor(() => assert.ok(held.release, 'the refresh request is in flight'))
      server.fail = true
      act(() => socket.emitOpen())
      await waitFor(() => assert.ok(result.current.syncWarning))

      // The stalled refresh now succeeds, but it was read before the gap: the warning stays.
      await act(async () => {
        held.release?.()
        await stalled
      })
      assert.ok(result.current.syncWarning, 'an older snapshot does not hide the warning')

      // A refresh started after the latest open does cover the gap and clears it.
      server.fail = false
      await act(async () => {
        await result.current.refresh()
      })
      assert.equal(result.current.syncWarning, null)
    } finally {
      unmount()
      testingLibrary.cleanup()
    }
  } finally {
    restore()
  }
})

void test('a resync that succeeds while the initial load is stalled ends loading', async () => {
  const restore = installEnvironment()
  const server = installSnapshotServer()
  const answer = globalThis.fetch
  // The first request (the initial load) hangs until the test releases it.
  const held: { first: boolean; release: (() => void) | null } = { first: true, release: null }
  globalThis.fetch = (async (...args: Parameters<typeof fetch>) => {
    if (held.first) {
      held.first = false
      await new Promise<void>((resolve) => {
        held.release = resolve
      })
      return new Response(snapshotBody('gallery', 1), { status: 200 })
    }
    return answer(...args)
  }) as typeof fetch

  try {
    const testingLibrary = await import('@testing-library/react')
    const { default: useGalleryWalkSession } = await import('./useGalleryWalkSession.js')
    const { act, renderHook, waitFor } = testingLibrary

    const { result, unmount } = renderHook(() => useGalleryWalkSession('S1', { resyncRetryBaseMs: 1 }))
    try {
      await waitFor(() => assert.ok(held.release, 'the initial load is in flight'))
      assert.equal(result.current.isLoading, true)

      // The socket opens and its resync reads a newer snapshot.
      server.stage = 'review'
      server.revision = 2
      const socket = TestWebSocket.instances.at(-1)
      assert.ok(socket)
      act(() => socket.emitOpen())
      await waitFor(() => assert.equal(result.current.socketResyncCount, 1))
      assert.equal(result.current.stage, 'review')
      assert.equal(result.current.isLoading, false, 'recovered data is shown without waiting for the stalled load')

      // The stalled initial load finishes with older data: it neither rolls back nor reloads.
      await act(async () => {
        held.release?.()
        await new Promise((resolve) => setTimeout(resolve, 0))
      })
      assert.equal(result.current.stage, 'review')
      assert.equal(result.current.isLoading, false)
    } finally {
      unmount()
      testingLibrary.cleanup()
    }
  } finally {
    restore()
  }
})

void test('a server resync notice re-reads the session and starts a new gap', async () => {
  const restore = installEnvironment()
  const server = installSnapshotServer()

  try {
    const testingLibrary = await import('@testing-library/react')
    const { default: useGalleryWalkSession } = await import('./useGalleryWalkSession.js')
    const { act, renderHook, waitFor } = testingLibrary

    const { result, unmount } = renderHook(() => useGalleryWalkSession('S1', { resyncRetryBaseMs: 1 }))
    try {
      await waitFor(() => assert.equal(result.current.isLoading, false))
      const socket = TestWebSocket.instances.at(-1)
      assert.ok(socket)
      act(() => socket.emitOpen())
      await waitFor(() => assert.equal(result.current.socketResyncCount, 1))

      // A commit on another instance was published before this instance's subscription
      // was active, so no broadcast arrives; the server then sends a resync notice.
      server.stage = 'review'
      server.revision = 2
      act(() => socket.emitMessage({ type: 'resync' }))
      await waitFor(() => assert.equal(result.current.socketResyncCount, 2))
      assert.equal(result.current.stage, 'review')
      assert.equal(result.current.lastMessage, null, 'the notice is not an update message')
    } finally {
      unmount()
      testingLibrary.cleanup()
    }
  } finally {
    restore()
  }
})

/** Per-session snapshot server: each session's next responses can be held or failed. */
function installSessionServer() {
  const server = {
    calls: [] as string[],
    failNext: {} as Record<string, number>,
    hold: {} as Record<string, boolean>,
    release: {} as Record<string, (fail: boolean) => void>,
  }
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const id = /\/api\/gallery-walk\/([^/]+)\/feedback$/.exec(String(input))?.[1] ?? '?'
    server.calls.push(id)
    if (server.hold[id] === true) {
      server.hold[id] = false
      const fail = await new Promise<boolean>((resolve) => {
        server.release[id] = resolve
      })
      if (fail) return new Response(JSON.stringify({ error: `[TEST] ${id} unavailable` }), { status: 503 })
    } else if ((server.failNext[id] ?? 0) > 0) {
      server.failNext[id] = (server.failNext[id] ?? 0) - 1
      return new Response(JSON.stringify({ error: `[TEST] ${id} unavailable` }), { status: 503 })
    }
    return new Response(JSON.stringify({ stage: 'gallery', revision: 1, config: { title: id } }), { status: 200 })
  }) as typeof fetch
  return server
}

void test('a refresh or action error from the previous session does not reach the newly selected one', async () => {
  const restore = installEnvironment()
  const server = installSessionServer()

  try {
    const testingLibrary = await import('@testing-library/react')
    const { default: useGalleryWalkSession } = await import('./useGalleryWalkSession.js')
    const { act, renderHook, waitFor } = testingLibrary

    const { result, rerender, unmount } = renderHook(
      ({ id }: { id: string }) => useGalleryWalkSession(id, { resyncRetryBaseMs: 1 }),
      { initialProps: { id: 'S1' } },
    )
    try {
      await waitFor(() => assert.equal(result.current.isLoading, false))
      const s1SetError = result.current.setError

      // An S1 refresh stalls; the page switches to S2, whose first load also stalls.
      server.hold.S1 = true
      let s1Refresh: Promise<void> = Promise.resolve()
      act(() => {
        s1Refresh = result.current.refresh()
      })
      await waitFor(() => assert.ok(server.release.S1))
      server.hold.S2 = true
      rerender({ id: 'S2' })
      await waitFor(() => assert.ok(server.release.S2))
      assert.equal(result.current.isLoading, true)

      // The S1 refresh now fails: S2 shows neither its error nor a finished load.
      console.log('[TEST] Expecting an S1 snapshot failure after switching to S2')
      await act(async () => {
        server.release.S1?.(true)
        await s1Refresh
      })
      assert.equal(result.current.error, null, 'S1 refresh error not shown on S2')
      assert.equal(result.current.isLoading, true, 'S2 is still loading')

      // An action error reported through S1's setError (e.g. a failed stage change) is dropped.
      act(() => s1SetError('[TEST] Failed to update stage'))
      assert.equal(result.current.error, null)

      await act(async () => {
        server.release.S2?.(false)
        await new Promise((resolve) => setTimeout(resolve, 0))
      })
      assert.equal(result.current.isLoading, false)
      assert.equal(result.current.sessionTitle, 'S2')

      // S2's own errors still show.
      act(() => result.current.setError('[TEST] Failed to update stage'))
      assert.equal(result.current.error, '[TEST] Failed to update stage')
    } finally {
      unmount()
      testingLibrary.cleanup()
    }
  } finally {
    restore()
  }
})

void test('a resync that fails and then succeeds catches up without a warning', async () => {
  const restore = installEnvironment()
  const server = installSessionServer()

  try {
    const testingLibrary = await import('@testing-library/react')
    const { default: useGalleryWalkSession } = await import('./useGalleryWalkSession.js')
    const { act, renderHook, waitFor } = testingLibrary

    const { result, unmount } = renderHook(() => useGalleryWalkSession('S1', { resyncRetryBaseMs: 1 }))
    try {
      await waitFor(() => assert.equal(result.current.isLoading, false))
      const socket = TestWebSocket.instances.at(-1)
      assert.ok(socket)
      const before = server.calls.length
      server.failNext.S1 = 2
      act(() => socket.emitOpen())
      await waitFor(() => assert.equal(result.current.socketResyncCount, 1))
      assert.equal(server.calls.length - before, 3, 'two failed attempts, then success')
      assert.equal(result.current.syncWarning, null)
      assert.equal(result.current.error, null)
    } finally {
      unmount()
      testingLibrary.cleanup()
    }
  } finally {
    restore()
  }
})

void test('switching sessions during a resync backoff stops the old retries quietly', async () => {
  const restore = installEnvironment()
  const server = installSessionServer()

  try {
    const testingLibrary = await import('@testing-library/react')
    const { default: useGalleryWalkSession } = await import('./useGalleryWalkSession.js')
    const { act, renderHook, waitFor } = testingLibrary

    const { result, rerender, unmount } = renderHook(
      ({ id }: { id: string }) => useGalleryWalkSession(id, { resyncRetryBaseMs: 50 }),
      { initialProps: { id: 'S1' } },
    )
    try {
      await waitFor(() => assert.equal(result.current.isLoading, false))
      const socket = TestWebSocket.instances.at(-1)
      assert.ok(socket)
      console.log('[TEST] Expecting failed S1 resync attempts before the session switch')
      server.failNext.S1 = 10
      const s1Before = server.calls.filter((id) => id === 'S1').length
      act(() => socket.emitOpen())
      await waitFor(() => assert.equal(server.calls.filter((id) => id === 'S1').length, s1Before + 1))

      // During the backoff, the page switches to S2.
      rerender({ id: 'S2' })
      await waitFor(() => assert.equal(result.current.sessionTitle, 'S2'))
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 400))
      })
      assert.equal(server.calls.filter((id) => id === 'S1').length, s1Before + 1, 'no S1 retry after the switch')
      assert.equal(result.current.syncWarning, null, 'no warning for S1 shown on S2')
      assert.equal(result.current.socketResyncCount, 0, 'S1 resync not counted for S2')
    } finally {
      unmount()
      testingLibrary.cleanup()
    }
  } finally {
    restore()
  }
})
