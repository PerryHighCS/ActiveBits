import { expect, test, type Browser, type BrowserContext, type Frame, type Page } from '@playwright/test'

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
 * - like Reveal.js hash navigation, the current slide survives a reload.
 * It keeps a command log so the test can check what reached the iframe and in
 * which order.
 */
const DECK_URL = 'https://slides.example/boundary-deck/'
const SLIDE_COUNT = 20

const FIXTURE_DECK_HTML = `<!DOCTYPE html>
<html><head><title>Boundary fixture deck</title></head>
<body tabindex="0"><p id="slide">Slide 0</p>
<script>
  // Like Reveal.js with hash navigation, the current slide survives a reload.
  const restoredH = Number.parseInt(window.location.hash.replace('#/', ''), 10)
  const state = { h: Number.isFinite(restoredH) ? restoredH : 0, max: null, explicit: false, log: [] }
  window.__deck = state
  const indices = () => ({ h: state.h, v: 0, f: 0 })
  const post = (action, payload) => window.parent.postMessage({
    type: 'reveal-sync', version: '2.1.0', action, role: 'student',
    source: 'reveal-iframe-sync', ts: Date.now(), payload,
  }, '*')
  const status = () => ({
    indices: indices(),
    studentBoundary: state.explicit && state.max != null ? { h: state.max, v: 0, f: -1 } : null,
  })
  const render = () => {
    document.getElementById('slide').textContent = 'Slide ' + state.h
    document.body.dataset.h = String(state.h)
    document.body.dataset.max = state.max == null ? '' : String(state.max)
    window.history.replaceState(null, '', '#/' + state.h)
  }
  const localMove = (delta) => {
    const next = state.h + delta
    if (next < 0 || next >= ${SLIDE_COUNT}) return
    state.h = state.max != null && next > state.max ? state.max : next
    render()
    post('state', status())
  }
  window.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight') localMove(1)
    if (event.key === 'ArrowLeft') localMove(-1)
  })
  window.addEventListener('message', (event) => {
    const message = event.data
    if (!message || message.type !== 'reveal-sync' || message.action !== 'command') return
    const name = message.payload && message.payload.name
    const payload = (message.payload && message.payload.payload) || {}
    if (name === 'setState' || name === 'syncToInstructor') {
      const target = payload.state && Number.isFinite(payload.state.indexh) ? payload.state.indexh : state.h
      if (name === 'syncToInstructor') state.explicit = false
      state.h = target
      if (!state.explicit) state.max = target
      state.log.push(name + ':' + target)
    } else if (name === 'setStudentBoundary' || name === 'allowStudentForwardTo') {
      const target = payload.indices || payload
      state.max = target.h
      state.explicit = true
      if (state.h > state.max) state.h = state.max
      state.log.push(name + ':' + target.h)
      post('studentBoundaryChanged', { reason: name, studentBoundary: { h: state.max, v: 0, f: -1 } })
    } else if (name === 'clearBoundary') {
      state.explicit = false
      state.max = null
      state.log.push(name)
      post('studentBoundaryChanged', { reason: name, studentBoundary: null })
    } else {
      state.log.push(String(name))
    }
    render()
  })
  render()
  // Reveal.js announces ready after the deck initializes, which is after the
  // document load event the host uses to reset its ready tracking.
  window.addEventListener('load', () => setTimeout(() => post('ready', status()), 0))
</script></body></html>`

interface CreatedSession {
  id: string
  instructorPasscode: string
}

async function serveFixtureDeck(context: BrowserContext): Promise<void> {
  await context.route(`${DECK_URL}**`, async (route) => {
    await route.fulfill({ status: 200, contentType: 'text/html', body: FIXTURE_DECK_HTML })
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
async function sendInstructorState(page: Page, h: number, studentBoundaryH: number | null): Promise<void> {
  await page.evaluate(({ h, studentBoundaryH }) => {
    const ws = (window as unknown as { __instructorSocket: WebSocket }).__instructorSocket
    ws.send(JSON.stringify({
      type: 'syncdeck-state-update',
      payload: {
        type: 'reveal-sync',
        version: '2.1.0',
        action: 'state',
        role: 'instructor',
        source: 'reveal-iframe-sync',
        ts: Date.now(),
        payload: {
          indices: { h, v: 0, f: 0 },
          studentBoundary: studentBoundaryH == null ? null : { h: studentBoundaryH, v: 0, f: -1 },
        },
      },
    }))
  }, { h, studentBoundaryH })
}

/**
 * Broadcasts the boundary-free \`setState\` command SyncDeckManager relays when the
 * instructor moves with its own overlay navigation.
 */
async function sendInstructorSetStateRelay(page: Page, h: number): Promise<void> {
  await page.evaluate((targetH) => {
    const ws = (window as unknown as { __instructorSocket: WebSocket }).__instructorSocket
    ws.send(JSON.stringify({
      type: 'syncdeck-state-update',
      payload: {
        type: 'reveal-sync',
        version: '2.1.0',
        action: 'command',
        role: 'instructor',
        source: 'activebits-syncdeck-host',
        ts: Date.now(),
        payload: { name: 'setState', payload: { state: { indexh: targetH, indexv: 0, indexf: 0 } } },
      },
    }))
  }, h)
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

async function deckState(frame: Frame): Promise<{ h: number; max: number | null; explicit: boolean; log: string[] }> {
  return await frame.evaluate(() => {
    const state = (window as unknown as { __deck: { h: number; max: number | null; explicit: boolean; log: string[] } }).__deck
    return { h: state.h, max: state.max, explicit: state.explicit, log: [...state.log] }
  })
}

async function pressInDeck(frame: Frame, key: 'ArrowLeft' | 'ArrowRight'): Promise<void> {
  await frame.evaluate((pressedKey) => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: pressedKey }))
  }, key)
}

async function setUp(browser: Browser, activitySlideH: number) {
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
  await serveFixtureDeck(studentContext)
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

async function pressRepeatedly(frame: Frame, key: 'ArrowLeft' | 'ArrowRight', times: number): Promise<void> {
  for (let index = 0; index < times; index += 1) {
    await pressInDeck(frame, key)
  }
}

async function expectDeck(frame: Frame, expected: { h?: number; max?: number | null }): Promise<void> {
  await expect.poll(async () => {
    const state = await deckState(frame)
    return {
      ...(expected.h === undefined ? {} : { h: state.h }),
      ...(expected.max === undefined ? {} : { max: state.max }),
    }
  }).toEqual(expected)
}

/** Commands logged since `fromIndex`, keeping only boundary and position commands. */
async function commandsSince(frame: Frame, fromIndex: number): Promise<string[]> {
  const { log } = await deckState(frame)
  return log.slice(fromIndex).filter((entry) => /^(setState|setStudentBoundary|allowStudentForwardTo|clearBoundary|syncToInstructor)/.test(entry))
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

  test('keyboard Back alone, then an instructor advance, still lets the student reach the instructor', async ({ browser }) => {
    const { instructorPage, sessionId, studentPage, close } = await setUp(browser, 3)
    try {
      await sendInstructorState(instructorPage, 6, null)
      const frame = await openStudent(studentPage, sessionId)
      await expectDeck(frame, { h: 6, max: 6 })

      // Keyboard Back with no overlay navigation first: the host stops forwarding the
      // instructor's moves, so it must hold its own boundary at the instructor's slide.
      // (The host can already take it over during load, when the deck's ready status
      // reports the slide it started on, so check the deck's state, not one command.)
      await pressRepeatedly(frame, 'ArrowLeft', 2)
      await expectDeck(frame, { h: 4, max: 6 })
      await expect.poll(async () => (await deckState(frame)).explicit).toBe(true)

      // The instructor advances: the backtracked student is not moved, but the host
      // advances its boundary before the relayed move is dropped.
      const beforeAdvance = (await deckState(frame)).log.length
      await sendInstructorState(instructorPage, 7, null)
      await expectDeck(frame, { h: 4, max: 7 })
      expect(await commandsSince(frame, beforeAdvance)).toEqual(['setStudentBoundary:7'])

      await pressRepeatedly(frame, 'ArrowRight', 5)
      await expectDeck(frame, { h: 7, max: 7 })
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
