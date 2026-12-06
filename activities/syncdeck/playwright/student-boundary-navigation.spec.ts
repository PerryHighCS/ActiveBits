import { expect, test, type Browser, type BrowserContext, type ConsoleMessage, type Frame, type Page } from '@playwright/test'

/**
 * Browser regression for the SyncDeck student host <-> presentation boundary
 * contract (PR #406). The host forwards instructor WebSocket updates to the deck
 * iframe, queues payloads until the iframe is ready, and pairs local overlay
 * navigation's `setState` with a `setStudentBoundary`. The fixture deck below
 * implements the syncdeck-reveal student rules the fix depends on:
 * - an explicit boundary (`setStudentBoundary` / `allowStudentForwardTo`) is never
 *   advanced by a later `setState`; without one, `setState` captures the boundary;
 * - remote commands skip enforcement; a local (keyboard) move past the boundary
 *   snaps back to it;
 * - `syncToInstructor` drops the explicit boundary;
 * - slide FRAGMENT_SLIDE_H has fragments `f` -1..LAST_FRAGMENT_F. As in the runtime, a
 *   boundary on that slide keeps the requested fragment as an exact lock (local
 *   Forward stops there), a follow-mode `setState` sets the lock to the synced
 *   fragment, and `setStudentBoundary` snaps a student who is past the requested
 *   position (a later slide, or a later fragment on the boundary slide) back to it.
 *   Other commands leave the lock alone (reveal-iframe-sync 2.2.0);
 * - `syncInstructorPosition` records the instructor position without moving the
 *   student: in follow mode it moves the boundary there, and on the boundary slide
 *   the exact lock follows the instructor's fragment, explicit boundary or not;
 * - like the runtime, it reports its position after a remote position command;
 * - like Reveal.js hash navigation, the current slide survives a reload.
 * It keeps a command log so the test can check what reached the iframe and in
 * which order.
 */
const DECK_URL = 'https://slides.example/boundary-deck/'
const SLIDE_COUNT = 20
const FRAGMENT_SLIDE_H = 9
const LAST_FRAGMENT_F = 2

/** The fixture deck, announcing reveal-iframe-sync 2.2.0. */
function fixtureDeckHtml(holdReady: boolean): string {
  return `<!DOCTYPE html>
<html><head><title>Boundary fixture deck</title></head>
<body tabindex="0"><p id="slide">Slide 0</p>
<script>
  // Like Reveal.js with hash navigation, the current slide survives a reload.
  // The hash is #/h/v/f, f being the top slide's fragment on slide FS.
  const [restoredH, restoredV, restoredF] = window.location.hash.replace('#/', '').split('/').map((part) => Number.parseInt(part, 10))
  const FS = ${FRAGMENT_SLIDE_H}
  const LAST_F = ${LAST_FRAGMENT_F}
  const VERSION = '2.2.0'
  const state = {
    h: Number.isFinite(restoredH) ? restoredH : 0,
    v: Number.isFinite(restoredV) ? restoredV : 0,
    f: Number.isFinite(restoredF) ? restoredF : -1,
    max: null, exactF: null, explicit: false, log: [],
  }
  window.__deck = state
  // On slide FS, state.f is the top slide's fragment; it is kept while the student is
  // down the stack (v = 1) and shown again when they return up.
  const indices = () => ({ h: state.h, v: state.v, f: state.h === FS && state.v === 0 ? state.f : 0 })
  const post = (action, payload) => window.parent.postMessage({
    type: 'reveal-sync', version: VERSION, action, role: 'student',
    source: 'reveal-iframe-sync', ts: Date.now(), payload,
  }, '*')
  const status = () => ({
    indices: indices(),
    studentBoundary: state.explicit && state.max != null ? { h: state.max, v: 0, f: -1 } : null,
  })
  const render = () => {
    document.getElementById('slide').textContent = 'Slide ' + state.h
    document.body.dataset.h = String(state.h)
    document.body.dataset.f = String(state.f)
    document.body.dataset.max = state.max == null ? '' : String(state.max)
    window.history.replaceState(null, '', '#/' + state.h + '/' + state.v + '/' + state.f)
  }
  const verticalMove = (delta) => {
    const nextV = state.v + delta
    if (state.h !== FS || nextV < 0 || nextV > 1) return
    state.v = nextV
    render()
    post('state', status())
  }
  const localMove = (delta) => {
    const nextF = state.f + delta
    if (state.h === FS && state.v === 0 && nextF >= -1 && nextF <= LAST_F) {
      if (delta > 0 && state.max === FS && state.exactF != null && nextF > state.exactF) return
      state.f = nextF
    } else {
      const next = state.h + delta
      if (next < 0 || next >= ${SLIDE_COUNT}) return
      const target = state.max != null && next > state.max ? state.max : next
      if (target === state.h) return
      state.h = target
      state.v = 0
      if (state.h === FS) state.f = delta > 0 ? -1 : LAST_F
    }
    render()
    post('state', status())
  }
  window.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight') localMove(1)
    if (event.key === 'ArrowLeft') localMove(-1)
    if (event.key === 'ArrowDown') verticalMove(1)
    if (event.key === 'ArrowUp') verticalMove(-1)
  })
  window.addEventListener('message', (event) => {
    const message = event.data
    if (message && message.type === 'test-ready') {
      post('ready', status())
      return
    }
    if (message && message.type === 'test-barrier') {
      state.log.push('barrier:' + message.id)
      return
    }
    if (!message || message.type !== 'reveal-sync' || message.action !== 'command') return
    const name = message.payload && message.payload.name
    let remoteMoved = false
    const payload = (message.payload && message.payload.payload) || {}
    if (name === 'setState' || name === 'syncToInstructor') {
      const target = payload.state && Number.isFinite(payload.state.indexh) ? payload.state.indexh : state.h
      if (name === 'syncToInstructor') state.explicit = false
      state.h = target
      state.v = Number.isFinite(payload.state.indexv) ? payload.state.indexv : 0
      if (target === FS) state.f = Number.isFinite(payload.state.indexf) ? payload.state.indexf : -1
      if (!state.explicit) state.max = target
      // Like the runtime, only a top-slide position moves the exact fragment lock.
      if (state.max === FS && target === FS && state.v === 0) state.exactF = state.f
      state.log.push(name + ':' + target)
      // Like the runtime, report the position a remote move landed on.
      remoteMoved = true
    } else if (name === 'setStudentBoundary' || name === 'allowStudentForwardTo') {
      const target = payload.indices || payload
      const targetV = Number.isFinite(target.v) ? target.v : 0
      const targetF = Number.isFinite(target.f) ? target.f : -1
      const past = state.h > target.h
        || (state.h === target.h && target.h === FS && targetV === 0 && state.v === 0 && state.f > targetF)
      state.max = target.h
      state.explicit = true
      state.exactF = target.h === FS && targetV === 0 ? targetF : null
      if (past) {
        state.h = target.h
        state.v = 0
        if (target.h === FS) state.f = targetF
      }
      state.log.push(name + ':' + target.h)
      post('studentBoundaryChanged', { reason: name, studentBoundary: { h: state.max, v: 0, f: -1 } })
    } else if (name === 'syncInstructorPosition') {
      // Records the instructor position without moving the student.
      const target = payload.state && Number.isFinite(payload.state.indexh) ? payload.state.indexh : state.h
      const targetV = Number.isFinite(payload.state.indexv) ? payload.state.indexv : 0
      const targetF = Number.isFinite(payload.state.indexf) ? payload.state.indexf : -1
      if (!state.explicit) {
        state.max = target
        state.exactF = null
      }
      // Like the runtime, the exact lock follows the instructor's fragment on the
      // boundary slide whether the boundary is explicit or not; an explicit maximum
      // itself does not move.
      if (state.max === FS && target === FS && targetV === 0) {
        state.exactF = targetF
        // A student down the stack returns up to the instructor's fragment.
        if (state.h === FS && state.v > 0) state.f = targetF
      }
      state.log.push(name + ':' + target)
    } else if (name === 'clearBoundary') {
      state.explicit = false
      state.max = null
      state.log.push(name)
      post('studentBoundaryChanged', { reason: name, studentBoundary: null })
    } else {
      state.log.push(String(name))
    }
    render()
    if (remoteMoved) post('state', status())
  })
  render()
  // Reveal.js announces ready after the deck initializes, which is after the
  // document load event the host uses to reset its ready tracking.
  // With holdReady the deck stays silent until the test posts test-ready, so the
  // host keeps queueing payloads as it does for a deck that is still loading.
  if (!${holdReady}) window.addEventListener('load', () => setTimeout(() => post('ready', status()), 0))
</script></body></html>`
}

interface CreatedSession {
  id: string
  instructorPasscode: string
}

async function serveFixtureDeck(context: BrowserContext, holdReady: boolean): Promise<void> {
  await context.route(`${DECK_URL}**`, async (route) => {
    await route.fulfill({ status: 200, contentType: 'text/html', body: fixtureDeckHtml(holdReady) })
  })
}

async function createConfiguredSession(page: Page): Promise<CreatedSession> {
  const created = await page.request.post('/api/syncdeck/create')
  expect(created.ok()).toBeTruthy()
  const session = await created.json() as CreatedSession
  const configured = await page.request.post(`/api/syncdeck/${session.id}/configure`, {
    data: { instructorPasscode: session.instructorPasscode, presentationUrl: DECK_URL },
  })
  expect(configured.ok()).toBeTruthy()
  return session
}

/** Embeds an activity on slide `h` so the student host renders its overlay arrows there. */
async function startEmbeddedActivityOnSlide(page: Page, session: CreatedSession, h: number): Promise<void> {
  const started = await page.request.post(`/api/syncdeck/${session.id}/embedded-activity/start`, {
    data: {
      instructorPasscode: session.instructorPasscode,
      activityId: 'raffle',
      instanceKey: `raffle:${h}:0`,
      location: { h, v: 0 },
      activityOptions: {},
    },
  })
  expect(started.ok()).toBeTruthy()
}

/** Opens an authenticated instructor WebSocket in `page` and waits for the server's first reply. */
async function connectInstructorSocket(page: Page, session: CreatedSession): Promise<void> {
  await page.goto('/')
  await page.evaluate(({ sessionId, instructorPasscode }) => new Promise<void>((resolve, reject) => {
    const ws = new WebSocket(`${location.origin.replace('http', 'ws')}/ws/syncdeck?sessionId=${encodeURIComponent(sessionId)}&role=instructor`)
    ;(window as unknown as { __instructorSocket?: WebSocket }).__instructorSocket = ws
    ws.addEventListener('open', () => ws.send(JSON.stringify({ type: 'authenticate', instructorPasscode })))
    ws.addEventListener('message', () => resolve(), { once: true })
    ws.addEventListener('close', () => reject(new Error('instructor socket closed')))
  }), { sessionId: session.id, instructorPasscode: session.instructorPasscode })
}

/** Broadcasts an instructor deck `state` envelope, as the instructor's deck iframe would. */
async function sendInstructorState(page: Page, h: number, studentBoundaryH: number | null, f = 0): Promise<void> {
  await page.evaluate(({ h, studentBoundaryH, f }) => {
    const ws = (window as unknown as { __instructorSocket: WebSocket }).__instructorSocket
    ws.send(JSON.stringify({
      type: 'syncdeck-state-update',
      payload: {
        type: 'reveal-sync',
        version: '2.2.0',
        action: 'state',
        role: 'instructor',
        source: 'reveal-iframe-sync',
        ts: Date.now(),
        payload: {
          indices: { h, v: 0, f },
          studentBoundary: studentBoundaryH == null ? null : { h: studentBoundaryH, v: 0, f: -1 },
        },
      },
    }))
  }, { h, studentBoundaryH, f })
}

/**
 * Broadcasts the boundary-free \`setState\` command SyncDeckManager relays when the
 * instructor moves with its own overlay navigation.
 */
async function sendInstructorSetStateRelay(page: Page, h: number, v = 0, f: number | null = 0): Promise<void> {
  await page.evaluate(({ targetH, targetV, targetF }) => {
    const ws = (window as unknown as { __instructorSocket: WebSocket }).__instructorSocket
    ws.send(JSON.stringify({
      type: 'syncdeck-state-update',
      payload: {
        type: 'reveal-sync',
        version: '2.2.0',
        action: 'command',
        role: 'instructor',
        source: 'activebits-syncdeck-host',
        ts: Date.now(),
        // A null fragment leaves indexf out, which the runtime reads as before the first fragment.
        payload: { name: 'setState', payload: { state: targetF == null ? { indexh: targetH, indexv: targetV } : { indexh: targetH, indexv: targetV, indexf: targetF } } },
      },
    }))
  }, { targetH: h, targetV: v, targetF: f })
}

/**
 * Broadcasts an instructor `syncToInstructor` command. It clears any boundary the
 * student host took over (including one taken during page load, when the deck's
 * ready status can read as a backtrack), so a test starts from follow mode.
 */
async function sendInstructorSyncToInstructor(page: Page, h: number, f: number): Promise<void> {
  await page.evaluate(({ h, f }) => {
    const ws = (window as unknown as { __instructorSocket: WebSocket }).__instructorSocket
    ws.send(JSON.stringify({
      type: 'syncdeck-state-update',
      payload: {
        type: 'reveal-sync',
        version: '2.2.0',
        action: 'command',
        role: 'instructor',
        source: 'activebits-syncdeck-host',
        ts: Date.now(),
        payload: { name: 'syncToInstructor', payload: { state: { indexh: h, indexv: 0, indexf: f } } },
      },
    }))
  }, { h, f })
}

async function openStudent(page: Page, sessionId: string): Promise<Frame> {
  await page.goto(`/${sessionId}`)
  await page.getByRole('textbox', { name: 'Display Name *' }).fill('Ada')
  await page.getByRole('button', { name: 'Join Session' }).click()
  await expect(page.getByTitle('SyncDeck Student Presentation')).toBeVisible()
  await expect.poll(() => page.frames().some((frame) => frame.url().startsWith(DECK_URL))).toBeTruthy()
  return deckFrame(page)
}

function deckFrame(page: Page): Frame {
  const frame = page.frames().find((candidate) => candidate.url().startsWith(DECK_URL))
  if (!frame) {
    throw new Error('fixture deck frame not found')
  }
  return frame
}

async function deckState(frame: Frame): Promise<{ h: number; v: number; f: number; max: number | null; explicit: boolean; log: string[] }> {
  return await frame.evaluate(() => {
    const state = (window as unknown as { __deck: { h: number; v: number; f: number; max: number | null; explicit: boolean; log: string[] } }).__deck
    return { h: state.h, v: state.v, f: state.f, max: state.max, explicit: state.explicit, log: [...state.log] }
  })
}

async function pressInDeck(frame: Frame, key: 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown'): Promise<void> {
  await frame.evaluate((pressedKey) => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: pressedKey }))
  }, key)
}

interface ReportedIndices {
  h: number
  v: number
  f: number
}

/**
 * Collects the indices a student-host console event reports under \`field\`, so a
 * wait can match the event for one specific position instead of any earlier one.
 */
function collectHostReports(page: Page, label: string, field: string): { reports: ReportedIndices[]; stop: () => void } {
  const reports: ReportedIndices[] = []
  const onConsole = (message: ConsoleMessage) => {
    if (!message.text().includes(label)) {
      return
    }
    void message.args()[1]?.jsonValue().then((details: unknown) => {
      const indices = (details as Record<string, unknown> | null)?.[field] as ReportedIndices | null | undefined
      if (indices) {
        reports.push(indices)
      }
    }).catch(() => undefined)
  }
  page.on('console', onConsole)
  return { reports, stop: () => page.off('console', onConsole) }
}

/**
 * Presses a key in the deck and waits until the student host has handled the
 * position update for that key press (matched by the position it reports), so
 * any boundary command it sends in response is already on its way before the
 * test's next step.
 */
async function pressAndAwaitHost(page: Page, frame: Frame, key: 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown'): Promise<void> {
  const { reports, stop } = collectHostReports(page, '[SyncDeck][StudentLocalIndicesUpdate]', 'localIndices')
  try {
    await pressInDeck(frame, key)
    const { h, v, f } = await deckState(frame)
    const expectedF = h === FRAGMENT_SLIDE_H && v === 0 ? f : 0
    await expect.poll(() => reports.some((indices) => indices.h === h && indices.v === v && indices.f === expectedF)).toBe(true)
  } finally {
    stop()
  }
  await flushHostToDeck(page, frame)
}

/**
 * Sends an instructor state update and waits until the student host has handled
 * it (matched by the instructor position it reports), then until everything the
 * host sent the deck in response has arrived.
 */
async function sendInstructorStateAndAwaitHost(
  instructorPage: Page,
  studentPage: Page,
  frame: Frame,
  h: number,
  studentBoundaryH: number | null,
  f = 0,
): Promise<void> {
  const { reports, stop } = collectHostReports(studentPage, '[SyncDeck][StudentInboundInstructorIndices]', 'instructorIndices')
  try {
    await sendInstructorState(instructorPage, h, studentBoundaryH, f)
    await expect.poll(() => reports.some((indices) => indices.h === h && indices.f === f)).toBe(true)
  } finally {
    stop()
  }
  await flushHostToDeck(studentPage, frame)
}

/**
 * Broadcasts a boundary-free instructor \`setState\` relay and waits until the
 * student host has handled it, then until everything the host sent the deck in
 * response has arrived.
 */
async function sendInstructorSetStateRelayAndAwaitHost(
  instructorPage: Page,
  studentPage: Page,
  frame: Frame,
  h: number,
  v = 0,
  f = 0,
): Promise<void> {
  const { reports, stop } = collectHostReports(studentPage, '[SyncDeck][StudentInboundInstructorIndices]', 'instructorIndices')
  try {
    await sendInstructorSetStateRelay(instructorPage, h, v, f)
    await expect.poll(() => reports.some((indices) => indices.h === h && indices.v === v && indices.f === f)).toBe(true)
  } finally {
    stop()
  }
  await flushHostToDeck(studentPage, frame)
}

/** Waits until the student host has handled an instructor update at slide \`h\` that \`send\` triggers. */
async function awaitHostInstructorUpdate(studentPage: Page, h: number, send: () => Promise<void>): Promise<void> {
  const { reports, stop } = collectHostReports(studentPage, '[SyncDeck][StudentInboundInstructorIndices]', 'instructorIndices')
  try {
    await send()
    await expect.poll(() => reports.some((indices) => indices.h === h)).toBe(true)
  } finally {
    stop()
  }
}

let barrierCount = 0

/**
 * Waits until every message the student page has already posted to the deck has
 * arrived: messages from one window to another are delivered in order, so a
 * barrier posted now is logged after them.
 */
async function flushHostToDeck(page: Page, frame: Frame): Promise<void> {
  barrierCount += 1
  const id = barrierCount
  await page.evaluate((barrierId) => {
    const deck = document.querySelector<HTMLIFrameElement>('iframe[title="SyncDeck Student Presentation"]')
    deck?.contentWindow?.postMessage({ type: 'test-barrier', id: barrierId }, '*')
  }, id)
  await expect.poll(async () => (await deckState(frame)).log).toContain(`barrier:${id}`)
}

async function setUp(browser: Browser, activitySlideH: number, options: { holdReady?: boolean } = {}) {
  const baseURL = test.info().project.use.baseURL
  if (typeof baseURL !== 'string') {
    throw new Error('Playwright baseURL must be configured for SyncDeck boundary coverage.')
  }
  const instructorContext = await browser.newContext({ baseURL })
  const instructorPage = await instructorContext.newPage()
  const session = await createConfiguredSession(instructorPage)
  await startEmbeddedActivityOnSlide(instructorPage, session, activitySlideH)
  await connectInstructorSocket(instructorPage, session)

  const studentContext = await browser.newContext({ baseURL })
  await serveFixtureDeck(studentContext, options.holdReady ?? false)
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

async function pressRepeatedly(frame: Frame, key: 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown', times: number): Promise<void> {
  for (let index = 0; index < times; index += 1) {
    await pressInDeck(frame, key)
  }
}

async function expectDeck(frame: Frame, expected: { h?: number; v?: number; f?: number; max?: number | null }): Promise<void> {
  await expect.poll(async () => {
    const state = await deckState(frame)
    return {
      ...(expected.h === undefined ? {} : { h: state.h }),
      ...(expected.v === undefined ? {} : { v: state.v }),
      ...(expected.f === undefined ? {} : { f: state.f }),
      ...(expected.max === undefined ? {} : { max: state.max }),
    }
  }).toEqual(expected)
}

/** Commands logged since `fromIndex`, keeping only boundary and position commands. */
async function commandsSince(frame: Frame, fromIndex: number): Promise<string[]> {
  const { log } = await deckState(frame)
  return log.slice(fromIndex).filter((entry) => /^(setState|setStudentBoundary|allowStudentForwardTo|clearBoundary|syncToInstructor|syncInstructorPosition)/.test(entry))
}

test.describe('SyncDeck student boundary navigation', () => {
  test('overlay Back, instructor advance, keyboard Back/Forward and an iframe reload keep the boundary with the instructor', async ({ browser }) => {
    const { instructorPage, sessionId, studentPage, close } = await setUp(browser, 3)
    try {
      await sendInstructorState(instructorPage, 3, null)
      let frame = await openStudent(studentPage, sessionId)
      await expectDeck(frame, { h: 3, max: 3 })

      // Local overlay Back: setState must precede the paired setStudentBoundary.
      const beforeBack = (await deckState(frame)).log.length
      await studentPage.getByRole('button', { name: 'Previous slide' }).click()
      await expectDeck(frame, { h: 2, max: 3 })
      expect(await commandsSince(frame, beforeBack)).toEqual(['setState:2', 'setStudentBoundary:3'])

      // Instructor advances: the host must refresh its own boundary before relaying the move.
      const beforeAdvance = (await deckState(frame)).log.length
      await sendInstructorState(instructorPage, 4, null)
      await expectDeck(frame, { max: 4 })
      const advanceCommands = await commandsSince(frame, beforeAdvance)
      expect(advanceCommands[0]).toBe('setStudentBoundary:4')

      // Keyboard Back then Forward: the student reaches the instructor (h=4) and no further.
      await pressInDeck(frame, 'ArrowLeft')
      await pressRepeatedly(frame, 'ArrowRight', 4)
      await expectDeck(frame, { h: 4, max: 4 })

      // Reload the presentation iframe while the student is with the instructor. The host
      // resets its own boundary tracking on load and replays the instructor sync after
      // the new ready signal, so later instructor moves keep the student bounded by the
      // instructor rather than by a boundary from before the reload.
      const reloadedFrameAttached = studentPage.waitForEvent('framenavigated', (navigated) => navigated.url().startsWith(DECK_URL))
      await frame.evaluate(() => {
        window.location.reload()
      })
      frame = await reloadedFrameAttached
      await expect.poll(async () => (await deckState(frame).catch(() => ({ log: [] as string[] }))).log).toContain('setState:4')
      await expectDeck(frame, { h: 4, max: 4 })

      await sendInstructorState(instructorPage, 5, null)
      await expectDeck(frame, { h: 5, max: 5 })
      await pressRepeatedly(frame, 'ArrowLeft', 2)
      await expectDeck(frame, { h: 3 })
      await pressRepeatedly(frame, 'ArrowRight', 5)
      await expectDeck(frame, { h: 5, max: 5 })
    } finally {
      await close()
    }
  })

  test('a student down the stack still gets the instructor fragment for when they return up', async ({ browser }) => {
    const { instructorPage, sessionId, studentPage, close } = await setUp(browser, 3)
    try {
      await sendInstructorState(instructorPage, FRAGMENT_SLIDE_H, null, 1)
      const frame = await openStudent(studentPage, sessionId)
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, f: 1, max: FRAGMENT_SLIDE_H })
      await sendInstructorSyncToInstructor(instructorPage, FRAGMENT_SLIDE_H, 1)
      await expect.poll(async () => (await deckState(frame)).log).toContain(`syncToInstructor:${FRAGMENT_SLIDE_H}`)

      // Fragment Back, then down into the stack below the instructor's slide.
      await pressAndAwaitHost(studentPage, frame, 'ArrowLeft')
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, v: 0, f: 0 })
      await pressAndAwaitHost(studentPage, frame, 'ArrowDown')
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, v: 1 })

      // The instructor shows the next top-slide fragment. Its setState is held back
      // (the student is on another child of that stack), but the position still
      // reaches the deck, so the student does not move.
      const beforeAdvance = (await deckState(frame)).log.length
      await sendInstructorStateAndAwaitHost(instructorPage, studentPage, frame, FRAGMENT_SLIDE_H, null, 2)
      expect(await commandsSince(frame, beforeAdvance)).toEqual([`syncInstructorPosition:${FRAGMENT_SLIDE_H}`])
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, v: 1 })

      // Back up the stack: the new fragment is reachable, and no further.
      await pressInDeck(frame, 'ArrowUp')
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, v: 0 })
      await pressRepeatedly(frame, 'ArrowRight', 3)
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, v: 0, f: 2, max: FRAGMENT_SLIDE_H })
    } finally {
      await close()
    }
  })

  test('an instructor moving back to the student slide lowers the forward limit', async ({ browser }) => {
    const { instructorPage, sessionId, studentPage, close } = await setUp(browser, 3)
    try {
      await sendInstructorState(instructorPage, 12, null)
      const frame = await openStudent(studentPage, sessionId)
      await expectDeck(frame, { h: 12, max: 12 })
      await sendInstructorSyncToInstructor(instructorPage, 12, 0)
      await expect.poll(async () => (await deckState(frame)).log).toContain('syncToInstructor:12')

      // Keyboard Back: the deck stays in follow mode.
      const beforeBack = (await deckState(frame)).log.length
      await pressAndAwaitHost(studentPage, frame, 'ArrowLeft')
      await expectDeck(frame, { h: 11, max: 12 })
      expect(await commandsSince(frame, beforeBack)).toEqual([])

      // The instructor moves back to the student's slide: the student is no longer
      // behind, so the host forwards the setState and the deck follows at slide 11.
      const beforeReduction = (await deckState(frame)).log.length
      await sendInstructorStateAndAwaitHost(instructorPage, studentPage, frame, 11, null)
      expect(await commandsSince(frame, beforeReduction)).toEqual(['setState:11'])
      await expectDeck(frame, { h: 11, max: 11 })
      expect((await deckState(frame)).explicit).toBe(false)

      // Forward stays on the instructor's slide.
      await pressInDeck(frame, 'ArrowRight')
      await expectDeck(frame, { h: 11, max: 11 })
    } finally {
      await close()
    }
  })

  test('keyboard fragment Back on the instructor slide keeps its fragments, and the boundary follows the instructor', async ({ browser }) => {
    const { instructorPage, sessionId, studentPage, close } = await setUp(browser, 3)
    try {
      await sendInstructorState(instructorPage, FRAGMENT_SLIDE_H, null, 2)
      const frame = await openStudent(studentPage, sessionId)
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, f: 2, max: FRAGMENT_SLIDE_H })
      await sendInstructorSyncToInstructor(instructorPage, FRAGMENT_SLIDE_H, 2)
      await expect.poll(async () => (await deckState(frame)).log).toContain(`syncToInstructor:${FRAGMENT_SLIDE_H}`)
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, f: 2, max: FRAGMENT_SLIDE_H })

      // Fragment Back then Forward on the instructor's slide: the lock stays at the
      // instructor's fragment, so Forward reaches 2.
      await pressAndAwaitHost(studentPage, frame, 'ArrowLeft')
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, f: 1 })
      await pressInDeck(frame, 'ArrowRight')
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, f: 2 })

      // Back again; the instructor moves on. The backtracked student stays put, the
      // instructor position moves the boundary to the new slide, and Forward reaches it.
      await pressInDeck(frame, 'ArrowLeft')
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, f: 1 })
      await sendInstructorState(instructorPage, FRAGMENT_SLIDE_H + 1, null)
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, f: 1, max: FRAGMENT_SLIDE_H + 1 })
      await pressRepeatedly(frame, 'ArrowRight', 4)
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H + 1, max: FRAGMENT_SLIDE_H + 1 })

      // Caught up and following: the next instructor slide moves the boundary with it,
      // so a local move does not snap the student back.
      await sendInstructorState(instructorPage, FRAGMENT_SLIDE_H + 2, null)
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H + 2, max: FRAGMENT_SLIDE_H + 2 })
      await pressInDeck(frame, 'ArrowRight')
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H + 2, max: FRAGMENT_SLIDE_H + 2 })
    } finally {
      await close()
    }
  })

  test('keyboard Back to an earlier slide still reaches the fragments the instructor has shown', async ({ browser }) => {
    const { instructorPage, sessionId, studentPage, close } = await setUp(browser, 3)
    try {
      await sendInstructorState(instructorPage, FRAGMENT_SLIDE_H, null, 1)
      const frame = await openStudent(studentPage, sessionId)
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, f: 1, max: FRAGMENT_SLIDE_H })
      await sendInstructorSyncToInstructor(instructorPage, FRAGMENT_SLIDE_H, 1)
      await expect.poll(async () => (await deckState(frame)).log).toContain(`syncToInstructor:${FRAGMENT_SLIDE_H}`)
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, f: 1, max: FRAGMENT_SLIDE_H })

      // Back past the slide start to the previous slide, then Forward again: the
      // boundary carries the instructor's fragment, so fragments 0 and 1 show and
      // fragment 2 stays locked.
      await pressRepeatedly(frame, 'ArrowLeft', 3)
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H - 1 })
      await pressRepeatedly(frame, 'ArrowRight', 4)
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, f: 1, max: FRAGMENT_SLIDE_H })

      // Back again, then the instructor shows the next fragment. The backtracked
      // student gets syncInstructorPosition instead of a setState, so the boundary
      // moves to the new fragment without moving them, and Forward reaches it.
      await pressRepeatedly(frame, 'ArrowLeft', 2)
      await pressAndAwaitHost(studentPage, frame, 'ArrowLeft')
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H - 1 })
      const beforeAdvance = (await deckState(frame)).log.length
      await sendInstructorStateAndAwaitHost(instructorPage, studentPage, frame, FRAGMENT_SLIDE_H, null, 2)
      expect(await commandsSince(frame, beforeAdvance)).toEqual([`syncInstructorPosition:${FRAGMENT_SLIDE_H}`])
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H - 1 })
      await pressRepeatedly(frame, 'ArrowRight', 5)
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, f: 2 })
    } finally {
      await close()
    }
  })

  test('keyboard Back sends no boundary, and the instructor position reaches the student without moving them', async ({ browser }) => {
    const { instructorPage, sessionId, studentPage, close } = await setUp(browser, 3)
    try {
      await sendInstructorState(instructorPage, 6, null)
      const frame = await openStudent(studentPage, sessionId)
      await expectDeck(frame, { h: 6, max: 6 })
      await sendInstructorSyncToInstructor(instructorPage, 6, 0)
      await expect.poll(async () => (await deckState(frame)).log).toContain('syncToInstructor:6')

      // Keyboard Back: the deck stays in follow mode, so the host sends no boundary.
      const beforeBack = (await deckState(frame)).log.length
      await pressInDeck(frame, 'ArrowLeft')
      await pressAndAwaitHost(studentPage, frame, 'ArrowLeft')
      await expectDeck(frame, { h: 4, max: 6 })
      expect(await commandsSince(frame, beforeBack)).toEqual([])

      // The instructor advances: the backtracked student gets the position, not a move.
      const beforeAdvance = (await deckState(frame)).log.length
      await sendInstructorStateAndAwaitHost(instructorPage, studentPage, frame, 7, null)
      expect(await commandsSince(frame, beforeAdvance)).toEqual(['syncInstructorPosition:7'])
      await expectDeck(frame, { h: 4, max: 7 })
      expect((await deckState(frame)).explicit).toBe(false)

      await pressRepeatedly(frame, 'ArrowRight', 5)
      await expectDeck(frame, { h: 7, max: 7 })
    } finally {
      await close()
    }
  })

  test('after a fragment Back, the next instructor fragment is reachable without leaving the slide', async ({ browser }) => {
    const { instructorPage, sessionId, studentPage, close } = await setUp(browser, 3)
    try {
      await sendInstructorState(instructorPage, FRAGMENT_SLIDE_H, null, 0)
      const frame = await openStudent(studentPage, sessionId)
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, f: 0, max: FRAGMENT_SLIDE_H })
      await sendInstructorSyncToInstructor(instructorPage, FRAGMENT_SLIDE_H, 0)
      await expect.poll(async () => (await deckState(frame)).log).toContain(`syncToInstructor:${FRAGMENT_SLIDE_H}`)

      await pressAndAwaitHost(studentPage, frame, 'ArrowLeft')
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, f: -1 })

      // The instructor shows the next fragment while the student is on the slide.
      const beforeAdvance = (await deckState(frame)).log.length
      await sendInstructorStateAndAwaitHost(instructorPage, studentPage, frame, FRAGMENT_SLIDE_H, null, 1)
      expect(await commandsSince(frame, beforeAdvance)).toEqual([`syncInstructorPosition:${FRAGMENT_SLIDE_H}`])
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, f: -1 })

      // Forward reaches the instructor's fragment. The fragment lock, not the end of
      // the slide, stops the next Forward: fragment ${LAST_FRAGMENT_F} exists but stays hidden.
      await pressRepeatedly(frame, 'ArrowRight', 2)
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, f: 1 })
      await pressInDeck(frame, 'ArrowRight')
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, f: 1, max: FRAGMENT_SLIDE_H })
    } finally {
      await close()
    }
  })

  test('an instructor release that expires on a relayed setState does not cap a student who stepped back', async ({ browser }) => {
    const { instructorPage, sessionId, studentPage, close } = await setUp(browser, 3)
    try {
      await sendInstructorState(instructorPage, 12, null)
      const frame = await openStudent(studentPage, sessionId)
      await expectDeck(frame, { h: 12, max: 12 })
      await sendInstructorSyncToInstructor(instructorPage, 12, 0)
      await expect.poll(async () => (await deckState(frame)).log).toContain('syncToInstructor:12')

      // The instructor releases slides through 14; the deck holds that explicitly.
      await sendInstructorStateAndAwaitHost(instructorPage, studentPage, frame, 12, 14)
      await expectDeck(frame, { h: 12, max: 14 })
      expect((await deckState(frame)).explicit).toBe(true)

      // Keyboard Back: the host sends no boundary.
      const beforeBack = (await deckState(frame)).log.length
      await pressAndAwaitHost(studentPage, frame, 'ArrowLeft')
      await expectDeck(frame, { h: 11, max: 14 })
      expect(await commandsSince(frame, beforeBack)).toEqual([])

      // The instructor moves past the release with a boundary-free relay. The host
      // clears the expired release, so the instructor position sets the boundary.
      const beforeAdvance = (await deckState(frame)).log.length
      await sendInstructorSetStateRelayAndAwaitHost(instructorPage, studentPage, frame, 15)
      expect(await commandsSince(frame, beforeAdvance)).toEqual(['clearBoundary', 'syncInstructorPosition:15'])
      await expectDeck(frame, { h: 11, max: 15 })
      expect((await deckState(frame)).explicit).toBe(false)

      await pressRepeatedly(frame, 'ArrowRight', 4)
      await expectDeck(frame, { h: 15, max: 15 })
    } finally {
      await close()
    }
  })

  test('a release given after keyboard Back, then passed on a relay, keeps a forward limit at the instructor', async ({ browser }) => {
    const { instructorPage, sessionId, studentPage, close } = await setUp(browser, 3)
    try {
      await sendInstructorState(instructorPage, 12, null)
      const frame = await openStudent(studentPage, sessionId)
      await expectDeck(frame, { h: 12, max: 12 })
      await sendInstructorSyncToInstructor(instructorPage, 12, 0)
      await expect.poll(async () => (await deckState(frame)).log).toContain('syncToInstructor:12')

      await pressAndAwaitHost(studentPage, frame, 'ArrowLeft')
      await expectDeck(frame, { h: 11 })

      // The instructor releases through 14; that boundary command takes the deck over.
      await sendInstructorStateAndAwaitHost(instructorPage, studentPage, frame, 12, 14)
      await expectDeck(frame, { h: 11, max: 14 })

      // A boundary-free relay passes the release while the student is still back: the
      // host clears it, and the instructor position sets the follow-mode boundary.
      const beforeAdvance = (await deckState(frame)).log.length
      await sendInstructorSetStateRelayAndAwaitHost(instructorPage, studentPage, frame, 15)
      expect(await commandsSince(frame, beforeAdvance)).toEqual(['clearBoundary', 'syncInstructorPosition:15'])
      await expectDeck(frame, { h: 11, max: 15 })
      expect((await deckState(frame)).explicit).toBe(false)

      await pressRepeatedly(frame, 'ArrowRight', 5)
      await expectDeck(frame, { h: 15, max: 15 })
    } finally {
      await close()
    }
  })

  test('an instructor release that expires while the deck loads does not cap the student', async ({ browser }) => {
    const { instructorPage, sessionId, studentPage, close } = await setUp(browser, 3, { holdReady: true })
    try {
      const frame = await openStudent(studentPage, sessionId)

      // Before the deck reports its version: a release through 14, then a
      // boundary-free relay past it. The host queues the payloads for the deck.
      await awaitHostInstructorUpdate(studentPage, 12, () => sendInstructorState(instructorPage, 12, 14))
      await awaitHostInstructorUpdate(studentPage, 15, () => sendInstructorSetStateRelay(instructorPage, 15))
      expect(await commandsSince(frame, 0)).toEqual([])

      await studentPage.evaluate(() => {
        const deck = document.querySelector<HTMLIFrameElement>('iframe[title="SyncDeck Student Presentation"]')
        deck?.contentWindow?.postMessage({ type: 'test-ready' }, '*')
      })
      // The queue keeps only the latest boundary command, so the host's clearBoundary
      // replaced the queued release, and the deck follows the instructor.
      await expectDeck(frame, { h: 15, max: 15 })
      expect(await commandsSince(frame, 0)).not.toContain('setStudentBoundary:14')
      expect((await deckState(frame)).explicit).toBe(false)

      // Back, then Forward reaches the instructor again.
      await pressAndAwaitHost(studentPage, frame, 'ArrowLeft')
      await expectDeck(frame, { h: 14 })
      await pressInDeck(frame, 'ArrowRight')
      await expectDeck(frame, { h: 15, max: 15 })
    } finally {
      await close()
    }
  })

  test('an instructor release survives an iframe reload after a relayed boundary-free setState', async ({ browser }) => {
    const { instructorPage, sessionId, studentPage, close } = await setUp(browser, 3)
    try {
      await sendInstructorState(instructorPage, 3, null)
      let frame = await openStudent(studentPage, sessionId)
      await expectDeck(frame, { h: 3, max: 3 })
      await sendInstructorSyncToInstructor(instructorPage, 3, 0)
      await expect.poll(async () => (await deckState(frame)).log).toContain('syncToInstructor:3')

      // The instructor releases through 6.
      await sendInstructorStateAndAwaitHost(instructorPage, studentPage, frame, 3, 6)
      await expectDeck(frame, { h: 3, max: 6 })

      // A boundary-free relay becomes the latest instructor payload; the release still applies.
      await sendInstructorSetStateRelayAndAwaitHost(instructorPage, studentPage, frame, 4)
      await expectDeck(frame, { h: 4, max: 6 })

      // The reloaded deck has no boundary of its own. The replay after its ready signal
      // must restore the release, not just the boundary-free relay.
      const reloadedFrameAttached = studentPage.waitForEvent('framenavigated', (navigated) => navigated.url().startsWith(DECK_URL))
      await frame.evaluate(() => {
        window.location.reload()
      })
      frame = await reloadedFrameAttached
      await expect.poll(async () => (await deckState(frame).catch(() => ({ log: [] as string[] }))).log).toContain('setState:4')
      await expectDeck(frame, { h: 4, max: 6 })

      await pressRepeatedly(frame, 'ArrowRight', 3)
      await expectDeck(frame, { h: 6, max: 6 })
    } finally {
      await close()
    }
  })

  test('a release through the instructor slide, queued while the deck loads, keeps the instructor fragment', async ({ browser }) => {
    const { instructorPage, sessionId, studentPage, close } = await setUp(browser, 3, { holdReady: true })
    try {
      const frame = await openStudent(studentPage, sessionId)

      // Before the deck is ready: the instructor is on the second fragment of slide 9
      // and releases through slide 9. The host queues the payloads for the deck.
      await awaitHostInstructorUpdate(studentPage, FRAGMENT_SLIDE_H, () => sendInstructorState(instructorPage, FRAGMENT_SLIDE_H, FRAGMENT_SLIDE_H, 2))
      expect(await commandsSince(frame, 0)).toEqual([])

      await studentPage.evaluate(() => {
        const deck = document.querySelector<HTMLIFrameElement>('iframe[title="SyncDeck Student Presentation"]')
        deck?.contentWindow?.postMessage({ type: 'test-ready' }, '*')
      })
      // The replay restores the release at the instructor's fragment, so it does not
      // snap the student back before the first fragment, however the replayed
      // position is forwarded.
      await expect.poll(async () => (await deckState(frame)).log.filter((entry) => entry === `setStudentBoundary:${FRAGMENT_SLIDE_H}`).length).toBe(2)
      await flushHostToDeck(studentPage, frame)
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, v: 0, f: 2, max: FRAGMENT_SLIDE_H })

      // The instructor's fragment is the limit on that slide.
      await pressInDeck(frame, 'ArrowRight')
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, v: 0, f: 2, max: FRAGMENT_SLIDE_H })
    } finally {
      await close()
    }
  })

  test('a released slide reloaded on its top slide, with the instructor down its stack, keeps the fragment lock', async ({ browser }) => {
    const { instructorPage, sessionId, studentPage, close } = await setUp(browser, 3)
    try {
      await sendInstructorState(instructorPage, FRAGMENT_SLIDE_H, null, 1)
      let frame = await openStudent(studentPage, sessionId)
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, f: 1 })
      await sendInstructorSyncToInstructor(instructorPage, FRAGMENT_SLIDE_H, 1)
      await expect.poll(async () => (await deckState(frame)).log).toContain(`syncToInstructor:${FRAGMENT_SLIDE_H}`)

      // The instructor releases slide 9 at its first fragment; the student steps back one.
      await sendInstructorStateAndAwaitHost(instructorPage, studentPage, frame, FRAGMENT_SLIDE_H, FRAGMENT_SLIDE_H, 1)
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, v: 0, f: 1, max: FRAGMENT_SLIDE_H })
      await pressAndAwaitHost(studentPage, frame, 'ArrowLeft')
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, v: 0, f: 0 })

      // The instructor moves down the stack with a boundary-free relay. The release
      // stays, and so does the lock at fragment 1.
      await sendInstructorSetStateRelayAndAwaitHost(instructorPage, studentPage, frame, FRAGMENT_SLIDE_H, 1, 0)
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, v: 0, f: 0 })
      await pressRepeatedly(frame, 'ArrowRight', 2)
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, v: 0, f: 1 })
      await pressAndAwaitHost(studentPage, frame, 'ArrowLeft')
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, v: 0, f: 0 })

      const reloadedFrameAttached = studentPage.waitForEvent('framenavigated', (navigated) => navigated.url().startsWith(DECK_URL))
      await frame.evaluate(() => {
        window.location.reload()
      })
      frame = await reloadedFrameAttached
      await expect.poll(async () => (await deckState(frame).catch(() => ({ log: [] as string[] }))).log).toContain(`setStudentBoundary:${FRAGMENT_SLIDE_H}`)
      await flushHostToDeck(studentPage, frame)

      // The restored release does not snap the student back before the first fragment,
      // and fragment 2 stays hidden as it was before the reload.
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, v: 0, f: 0, max: FRAGMENT_SLIDE_H })
      await pressRepeatedly(frame, 'ArrowRight', 2)
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, v: 0, f: 1, max: FRAGMENT_SLIDE_H })
    } finally {
      await close()
    }
  })

  test('a fragment shown while the deck reloads stays reachable after the instructor moves down the stack', async ({ browser }) => {
    const { instructorPage, sessionId, studentPage, close } = await setUp(browser, 3, { holdReady: true })
    const signalReady = () => studentPage.evaluate(() => {
      const deck = document.querySelector<HTMLIFrameElement>('iframe[title="SyncDeck Student Presentation"]')
      deck?.contentWindow?.postMessage({ type: 'test-ready' }, '*')
    })
    try {
      await sendInstructorState(instructorPage, FRAGMENT_SLIDE_H, null, 1)
      let frame = await openStudent(studentPage, sessionId)
      await signalReady()
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, f: 1 })
      await sendInstructorSyncToInstructor(instructorPage, FRAGMENT_SLIDE_H, 1)
      await expect.poll(async () => (await deckState(frame)).log).toContain(`syncToInstructor:${FRAGMENT_SLIDE_H}`)

      // The instructor releases slide 9 at fragment 1; the student steps back to slide 8.
      await sendInstructorStateAndAwaitHost(instructorPage, studentPage, frame, FRAGMENT_SLIDE_H, FRAGMENT_SLIDE_H, 1)
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, f: 1, max: FRAGMENT_SLIDE_H })
      for (let step = 0; step < 3; step += 1) {
        await pressAndAwaitHost(studentPage, frame, 'ArrowLeft')
      }
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H - 1 })

      // The deck reloads and stays silent. Meanwhile the instructor shows fragment 2,
      // then moves down the stack; the pre-ready queue keeps only the latter.
      const reloadedFrameAttached = studentPage.waitForEvent('framenavigated', (navigated) => navigated.url().startsWith(DECK_URL))
      await frame.evaluate(() => {
        window.location.reload()
      })
      frame = await reloadedFrameAttached
      await awaitHostInstructorUpdate(studentPage, FRAGMENT_SLIDE_H, () => sendInstructorSetStateRelay(instructorPage, FRAGMENT_SLIDE_H, 0, 2))
      await awaitHostInstructorUpdate(studentPage, FRAGMENT_SLIDE_H, () => sendInstructorSetStateRelay(instructorPage, FRAGMENT_SLIDE_H, 1, 0))
      await signalReady()
      await expect.poll(async () => (await deckState(frame).catch(() => ({ log: [] as string[] }))).log).toContain(`setStudentBoundary:${FRAGMENT_SLIDE_H}`)
      await flushHostToDeck(studentPage, frame)
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H - 1, max: FRAGMENT_SLIDE_H })

      // Fragment 2, shown during the reload, is reachable; nothing past it.
      await pressRepeatedly(frame, 'ArrowRight', 5)
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, v: 0, f: 2, max: FRAGMENT_SLIDE_H })
    } finally {
      await close()
    }
  })

  test('a relayed setState without a fragment keeps the first fragment hidden from a student who stepped back', async ({ browser }) => {
    const { instructorPage, sessionId, studentPage, close } = await setUp(browser, 3)
    try {
      await sendInstructorState(instructorPage, FRAGMENT_SLIDE_H - 1, null)
      const frame = await openStudent(studentPage, sessionId)
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H - 1, max: FRAGMENT_SLIDE_H - 1 })
      await sendInstructorSyncToInstructor(instructorPage, FRAGMENT_SLIDE_H - 1, 0)
      await expect.poll(async () => (await deckState(frame)).log).toContain(`syncToInstructor:${FRAGMENT_SLIDE_H - 1}`)
      await pressAndAwaitHost(studentPage, frame, 'ArrowLeft')
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H - 2 })

      // The instructor moves to slide 9 with a relay that names no fragment: the start
      // of the slide, before its first fragment.
      const beforeAdvance = (await deckState(frame)).log.length
      await awaitHostInstructorUpdate(studentPage, FRAGMENT_SLIDE_H, () => sendInstructorSetStateRelay(instructorPage, FRAGMENT_SLIDE_H, 0, null))
      await flushHostToDeck(studentPage, frame)
      expect(await commandsSince(frame, beforeAdvance)).toEqual([`syncInstructorPosition:${FRAGMENT_SLIDE_H}`])

      await pressRepeatedly(frame, 'ArrowRight', 4)
      await expectDeck(frame, { h: FRAGMENT_SLIDE_H, v: 0, f: -1, max: FRAGMENT_SLIDE_H })
    } finally {
      await close()
    }
  })

  test('an instructor release ahead of the instructor survives overlay Back and a relayed boundary-free setState', async ({ browser }) => {
    const { instructorPage, sessionId, studentPage, close } = await setUp(browser, 3)
    try {
      await sendInstructorState(instructorPage, 3, 6)
      const frame = await openStudent(studentPage, sessionId)
      await expectDeck(frame, { h: 3, max: 6 })

      const beforeBack = (await deckState(frame)).log.length
      await studentPage.getByRole('button', { name: 'Previous slide' }).click()
      await expectDeck(frame, { h: 2, max: 6 })
      expect(await commandsSince(frame, beforeBack)).toEqual(['setState:2', 'setStudentBoundary:6'])

      const beforeAdvance = (await deckState(frame)).log.length
      await sendInstructorSetStateRelay(instructorPage, 4)
      // The instructor deck's next state broadcast follows on the same socket, so once it
      // reaches the deck the relayed move has been handled; it must not have shrunk the
      // boundary to the instructor's slide.
      // `max` is already 6 before either update arrives, so wait for the broadcast's own
      // newly logged boundary command rather than for the deck's state.
      await sendInstructorState(instructorPage, 4, 6)
      await expect.poll(async () => commandsSince(frame, beforeAdvance)).toContain('setStudentBoundary:6')
      expect(await commandsSince(frame, beforeAdvance)).not.toContain('setStudentBoundary:4')

      await pressRepeatedly(frame, 'ArrowRight', 6)
      await expectDeck(frame, { h: 6, max: 6 })
    } finally {
      await close()
    }
  })
})
