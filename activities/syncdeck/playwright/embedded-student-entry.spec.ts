import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test, type Route } from '@playwright/test'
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

test('a child known only from a snapshot waits for its entry handoff instead of showing the waiting room', async ({ browser }) => {
  test.skip(test.info().project.name !== 'chromium', 'WebKit request contexts do not retain the Resonance capability cookie in this harness.')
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

  // Withhold the socket's start message, which carries the entry token, so the
  // student learns of the child only from the session snapshot.
  await studentPage.routeWebSocket(/\/ws\/syncdeck/, (socket) => {
    const server = socket.connectToServer()
    server.onMessage((message) => {
      if (typeof message === 'string' && message.includes('"embedded-activity-start"')) {
        return
      }
      socket.send(message)
    })
  })

  // Hold the entry recovery request until the test has seen the host wait.
  const entryRequestGate = deferred<void>()
  const entryRequestHeld = deferred<Route>()
  await studentPage.route(`**/api/syncdeck/${session.id}/embedded-activity/entry`, async (route) => {
    entryRequestHeld.resolve(route)
    await entryRequestGate.promise
    await route.continue()
  })

  try {
    await openStudent(studentPage, session.id, DECK_URL)
    await sendInstructorState(instructorPage, 0, null)

    await entryRequestHeld.promise
    await expect(studentPage.getByRole('status').filter({ hasText: 'Joining activity…' })).toBeVisible()
    await expect(studentPage.getByTitle('Embedded resonance activity')).toHaveCount(0)

    entryRequestGate.resolve()

    const child = studentPage.frameLocator('iframe[title="Embedded resonance activity"]')
    await expect(child.getByText('Waiting for a question')).toBeVisible()
    await expect(child.getByRole('button', { name: 'Join Session' })).toHaveCount(0)
  } finally {
    await studentContext.close()
    await instructorContext.close()
  }
})
