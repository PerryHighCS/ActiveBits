import test from 'node:test'
import assert from 'node:assert/strict'
import * as React from 'react'
import { JSDOM } from 'jsdom'

;(globalThis as { React?: typeof React }).React = React

class QuietWebSocket {
  readyState = 0
  onopen: (() => void) | null = null
  onmessage: (() => void) | null = null
  onclose: (() => void) | null = null
  onerror: (() => void) | null = null
  constructor(readonly url: string) {}
  send(): void {}
  close(): void {
    this.readyState = 3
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
  globalThis.WebSocket = QuietWebSocket as unknown as typeof WebSocket
  dom.window.WebSocket = QuietWebSocket as unknown as typeof WebSocket
  return () => {
    dom.window.close()
    ;(globalThis as { window?: Window & typeof globalThis }).window = previous.window
    ;(globalThis as { document?: Document }).document = previous.document
    if (previous.navigator) Object.defineProperty(globalThis, 'navigator', previous.navigator)
    globalThis.HTMLElement = previous.HTMLElement
    globalThis.Node = previous.Node
    globalThis.WebSocket = previous.WebSocket
    globalThis.fetch = previous.fetch
  }
}

const AUTOSAVE_WINDOW_MS = 800 // the manager debounces title saves by 600 ms
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

void test('switching sessions never autosaves a title; a local edit (even empty) still does', async () => {
  const restore = installEnvironment()
  const titlePosts: Array<{ url: string; title: unknown }> = []
  let releaseS2: (() => void) | null = null
  const s2Ready = new Promise<void>((resolve) => {
    releaseS2 = resolve
  })

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (url.endsWith('/title') && init?.method === 'POST') {
      titlePosts.push({ url, title: (JSON.parse(String(init.body)) as { title?: unknown }).title })
      return new Response(JSON.stringify({ ok: true }), { status: 200 })
    }
    if (url === '/api/gallery-walk/S1/feedback') {
      return new Response(JSON.stringify({ stage: 'gallery', revision: 3, config: { title: 'Alpha' } }), { status: 200 })
    }
    if (url === '/api/gallery-walk/S2/feedback') {
      await s2Ready // the next session's snapshot is slow
      return new Response(JSON.stringify({ stage: 'gallery', revision: 5, config: { title: 'Beta' } }), { status: 200 })
    }
    return new Response(JSON.stringify({}), { status: 200 })
  }) as typeof fetch

  try {
    const testingLibrary = await import('@testing-library/react')
    const router = await import('react-router')
    const { default: ManagerPage } = await import('./ManagerPage.js')
    const memoryRouter = router.createMemoryRouter(
      [{ path: '/manage/gallery-walk/:sessionId', element: <ManagerPage /> }],
      { initialEntries: ['/manage/gallery-walk/S1'] },
    )
    const rendered = testingLibrary.render(<router.RouterProvider router={memoryRouter} />)
    try {
      const titleInput = () => rendered.getByLabelText('Session title') as HTMLInputElement
      await testingLibrary.waitFor(() => assert.equal(titleInput().value, 'Alpha'))

      // Switch to S2 while its snapshot is pending: the reset's empty title must not be saved.
      await testingLibrary.act(async () => {
        await memoryRouter.navigate('/manage/gallery-walk/S2')
      })
      await testingLibrary.act(async () => {
        await sleep(AUTOSAVE_WINDOW_MS)
      })
      assert.deepEqual(titlePosts, [], 'no title saved during the session switch')

      // The snapshot's title arrives; it is server data, so it is not saved back either.
      await testingLibrary.act(async () => {
        releaseS2?.()
        await sleep(0)
      })
      await testingLibrary.waitFor(() => assert.equal(titleInput().value, 'Beta'))
      await testingLibrary.act(async () => {
        await sleep(AUTOSAVE_WINDOW_MS)
      })
      assert.deepEqual(titlePosts, [], 'a snapshot title is not posted back')

      // A local edit to an empty title is intentional and is saved to the shown session.
      testingLibrary.fireEvent.change(titleInput(), { target: { value: '' } })
      await testingLibrary.act(async () => {
        await sleep(AUTOSAVE_WINDOW_MS)
      })
      assert.deepEqual(titlePosts, [{ url: '/api/gallery-walk/S2/title', title: '' }])
    } finally {
      rendered.unmount()
      testingLibrary.cleanup()
    }
  } finally {
    restore()
  }
})

void test('a stage reply from the previous session is ignored after switching sessions', async () => {
  const restore = installEnvironment()
  let releaseStageReply: (() => void) | null = null
  const stageReplyReady = new Promise<void>((resolve) => {
    releaseStageReply = resolve
  })

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (url === '/api/gallery-walk/S1/stage' && init?.method === 'POST') {
      await stageReplyReady // S1's reply is delayed past the session switch
      return new Response(JSON.stringify({ ok: true, stage: 'review', revision: 100 }), { status: 200 })
    }
    if (url === '/api/gallery-walk/S1/feedback') {
      return new Response(JSON.stringify({ stage: 'gallery', revision: 3, config: { title: 'Alpha' } }), { status: 200 })
    }
    if (url === '/api/gallery-walk/S2/feedback') {
      return new Response(JSON.stringify({ stage: 'gallery', revision: 2, config: { title: 'Beta' } }), { status: 200 })
    }
    return new Response(JSON.stringify({}), { status: 200 })
  }) as typeof fetch

  try {
    const testingLibrary = await import('@testing-library/react')
    const router = await import('react-router')
    const { default: ManagerPage } = await import('./ManagerPage.js')
    const memoryRouter = router.createMemoryRouter(
      [{ path: '/manage/gallery-walk/:sessionId', element: <ManagerPage /> }],
      { initialEntries: ['/manage/gallery-walk/S1'] },
    )
    const rendered = testingLibrary.render(<router.RouterProvider router={memoryRouter} />)
    try {
      const titleInput = () => rendered.getByLabelText('Session title') as HTMLInputElement
      await testingLibrary.waitFor(() => assert.equal(titleInput().value, 'Alpha'))

      // Ask S1 to switch to review; its reply is held.
      testingLibrary.fireEvent.click(rendered.getByRole('button', { name: 'Switch to Feedback review mode' }))

      await testingLibrary.act(async () => {
        await memoryRouter.navigate('/manage/gallery-walk/S2')
      })
      await testingLibrary.waitFor(() => assert.equal(titleInput().value, 'Beta'))

      // S1's reply (revision 100) arrives after S2's snapshot (revision 2): it must not
      // change S2's stage or block S2's later updates.
      await testingLibrary.act(async () => {
        releaseStageReply?.()
        await sleep(20)
      })
      assert.equal(rendered.queryAllByRole('button', { name: 'Switch to Feedback review mode' }).length, 1, 'S2 still shows gallery mode')
    } finally {
      rendered.unmount()
      testingLibrary.cleanup()
    }
  } finally {
    restore()
  }
})

void test('a title save aborted by a session switch does not leave the next session "Saving…"', async () => {
  const restore = installEnvironment()
  let titlePostStarted = false

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (url === '/api/gallery-walk/S1/title' && init?.method === 'POST') {
      titlePostStarted = true
      // The save hangs until the page aborts it.
      return await new Promise<Response>((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
      })
    }
    if (url === '/api/gallery-walk/S1/feedback') {
      return new Response(JSON.stringify({ stage: 'gallery', revision: 3, config: { title: 'Alpha' } }), { status: 200 })
    }
    if (url === '/api/gallery-walk/S2/feedback') {
      return new Response(JSON.stringify({ stage: 'gallery', revision: 2, config: { title: 'Beta' } }), { status: 200 })
    }
    return new Response(JSON.stringify({}), { status: 200 })
  }) as typeof fetch

  try {
    const testingLibrary = await import('@testing-library/react')
    const router = await import('react-router')
    const { default: ManagerPage } = await import('./ManagerPage.js')
    const memoryRouter = router.createMemoryRouter(
      [{ path: '/manage/gallery-walk/:sessionId', element: <ManagerPage /> }],
      { initialEntries: ['/manage/gallery-walk/S1'] },
    )
    const rendered = testingLibrary.render(<router.RouterProvider router={memoryRouter} />)
    try {
      const titleInput = () => rendered.getByLabelText('Session title') as HTMLInputElement
      await testingLibrary.waitFor(() => assert.equal(titleInput().value, 'Alpha'))

      // Edit S1's title and let its save start (and hang).
      testingLibrary.fireEvent.change(titleInput(), { target: { value: 'Alpha 2' } })
      await testingLibrary.act(async () => {
        await sleep(AUTOSAVE_WINDOW_MS)
      })
      assert.ok(titlePostStarted, 'the S1 title save is in flight')
      assert.equal(rendered.queryAllByText('Saving…').length, 1)

      // Switch to S2: the S1 save is aborted, and S2 has no save of its own.
      await testingLibrary.act(async () => {
        await memoryRouter.navigate('/manage/gallery-walk/S2')
      })
      await testingLibrary.waitFor(() => assert.equal(titleInput().value, 'Beta'))
      await testingLibrary.act(async () => {
        await sleep(20)
      })
      assert.equal(rendered.queryAllByText('Saving…').length, 0, 'S2 does not show the aborted S1 save')
      assert.equal(rendered.queryAllByText('Saved').length, 1)
    } finally {
      rendered.unmount()
      testingLibrary.cleanup()
    }
  } finally {
    restore()
  }
})
