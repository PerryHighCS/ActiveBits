import { expect, type APIRequestContext, test } from '@playwright/test'

interface CreateResponse {
  id: string
}

interface FeedbackSnapshot {
  reviewees: Record<string, { name: string }>
}

async function createGalleryWalkSession(request: APIRequestContext): Promise<string> {
  const response = await request.post('/api/gallery-walk/create')
  expect(response.ok()).toBe(true)
  return ((await response.json()) as CreateResponse).id
}

async function registerStation(request: APIRequestContext, sessionId: string, name: string): Promise<void> {
  const response = await request.post(`/api/gallery-walk/${encodeURIComponent(sessionId)}/reviewee`, {
    data: { name },
  })
  expect(response.ok()).toBe(true)
}

async function readStationNames(request: APIRequestContext, sessionId: string): Promise<string[]> {
  const response = await request.get(`/api/gallery-walk/${encodeURIComponent(sessionId)}/feedback`)
  expect(response.ok()).toBe(true)
  const snapshot = (await response.json()) as FeedbackSnapshot
  return Object.values(snapshot.reviewees).map((record) => record.name).sort()
}

test.describe('gallery walk kiosk registration', () => {
  test('a registered kiosk stays registered when station broadcasts lag or are lost', async ({ page, request }) => {
    const sessionId = await createGalleryWalkSession(request)
    // Earlier registrations make the kiosk's cached station list non-empty, which is
    // what used to send a freshly registered kiosk back to the registration form.
    await registerStation(request, sessionId, 'Early Student 1')
    await registerStation(request, sessionId, 'Early Student 2')

    // Drop every station broadcast to this kiosk so its HTTP registration reply is
    // the only news of its own station (the reply-before-broadcast race, made certain).
    let droppedBroadcasts = 0
    console.log('[TEST] Dropping gallery-walk reviewees-updated broadcasts to simulate a lagging websocket.')
    await page.routeWebSocket(/\/ws\/gallery-walk/, (ws) => {
      const server = ws.connectToServer()
      server.onMessage((message) => {
        if (typeof message === 'string' && message.includes('reviewees-updated')) {
          droppedBroadcasts += 1
          return
        }
        ws.send(message)
      })
    })

    await page.goto(`/${encodeURIComponent(sessionId)}`)
    await expect(page.getByRole('heading', { name: 'Prepare for review' })).toBeVisible()
    await page.getByLabel('Your name(s)').fill('Kiosk Student')
    await page.getByRole('button', { name: 'Save and continue' }).click()

    const stationReady = page.getByText('Scan this QR code to leave feedback.')
    const registrationHeading = page.getByRole('heading', { name: 'Prepare for review' })
    await expect(stationReady).toBeVisible()
    await expect.poll(() => droppedBroadcasts).toBeGreaterThan(0)

    // Another student registering must not disturb this kiosk either.
    await registerStation(request, sessionId, 'Late Student')
    await expect.poll(() => droppedBroadcasts).toBeGreaterThan(1)
    await expect(stationReady).toBeVisible()
    await expect(registrationHeading).toHaveCount(0)

    // A reload restores the saved station after the server confirms it exists.
    await page.reload()
    await expect(stationReady).toBeVisible()
    await expect(registrationHeading).toHaveCount(0)

    expect(await readStationNames(request, sessionId)).toEqual([
      'Early Student 1',
      'Early Student 2',
      'Kiosk Student',
      'Late Student',
    ])
  })

  test('a kiosk whose saved station no longer exists returns to registration', async ({ page, request }) => {
    const sessionId = await createGalleryWalkSession(request)
    await page.addInitScript(({ key }) => {
      window.localStorage.setItem(key, 'ZZZZZZ')
    }, { key: `gallery-walk:${sessionId}:revieweeId` })

    await page.goto(`/${encodeURIComponent(sessionId)}`)

    await expect(page.getByRole('heading', { name: 'Prepare for review' })).toBeVisible()
    expect(await readStationNames(request, sessionId)).toEqual([])
  })

  test('a kiosk showing feedback picks up notes it missed while disconnected', async ({ page, request }) => {
    const sessionId = await createGalleryWalkSession(request)
    const base = `/api/gallery-walk/${encodeURIComponent(sessionId)}`

    // While `dropFeedback` is set, this kiosk never hears about new notes; closing the
    // socket then forces a reconnect, which is the only way it can learn of them.
    let dropFeedback = false
    let connections = 0
    const pageSockets: Array<{ close: () => Promise<void> }> = []
    console.log('[TEST] Dropping gallery-walk feedback-added and closing the kiosk socket to simulate a disconnect.')
    await page.routeWebSocket(/\/ws\/gallery-walk/, (ws) => {
      connections += 1
      pageSockets.push(ws)
      const server = ws.connectToServer()
      server.onMessage((message) => {
        if (dropFeedback && typeof message === 'string' && message.includes('feedback-added')) return
        ws.send(message)
      })
    })

    await page.goto(`/${encodeURIComponent(sessionId)}`)
    await page.getByLabel('Your name(s)').fill('Kiosk Student')
    await page.getByRole('button', { name: 'Save and continue' }).click()
    await expect(page.getByText('Scan this QR code to leave feedback.')).toBeVisible()

    const snapshot = await (await request.get(`${base}/feedback`)).json() as FeedbackSnapshot
    const revieweeId = Object.keys(snapshot.reviewees)[0]
    expect(revieweeId).toBeTruthy()

    expect((await request.post(`${base}/stage`, { data: { stage: 'review' } })).ok()).toBe(true)
    await expect(page.getByText('No feedback yet.')).toBeVisible()
    // Let the kiosk's socket-open resync and note fetches finish first: one that is still
    // in flight when the note is posted would read it, and the note would not be missed.
    await page.waitForLoadState('networkidle')

    dropFeedback = true
    expect((await request.post(`${base}/feedback`, {
      data: { revieweeId, reviewerId: 'REVIEWER1', message: 'Missed while offline' },
    })).ok()).toBe(true)
    await expect(page.getByText('No feedback yet.')).toBeVisible()

    const connectionsBefore = connections
    dropFeedback = false
    await pageSockets[pageSockets.length - 1]?.close()
    await expect.poll(() => connections, { timeout: 15_000 }).toBeGreaterThan(connectionsBefore)

    await expect(page.getByText('Missed while offline')).toBeVisible({ timeout: 15_000 })
  })

  test('an older station response arriving after a reconnect does not erase recovered notes', async ({ page, request }) => {
    const sessionId = await createGalleryWalkSession(request)
    const base = `/api/gallery-walk/${encodeURIComponent(sessionId)}`

    let dropFeedback = false
    let connections = 0
    const pageSockets: Array<{ close: () => Promise<void> }> = []
    console.log('[TEST] Holding the first station request and dropping feedback-added to reorder responses.')
    await page.routeWebSocket(/\/ws\/gallery-walk/, (ws) => {
      connections += 1
      pageSockets.push(ws)
      const server = ws.connectToServer()
      server.onMessage((message) => {
        if (dropFeedback && typeof message === 'string' && message.includes('feedback-added')) return
        ws.send(message)
      })
    })

    // Hold the first per-station request; later ones go through.
    const held: { release?: (body: string) => void } = {}
    let stationRequests = 0
    await page.route(/\/api\/gallery-walk\/[^/]+\/feedback\/[^/]+$/, async (route) => {
      stationRequests += 1
      if (stationRequests > 1) {
        await route.continue()
        return
      }
      const body = await new Promise<string>((resolve) => {
        held.release = resolve
      })
      await route.fulfill({ status: 200, contentType: 'application/json', body })
    })

    await page.goto(`/${encodeURIComponent(sessionId)}`)
    await page.getByLabel('Your name(s)').fill('Kiosk Student')
    await page.getByRole('button', { name: 'Save and continue' }).click()
    await expect(page.getByText('Scan this QR code to leave feedback.')).toBeVisible()
    const snapshot = await (await request.get(`${base}/feedback`)).json() as FeedbackSnapshot
    const revieweeId = Object.keys(snapshot.reviewees)[0] ?? ''

    expect((await request.post(`${base}/stage`, { data: { stage: 'review' } })).ok()).toBe(true)
    await expect.poll(() => stationRequests).toBe(1)

    dropFeedback = true
    expect((await request.post(`${base}/feedback`, {
      data: { revieweeId, reviewerId: 'REVIEWER1', message: 'Recovered after reconnect' },
    })).ok()).toBe(true)
    const connectionsBefore = connections
    dropFeedback = false
    await pageSockets[pageSockets.length - 1]?.close()
    await expect.poll(() => connections, { timeout: 15_000 }).toBeGreaterThan(connectionsBefore)
    await expect(page.getByText('Recovered after reconnect')).toBeVisible({ timeout: 15_000 })

    // The held request now answers with the older, empty list; let React commit it.
    const heldResponse = page.waitForResponse((response) => /\/feedback\/[^/]+$/.test(new URL(response.url()).pathname))
    held.release?.(JSON.stringify({ feedback: [], reviewee: { name: 'Kiosk Student' }, reviewers: {}, stage: 'review', config: {}, revision: 0 }))
    await heldResponse
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    await expect(page.getByText('Recovered after reconnect')).toBeVisible()
  })
})
