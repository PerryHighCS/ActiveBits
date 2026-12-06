import { expect, type ConsoleMessage, type Frame, type Page } from '@playwright/test'

/**
 * Instructor-side and student-host helpers shared by the SyncDeck student
 * boundary browser specs: one drives the hand-written fixture deck, the other the
 * vendored reveal-iframe-sync runtime. The instructor is an authenticated
 * WebSocket that broadcasts the payloads an instructor deck and SyncDeckManager
 * send; the student host's console events tell a test when it handled one.
 */

export interface CreatedSession {
  id: string
  instructorPasscode: string
}


export async function createConfiguredSession(page: Page, deckUrl: string): Promise<CreatedSession> {
  const created = await page.request.post('/api/syncdeck/create')
  expect(created.ok()).toBeTruthy()
  const session = await created.json() as CreatedSession
  const configured = await page.request.post(`/api/syncdeck/${session.id}/configure`, {
    data: { instructorPasscode: session.instructorPasscode, presentationUrl: deckUrl },
  })
  expect(configured.ok()).toBeTruthy()
  return session
}

/** Embeds an activity on slide `h` so the student host renders its overlay arrows there. */
export async function startEmbeddedActivityOnSlide(page: Page, session: CreatedSession, h: number): Promise<void> {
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
export async function connectInstructorSocket(page: Page, session: CreatedSession): Promise<void> {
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
export async function sendInstructorState(page: Page, h: number, studentBoundaryH: number | null, f = 0): Promise<void> {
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
export async function sendInstructorSetStateRelay(page: Page, h: number, v = 0, f: number | null = 0): Promise<void> {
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
export async function sendInstructorSyncToInstructor(page: Page, h: number, f: number): Promise<void> {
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


export interface ReportedIndices {
  h: number
  v: number
  f: number
}

/**
 * Collects the indices a student-host console event reports under \`field\`, so a
 * wait can match the event for one specific position instead of any earlier one.
 */
export function collectHostReports(page: Page, label: string, field: string): { reports: ReportedIndices[]; stop: () => void } {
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


/** Waits until the student host has handled an instructor update at slide \`h\` that \`send\` triggers. */
export async function awaitHostInstructorUpdate(studentPage: Page, h: number, send: () => Promise<void>): Promise<void> {
  const { reports, stop } = collectHostReports(studentPage, '[SyncDeck][StudentInboundInstructorIndices]', 'instructorIndices')
  try {
    await send()
    await expect.poll(() => reports.some((indices) => indices.h === h)).toBe(true)
  } finally {
    stop()
  }
}


export async function openStudent(page: Page, sessionId: string, deckUrl: string): Promise<Frame> {
  await page.goto(`/${sessionId}`)
  await page.getByRole('textbox', { name: 'Display Name *' }).fill('Ada')
  await page.getByRole('button', { name: 'Join Session' }).click()
  await expect(page.getByTitle('SyncDeck Student Presentation')).toBeVisible()
  await expect.poll(() => page.frames().some((frame) => frame.url().startsWith(deckUrl))).toBeTruthy()
  return deckFrame(page, deckUrl)
}

/** The presentation iframe's frame, found by the deck URL it loaded. */
export function deckFrame(page: Page, deckUrl: string): Frame {
  const frame = page.frames().find((candidate) => candidate.url().startsWith(deckUrl))
  if (!frame) {
    throw new Error('deck frame not found')
  }
  return frame
}
