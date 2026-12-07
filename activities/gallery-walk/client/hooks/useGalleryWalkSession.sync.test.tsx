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

void test('a failed reconnect resync shows a sync warning that the next successful resync clears', async () => {
  const restore = installEnvironment()
  let failSnapshots = false
  let snapshotCalls = 0
  globalThis.fetch = (async () => {
    snapshotCalls += 1
    if (failSnapshots) {
      return new Response(JSON.stringify({ error: '[TEST] unavailable' }), { status: 503 })
    }
    return new Response(snapshotBody(snapshotCalls > 1 ? 'review' : 'gallery', snapshotCalls), { status: 200 })
  }) as typeof fetch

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
      act(() => socket.emitOpen()) // first open: no resync

      // A reconnect whose resync fails every attempt sets the warning, not `error`.
      failSnapshots = true
      const callsBefore = snapshotCalls
      act(() => socket.emitOpen())
      await waitFor(() => assert.ok(result.current.syncWarning))
      assert.equal(snapshotCalls - callsBefore, 4, 'retried 4 times before giving up')
      assert.equal(result.current.error, null, 'action errors are separate')

      // An action error set meanwhile must survive the warning being cleared.
      act(() => result.current.setError('Failed to update stage'))

      // The next reconnect succeeds: updates are caught up and the warning clears.
      failSnapshots = false
      act(() => socket.emitOpen())
      await waitFor(() => assert.equal(result.current.syncWarning, null))
      assert.equal(result.current.stage, 'review')
      assert.equal(result.current.reconnectResyncCount, 1)
      assert.equal(result.current.error, 'Failed to update stage')
    } finally {
      unmount()
      testingLibrary.cleanup()
    }
  } finally {
    restore()
  }
})
