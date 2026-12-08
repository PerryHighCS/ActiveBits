import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test, type Browser, type Page, type Route } from '@playwright/test'
import {
  connectInstructorSocket,
  createConfiguredSession,
  openStudent,
  sendInstructorState,
} from './support/boundaryHarness'

/**
 * A student can learn of an embedded child from a session snapshot before the
 * socket delivers the child's entry token: the server saves the child on the
 * parent before it stores and sends the students' tokens. A child iframe
 * mounted without a token shows its join preflight (the waiting room) and
 * never re-checks, so the host must hold the iframe until it has a token.
 */

const DECK_URL = 'https://slides.example/embedded-entry-deck/'
const RUNTIME_DIR = join(dirname(fileURLToPath(import.meta.url)), 'vendor', 'syncdeck-reveal-2.2.0')
const RUNTIME_JS = readFileSync(join(RUNTIME_DIR, 'syncdeck-reveal.js'), 'utf8')
const RUNTIME_CSS = readFileSync(join(RUNTIME_DIR, 'syncdeck-reveal.css'), 'utf8')

const DECK_HTML = `<!DOCTYPE html>
<html><head><title>Embedded entry deck</title>
<link rel="stylesheet" href="syncdeck-reveal.css" />
<script src="syncdeck-reveal.js"></script>
</head><body>
<div class="reveal"><div class="slides">
<section><h2>Question slide</h2></section>
<section><h2>Next slide</h2></section>
</div></div>
<script>
  window.addEventListener('DOMContentLoaded', () => initSyncDeckReveal({ deckId: 'embedded-entry-deck', revealOverrides: { transition: 'none' } }))
</script></body></html>`

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve: (value: T) => void = () => undefined
  const promise = new Promise<T>((settle) => {
    resolve = settle
  })
  return { promise, resolve }
}

/**
 * Starts a Resonance child on slide 0 and opens a student page that learns of
 * it only from the session snapshot: the socket's start message, which carries
 * the entry token, is withheld. `routeEntry` handles the entry recovery request.
 */
async function setUpSnapshotOnlyChild(
  browser: Browser,
  routeEntry: (route: Route) => Promise<void>,
): Promise<{ instructorPage: Page; studentPage: Page; sessionId: string; close: () => Promise<void> }> {
  const baseURL = test.info().project.use.baseURL
  if (typeof baseURL !== 'string') {
    throw new Error('Playwright baseURL must be configured for SyncDeck embedded entry coverage.')
  }

  const instructorContext = await browser.newContext({ baseURL })
  const instructorPage = await instructorContext.newPage()
  const session = await createConfiguredSession(instructorPage, DECK_URL)
  const started = await instructorPage.request.post(`/api/syncdeck/${session.id}/embedded-activity/start`, {
    data: {
      instructorPasscode: session.instructorPasscode,
      activityId: 'resonance',
      instanceKey: 'resonance:0:0',
      location: { h: 0, v: 0 },
      activityOptions: {},
    },
  })
  expect(started.ok()).toBeTruthy()
  await connectInstructorSocket(instructorPage, session)

  const studentContext = await browser.newContext({ baseURL })
  await studentContext.route(`${DECK_URL}**`, async (route) => {
    const { pathname } = new URL(route.request().url())
    if (pathname.endsWith('/syncdeck-reveal.js')) {
      await route.fulfill({ status: 200, contentType: 'text/javascript', body: RUNTIME_JS })
    } else if (pathname.endsWith('/syncdeck-reveal.css')) {
      await route.fulfill({ status: 200, contentType: 'text/css', body: RUNTIME_CSS })
    } else if (pathname.endsWith('/')) {
      await route.fulfill({ status: 200, contentType: 'text/html', body: DECK_HTML })
    } else {
      await route.fulfill({ status: 404, body: '' })
    }
  })
  const studentPage = await studentContext.newPage()
  await studentPage.routeWebSocket(/\/ws\/syncdeck/, (socket) => {
    const server = socket.connectToServer()
    server.onMessage((message) => {
      if (typeof message === 'string' && message.includes('"embedded-activity-start"')) {
        return
      }
      socket.send(message)
    })
  })
  await studentPage.route(`**/api/syncdeck/${session.id}/embedded-activity/entry`, routeEntry)

  return {
    instructorPage,
    studentPage,
    sessionId: session.id,
    close: async () => {
      await studentContext.close()
      await instructorContext.close()
    },
  }
}

async function expectResonanceStudentWithoutWaitingRoom(studentPage: Page): Promise<void> {
  const child = studentPage.frameLocator('iframe[title="Embedded resonance activity"]')
  await expect(child.getByText('Waiting for a question')).toBeVisible()
  await expect(child.getByRole('button', { name: 'Join Session' })).toHaveCount(0)
}

test.describe('SyncDeck embedded student entry', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'WebKit request contexts do not retain the Resonance capability cookie in this harness.')

  test('a child known only from a snapshot waits for its entry handoff instead of showing the waiting room', async ({ browser }) => {
    // Hold the entry recovery request until the test has seen the host wait.
    const entryRequestGate = deferred<void>()
    const entryRequestHeld = deferred<void>()
    const { instructorPage, studentPage, sessionId, close } = await setUpSnapshotOnlyChild(browser, async (route) => {
      entryRequestHeld.resolve()
      await entryRequestGate.promise
      await route.continue()
    })

    try {
      await openStudent(studentPage, sessionId, DECK_URL)
      await sendInstructorState(instructorPage, 0, null)

      await entryRequestHeld.promise
      await expect(studentPage.getByRole('status').filter({ hasText: 'Joining activity…' })).toBeVisible()
      await expect(studentPage.getByTitle('Embedded resonance activity')).toHaveCount(0)

      entryRequestGate.resolve()
      await expectResonanceStudentWithoutWaitingRoom(studentPage)
    } finally {
      entryRequestGate.resolve()
      await close()
    }
  })

  test('a stalled entry request times out and the next attempt mounts the child', async ({ browser }) => {
    // The first entry request never answers; later ones reach the server.
    const releaseStalledRequest = deferred<void>()
    let entryRequests = 0
    const { instructorPage, studentPage, sessionId, close } = await setUpSnapshotOnlyChild(browser, async (route) => {
      entryRequests += 1
      if (entryRequests === 1) {
        await releaseStalledRequest.promise
        await route.abort().catch(() => undefined)
        return
      }
      await route.continue()
    })
    test.setTimeout(30_000)

    try {
      await openStudent(studentPage, sessionId, DECK_URL)
      await sendInstructorState(instructorPage, 0, null)

      await expect(studentPage.getByRole('status').filter({ hasText: 'Joining activity…' })).toBeVisible()
      await expect.poll(() => entryRequests, { timeout: 15_000 }).toBe(2)
      await expectResonanceStudentWithoutWaitingRoom(studentPage)
    } finally {
      releaseStalledRequest.resolve()
      await close()
    }
  })

  test('returning to the slide starts a fresh entry instead of keeping an earlier failure or handoff', async ({ browser }) => {
    // The first recovery series fails; the next request is held so the test
    // can see the joining state; later requests reach the server.
    const heldRequestGate = deferred<void>()
    let entryRequests = 0
    const { instructorPage, studentPage, sessionId, close } = await setUpSnapshotOnlyChild(browser, async (route) => {
      entryRequests += 1
      if (entryRequests <= 3) {
        await route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"[TEST] unavailable"}' })
        return
      }
      if (entryRequests === 4) {
        await heldRequestGate.promise
      }
      await route.continue()
    })
    const joining = studentPage.getByRole('status').filter({ hasText: 'Joining activity…' })
    const failed = studentPage.getByRole('status').filter({ hasText: 'Unable to join this activity.' })
    const tryAgain = studentPage.getByRole('button', { name: 'Try again' })

    try {
      await openStudent(studentPage, sessionId, DECK_URL)
      await sendInstructorState(instructorPage, 0, null)
      await expect(failed).toBeVisible()
      await expect(tryAgain).toBeVisible()

      await sendInstructorState(instructorPage, 1, null)
      await expect(failed).toHaveCount(0)
      await sendInstructorState(instructorPage, 0, null)
      await expect(joining).toBeVisible()
      await expect(tryAgain).toHaveCount(0)
      await expect.poll(() => entryRequests).toBe(4)

      heldRequestGate.resolve()
      await expectResonanceStudentWithoutWaitingRoom(studentPage)

      // A handoff stored for an earlier visit is not trusted for the next one.
      await sendInstructorState(instructorPage, 1, null)
      await expect(studentPage.getByTitle('Embedded resonance activity')).toHaveCount(0)
      await sendInstructorState(instructorPage, 0, null)
      await expect.poll(() => entryRequests).toBe(5)
      await expectResonanceStudentWithoutWaitingRoom(studentPage)
    } finally {
      heldRequestGate.resolve()
      await close()
    }
  })
})
