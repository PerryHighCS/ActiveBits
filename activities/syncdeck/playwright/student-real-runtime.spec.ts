import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test, type Browser, type BrowserContext, type Frame, type Page } from '@playwright/test'
import {
  awaitHostInstructorUpdate,
  collectHostReports,
  connectInstructorSocket,
  createConfiguredSession,
  deckFrame,
  openStudent as openStudentAtDeck,
  sendInstructorSetStateRelay,
  sendInstructorState,
  sendInstructorSyncToInstructor,
  startEmbeddedActivityOnSlide,
} from './support/boundaryHarness'

/**
 * Browser regressions for the SyncDeck student host against the published
 * reveal-iframe-sync 2.2.0 runtime (vendored under vendor/syncdeck-reveal-2.2.0,
 * see its README), not a model of it. They cover the paths the hand-written
 * fixture deck in student-boundary-navigation.spec.ts models: replay after an
 * iframe reload, backtracking, boundary ordering, and the top-slide fragment
 * lock across queue coalescing and vertical stacks. Assertions are behavioural:
 * where Reveal.js puts the student, and how far keyboard navigation can go.
 * The deck page only adds a command log and, with deferInit, holds
 * initialization (and so the runtime's ready signal) until the test posts
 * test-init, as a slow-loading deck would.
 */

const DECK_URL = 'https://slides.example/real-runtime-deck/'
const RUNTIME_DIR = join(dirname(fileURLToPath(import.meta.url)), 'vendor', 'syncdeck-reveal-2.2.0')
const RUNTIME_JS = readFileSync(join(RUNTIME_DIR, 'syncdeck-reveal.js'), 'utf8')
const RUNTIME_CSS = readFileSync(join(RUNTIME_DIR, 'syncdeck-reveal.css'), 'utf8')
const FRAGMENT_SLIDE_H = 9

function realDeckHtml(deferInit: boolean): string {
  const horizontal = (h: number) => `<section><h2>Slide ${h}</h2></section>`
  const slides = Array.from({ length: 12 }, (_, h) => h === FRAGMENT_SLIDE_H
    ? `<section>
        <section><h2>Slide 9</h2><p class="fragment">F0</p><p class="fragment">F1</p><p class="fragment">F2</p></section>
        <section><h2>Slide 9 child</h2></section>
      </section>`
    : horizontal(h)).join('\n')
  return `<!DOCTYPE html>
<html><head><title>Real runtime deck</title>
<link rel="stylesheet" href="syncdeck-reveal.css" />
<script src="syncdeck-reveal.js"></script>
</head><body>
<div class="reveal"><div class="slides">${slides}</div></div>
<script>
  window.__log = []
  window.addEventListener('message', (event) => {
    // Messages re-dispatched after a deferred init were logged when they arrived.
    if (!event.isTrusted) return
    const message = event.data
    if (message && message.type === 'test-barrier') {
      window.__log.push('barrier:' + message.id)
      return
    }
    if (message && message.type === 'reveal-sync' && message.action === 'command') {
      const name = message.payload && message.payload.name
      const payload = (message.payload && message.payload.payload) || {}
      const target = payload.state || payload.indices || payload
      window.__log.push(name + (target && Number.isFinite(target.indexh ?? target.h) ? ':' + (target.indexh ?? target.h) : ''))
    }
  })
  const start = () => initSyncDeckReveal({ deckId: 'real-runtime-deck', revealOverrides: { transition: 'none' } })
  if (${deferInit}) {
    // A real deck starts the runtime on DOMContentLoaded, so it hears the host's
    // setRole (sent on the iframe load event) and only its ready signal waits for
    // Reveal.js. With init deferred, buffer what arrives early and hand it to the
    // runtime when it publishes its API, which it does just before announcing ready.
    const early = []
    const buffer = (event) => {
      if (event.data && event.data.type === 'reveal-sync') early.push(event)
    }
    window.addEventListener('message', buffer)
    let api
    Object.defineProperty(window, 'RevealIframeSyncAPI', {
      configurable: true,
      get: () => api,
      set: (value) => {
        api = value
        window.removeEventListener('message', buffer)
        for (const event of early.splice(0)) {
          window.dispatchEvent(new MessageEvent('message', { data: event.data, origin: event.origin, source: event.source }))
        }
      },
    })
    window.addEventListener('message', function onReady(event) {
      if (event.data && event.data.type === 'test-init') {
        window.removeEventListener('message', onReady)
        start()
      }
    })
  } else {
    window.addEventListener('DOMContentLoaded', start)
  }
</script></body></html>`
}

async function serveRealDeck(context: BrowserContext, deferInit: boolean): Promise<void> {
  await context.route(`${DECK_URL}**`, async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname.endsWith('/syncdeck-reveal.js')) {
      await route.fulfill({ status: 200, contentType: 'text/javascript', body: RUNTIME_JS })
      return
    }
    if (url.pathname.endsWith('/syncdeck-reveal.css')) {
      await route.fulfill({ status: 200, contentType: 'text/css', body: RUNTIME_CSS })
      return
    }
    if (url.pathname.endsWith('/')) {
      await route.fulfill({ status: 200, contentType: 'text/html', body: realDeckHtml(deferInit) })
      return
    }
    await route.fulfill({ status: 404, body: '' })
  })
}

async function setUp(browser: Browser, options: { deferInit?: boolean; activitySlideH?: number } = {}) {
  const baseURL = test.info().project.use.baseURL
  if (typeof baseURL !== 'string') {
    throw new Error('Playwright baseURL must be configured for SyncDeck real-runtime coverage.')
  }
  const instructorContext = await browser.newContext({ baseURL })
  const instructorPage = await instructorContext.newPage()
  const session = await createConfiguredSession(instructorPage, DECK_URL)
  await startEmbeddedActivityOnSlide(instructorPage, session, options.activitySlideH ?? 3)
  await connectInstructorSocket(instructorPage, session)
  const studentContext = await browser.newContext({ baseURL })
  await serveRealDeck(studentContext, options.deferInit ?? false)
  const studentPage = await studentContext.newPage()
  return {
    instructorPage,
    sessionId: session.id,
    studentPage,
    close: async () => {
      await studentContext.close()
      await instructorContext.close()
    },
  }
}

async function deckIndices(frame: Frame): Promise<{ h: number; v: number; f: number | null }> {
  return await frame.evaluate(() => {
    const indices = (window as unknown as { Reveal: { getIndices: () => { h: number; v: number; f?: number } } }).Reveal.getIndices()
    return { h: indices.h, v: indices.v, f: typeof indices.f === 'number' ? indices.f : null }
  })
}

async function deckLog(frame: Frame): Promise<string[]> {
  return await frame.evaluate(() => [...((window as unknown as { __log?: string[] }).__log ?? [])])
}

async function awaitDeckReady(frame: Frame): Promise<void> {
  await expect.poll(() => frame.evaluate(() => Boolean((window as unknown as { Reveal?: { isReady?: () => boolean } }).Reveal?.isReady?.())).catch(() => false)).toBe(true)
}

async function expectIndices(frame: Frame, expected: { h: number; v: number; f: number | null }): Promise<void> {
  await expect.poll(() => deckIndices(frame)).toEqual(expected)
}

let barrierCount = 0

/** Waits until every message the student host already posted to the deck has arrived. */
async function flushHostToDeck(page: Page, frame: Frame): Promise<void> {
  barrierCount += 1
  const id = barrierCount
  await page.evaluate((barrierId) => {
    const deck = document.querySelector<HTMLIFrameElement>('iframe[title="SyncDeck Student Presentation"]')
    deck?.contentWindow?.postMessage({ type: 'test-barrier', id: barrierId }, '*')
  }, id)
  await expect.poll(() => deckLog(frame)).toContain(`barrier:${id}`)
}

async function pressInDeck(page: Page, frame: Frame, key: string): Promise<void> {
  await frame.evaluate(() => window.focus())
  await page.keyboard.press(key)
}

async function pressRepeatedly(page: Page, frame: Frame, key: string, times: number): Promise<void> {
  for (let index = 0; index < times; index += 1) {
    await pressInDeck(page, frame, key)
  }
}

/** Presses a key and waits until the student host has handled the move it reports. */
async function pressAndAwaitHost(page: Page, frame: Frame, key: string): Promise<void> {
  const { reports, stop } = collectHostReports(page, '[SyncDeck][StudentLocalIndicesUpdate]', 'localIndices')
  try {
    await pressInDeck(page, frame, key)
    const { h, v } = await deckIndices(frame)
    await expect.poll(() => reports.some((indices) => indices.h === h && indices.v === v)).toBe(true)
  } finally {
    stop()
  }
  await flushHostToDeck(page, frame)
}

/** Sends an instructor update and waits until the host has handled it and its output reached the deck. */
async function sendAndAwaitHost(studentPage: Page, frame: Frame, h: number, send: () => Promise<void>): Promise<void> {
  await awaitHostInstructorUpdate(studentPage, h, send)
  await flushHostToDeck(studentPage, frame)
}

async function signalInit(studentPage: Page): Promise<void> {
  await studentPage.evaluate(() => {
    const deck = document.querySelector<HTMLIFrameElement>('iframe[title="SyncDeck Student Presentation"]')
    deck?.contentWindow?.postMessage({ type: 'test-init' }, '*')
  })
}

/** Opens the student, waits for the deck, and starts from follow mode at the instructor. */
async function openFollowing(studentPage: Page, instructorPage: Page, sessionId: string, h: number, f: number, deferInit = false): Promise<Frame> {
  const frame = await openStudentAtDeck(studentPage, sessionId, DECK_URL)
  if (deferInit) {
    await signalInit(studentPage)
  }
  await awaitDeckReady(frame)
  await sendInstructorSyncToInstructor(instructorPage, h, f)
  await expect.poll(() => deckLog(frame)).toContain(`syncToInstructor:${h}`)
  await expect.poll(async () => (await deckIndices(frame)).h).toBe(h)
  // The runtime does not report a remote move, and the deck can report an earlier
  // position while Reveal.js finishes initializing (WebKit). Ask it for its state,
  // as a host may, so the host's record of the student position is current before
  // the test's own moves are judged against it.
  const { reports, stop } = collectHostReports(studentPage, '[SyncDeck][StudentLocalIndicesUpdate]', 'localIndices')
  try {
    await studentPage.evaluate(() => {
      const deck = document.querySelector<HTMLIFrameElement>('iframe[title="SyncDeck Student Presentation"]')
      deck?.contentWindow?.postMessage({ type: 'reveal-sync', version: '2.2.0', action: 'requestState', source: 'activebits-syncdeck-host', payload: {} }, '*')
    })
    await expect.poll(() => reports.some((indices) => indices.h === h)).toBe(true)
  } finally {
    stop()
  }
  await flushHostToDeck(studentPage, frame)
  return frame
}

/** Reloads the presentation iframe and returns its new frame once the document is back. */
async function reloadDeck(studentPage: Page, frame: Frame): Promise<Frame> {
  const reloaded = studentPage.waitForEvent('framenavigated', (navigated) => navigated.url().startsWith(DECK_URL))
  await frame.evaluate(() => {
    window.location.reload()
  })
  await reloaded
  await expect.poll(() => deckFrame(studentPage, DECK_URL).evaluate(() => document.readyState).catch(() => 'loading')).toBe('complete')
  return deckFrame(studentPage, DECK_URL)
}

/** Waits for the post-ready replay to restore a boundary on slide `h`. */
async function awaitReplayBoundary(studentPage: Page, frame: Frame, h: number): Promise<void> {
  await awaitDeckReady(frame)
  await expect.poll(() => deckLog(frame).catch(() => [] as string[])).toContain(`setStudentBoundary:${h}`)
  await flushHostToDeck(studentPage, frame)
}

test.describe('SyncDeck student boundary navigation against the reveal-iframe-sync 2.2.0 runtime', () => {
  test('an instructor release survives an iframe reload after a relayed boundary-free setState', async ({ browser }) => {
    const { instructorPage, sessionId, studentPage, close } = await setUp(browser)
    try {
      await sendInstructorState(instructorPage, 4, null)
      let frame = await openFollowing(studentPage, instructorPage, sessionId, 4, 0)
      await sendAndAwaitHost(studentPage, frame, 4, () => sendInstructorState(instructorPage, 4, 6))
      await sendAndAwaitHost(studentPage, frame, 5, () => sendInstructorSetStateRelay(instructorPage, 5))
      await expectIndices(frame, { h: 5, v: 0, f: null })

      // The reloaded deck starts where its URL says (remote moves do not update the
      // hash), so walk forward from there: the release still allows slide 6, no more.
      frame = await reloadDeck(studentPage, frame)
      await awaitReplayBoundary(studentPage, frame, 6)
      await pressRepeatedly(studentPage, frame, 'ArrowRight', 8)
      await expectIndices(frame, { h: 6, v: 0, f: null })
    } finally {
      await close()
    }
  })

  test('a reload on the released top slide, with the instructor down its stack, keeps the fragment lock', async ({ browser }) => {
    const { instructorPage, sessionId, studentPage, close } = await setUp(browser)
    try {
      await sendInstructorState(instructorPage, FRAGMENT_SLIDE_H, null, 1)
      let frame = await openFollowing(studentPage, instructorPage, sessionId, FRAGMENT_SLIDE_H, 1)
      await sendAndAwaitHost(studentPage, frame, FRAGMENT_SLIDE_H, () => sendInstructorState(instructorPage, FRAGMENT_SLIDE_H, FRAGMENT_SLIDE_H, 1))
      await expectIndices(frame, { h: FRAGMENT_SLIDE_H, v: 0, f: 1 })
      await pressAndAwaitHost(studentPage, frame, 'ArrowLeft')
      await expectIndices(frame, { h: FRAGMENT_SLIDE_H, v: 0, f: 0 })

      // The instructor moves down the stack with a boundary-free relay.
      await sendAndAwaitHost(studentPage, frame, FRAGMENT_SLIDE_H, () => sendInstructorSetStateRelay(instructorPage, FRAGMENT_SLIDE_H, 1, 0))
      await expectIndices(frame, { h: FRAGMENT_SLIDE_H, v: 0, f: 0 })

      frame = await reloadDeck(studentPage, frame)
      await awaitReplayBoundary(studentPage, frame, FRAGMENT_SLIDE_H)

      // Walking forward from wherever the reloaded deck starts: fragment 1 is
      // reachable; fragment 2 stays hidden, as before the reload.
      await pressRepeatedly(studentPage, frame, 'ArrowRight', FRAGMENT_SLIDE_H + 5)
      await expectIndices(frame, { h: FRAGMENT_SLIDE_H, v: 0, f: 1 })
    } finally {
      await close()
    }
  })

  test('a release through the instructor slide, queued while the deck loads, keeps the instructor fragment', async ({ browser }) => {
    const { instructorPage, sessionId, studentPage, close } = await setUp(browser, { deferInit: true })
    try {
      const frame = await openStudentAtDeck(studentPage, sessionId, DECK_URL)
      await awaitHostInstructorUpdate(studentPage, FRAGMENT_SLIDE_H, () => sendInstructorState(instructorPage, FRAGMENT_SLIDE_H, FRAGMENT_SLIDE_H, 2))
      await signalInit(studentPage)
      await awaitReplayBoundary(studentPage, frame, FRAGMENT_SLIDE_H)
      await expectIndices(frame, { h: FRAGMENT_SLIDE_H, v: 0, f: 2 })

      await pressRepeatedly(studentPage, frame, 'ArrowRight', 2)
      await expectIndices(frame, { h: FRAGMENT_SLIDE_H, v: 0, f: 2 })
    } finally {
      await close()
    }
  })

  test('a fragment shown while the deck reloads stays reachable after the instructor moves down the stack', async ({ browser }) => {
    const { instructorPage, sessionId, studentPage, close } = await setUp(browser, { deferInit: true })
    try {
      await sendInstructorState(instructorPage, FRAGMENT_SLIDE_H, null, 1)
      let frame = await openFollowing(studentPage, instructorPage, sessionId, FRAGMENT_SLIDE_H, 1, true)
      await sendAndAwaitHost(studentPage, frame, FRAGMENT_SLIDE_H, () => sendInstructorState(instructorPage, FRAGMENT_SLIDE_H, FRAGMENT_SLIDE_H, 1))
      for (let step = 0; step < 3; step += 1) {
        await pressAndAwaitHost(studentPage, frame, 'ArrowLeft')
      }
      await expectIndices(frame, { h: FRAGMENT_SLIDE_H - 1, v: 0, f: null })

      // While the reloaded deck initializes, the instructor shows fragment 2 and then
      // moves down the stack; the pre-ready queue keeps only the latter.
      frame = await reloadDeck(studentPage, frame)
      await awaitHostInstructorUpdate(studentPage, FRAGMENT_SLIDE_H, () => sendInstructorSetStateRelay(instructorPage, FRAGMENT_SLIDE_H, 0, 2))
      await awaitHostInstructorUpdate(studentPage, FRAGMENT_SLIDE_H, () => sendInstructorSetStateRelay(instructorPage, FRAGMENT_SLIDE_H, 1, 0))
      await signalInit(studentPage)
      await awaitReplayBoundary(studentPage, frame, FRAGMENT_SLIDE_H)

      // Fragment 2, shown during the reload, is reachable; nothing past it.
      await pressRepeatedly(studentPage, frame, 'ArrowRight', FRAGMENT_SLIDE_H + 6)
      await expectIndices(frame, { h: FRAGMENT_SLIDE_H, v: 0, f: 2 })
    } finally {
      await close()
    }
  })

  test('a relayed setState without a fragment keeps the first fragment hidden from a student who stepped back', async ({ browser }) => {
    const { instructorPage, sessionId, studentPage, close } = await setUp(browser)
    try {
      await sendInstructorState(instructorPage, FRAGMENT_SLIDE_H - 1, null)
      const frame = await openFollowing(studentPage, instructorPage, sessionId, FRAGMENT_SLIDE_H - 1, 0)
      await pressAndAwaitHost(studentPage, frame, 'ArrowLeft')
      await expectIndices(frame, { h: FRAGMENT_SLIDE_H - 2, v: 0, f: null })

      const before = (await deckLog(frame)).length
      await sendAndAwaitHost(studentPage, frame, FRAGMENT_SLIDE_H, () => sendInstructorSetStateRelay(instructorPage, FRAGMENT_SLIDE_H, 0, null))
      expect((await deckLog(frame)).slice(before).filter((entry) => !entry.startsWith('barrier:'))).toEqual([`syncInstructorPosition:${FRAGMENT_SLIDE_H}`])
      await expectIndices(frame, { h: FRAGMENT_SLIDE_H - 2, v: 0, f: null })

      await pressRepeatedly(studentPage, frame, 'ArrowRight', 4)
      await expectIndices(frame, { h: FRAGMENT_SLIDE_H, v: 0, f: -1 })
    } finally {
      await close()
    }
  })

  test('a host boundary keeps its fragment lock when the instructor moves down the stack', async ({ browser }) => {
    const { instructorPage, sessionId, studentPage, close } = await setUp(browser, { activitySlideH: FRAGMENT_SLIDE_H })
    try {
      await sendInstructorState(instructorPage, FRAGMENT_SLIDE_H, null, 1)
      const frame = await openFollowing(studentPage, instructorPage, sessionId, FRAGMENT_SLIDE_H, 1)

      // Overlay Back: the host moves the student and issues its own boundary at the
      // instructor's position, 9/0/1.
      const beforeBack = (await deckLog(frame)).length
      await studentPage.getByRole('button', { name: 'Previous slide' }).click()
      await expectIndices(frame, { h: FRAGMENT_SLIDE_H - 1, v: 0, f: null })
      await flushHostToDeck(studentPage, frame)
      expect((await deckLog(frame)).slice(beforeBack).filter((entry) => !entry.startsWith('barrier:'))).toEqual([`setState:${FRAGMENT_SLIDE_H - 1}`, `setStudentBoundary:${FRAGMENT_SLIDE_H}`])

      // The instructor moves down the stack with a boundary-free relay, and the
      // student follows. The deck's boundary already allows that child, so the host
      // sends no new boundary, and fragment 2, never shown, stays hidden on the way
      // back up.
      const beforeDown = (await deckLog(frame)).length
      await sendAndAwaitHost(studentPage, frame, FRAGMENT_SLIDE_H, () => sendInstructorSetStateRelay(instructorPage, FRAGMENT_SLIDE_H, 1, 0))
      expect((await deckLog(frame)).slice(beforeDown).filter((entry) => entry.startsWith('setStudentBoundary'))).toEqual([])
      await expectIndices(frame, { h: FRAGMENT_SLIDE_H, v: 1, f: null })
      await pressInDeck(studentPage, frame, 'ArrowUp')
      await pressRepeatedly(studentPage, frame, 'ArrowRight', 3)
      await expectIndices(frame, { h: FRAGMENT_SLIDE_H, v: 0, f: 1 })

      // Back up on the top slide, the instructor shows fragment 2: the host refreshes
      // its boundary and the fragment opens.
      await sendAndAwaitHost(studentPage, frame, FRAGMENT_SLIDE_H, () => sendInstructorSetStateRelay(instructorPage, FRAGMENT_SLIDE_H, 0, 2))
      await pressRepeatedly(studentPage, frame, 'ArrowRight', 2)
      await expectIndices(frame, { h: FRAGMENT_SLIDE_H, v: 0, f: 2 })
    } finally {
      await close()
    }
  })

  test('a student down the stack still gets the instructor fragment for when they return up', async ({ browser }) => {
    const { instructorPage, sessionId, studentPage, close } = await setUp(browser)
    try {
      await sendInstructorState(instructorPage, FRAGMENT_SLIDE_H, null, 1)
      const frame = await openFollowing(studentPage, instructorPage, sessionId, FRAGMENT_SLIDE_H, 1)
      await pressAndAwaitHost(studentPage, frame, 'ArrowLeft')
      await pressAndAwaitHost(studentPage, frame, 'ArrowDown')
      await expectIndices(frame, { h: FRAGMENT_SLIDE_H, v: 1, f: null })

      const before = (await deckLog(frame)).length
      await sendAndAwaitHost(studentPage, frame, FRAGMENT_SLIDE_H, () => sendInstructorState(instructorPage, FRAGMENT_SLIDE_H, null, 2))
      expect((await deckLog(frame)).slice(before).filter((entry) => !entry.startsWith('barrier:'))).toEqual([`syncInstructorPosition:${FRAGMENT_SLIDE_H}`])
      await expectIndices(frame, { h: FRAGMENT_SLIDE_H, v: 1, f: null })

      await pressInDeck(studentPage, frame, 'ArrowUp')
      await pressRepeatedly(studentPage, frame, 'ArrowRight', 4)
      await expectIndices(frame, { h: FRAGMENT_SLIDE_H, v: 0, f: 2 })
    } finally {
      await close()
    }
  })
})
