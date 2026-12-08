import {
  AtomicUpdateNotCommittedError,
  createSession,
  type SessionRecord,
  type SessionStore,
} from 'activebits-server/core/sessions.js'
import { createBroadcastSubscriptionHelper } from 'activebits-server/core/broadcastUtils.js'
import { withSessionWriteLock } from 'activebits-server/core/sessionWriteLock.js'
import { registerSessionNormalizer } from 'activebits-server/core/sessionNormalization.js'
import { registerActivityReportBuilder } from '../../../server/activities/activityReportRegistry.js'
import type { ActiveBitsWebSocket, WsRouter } from '../../../types/websocket.js'
import {
  buildGalleryWalkReportFilename,
  buildGalleryWalkReportHtml,
  buildGalleryWalkStructuredReportSection,
  type GalleryWalkReportBundle,
} from './reportHtml.js'
import { normalizeNoteStyleId } from '../shared/noteStyles.js'
import { generateShortId } from '../shared/id.js'

const DEFAULT_STAGE = 'gallery'
const MAX_ID_ATTEMPTS = 5
/** Rounds of the store's `updateAtomic` before a write fails (each round has its own CAS retries). */
const ATOMIC_UPDATE_ROUNDS = 3

type GalleryStage = 'gallery' | 'review'

interface RevieweeRecord {
  name: string
  projectTitle?: string | null
}

interface ReviewerRecord {
  name: string
}

interface FeedbackEntry {
  id: string
  to: string
  from: string
  fromNameSnapshot: string
  message: string
  createdAt: number
  styleId: string
}

interface GalleryStats {
  reviewees: Record<string, number>
  reviewers: Record<string, number>
}

interface GalleryWalkSessionData extends Record<string, unknown> {
  stage: GalleryStage
  config: Record<string, unknown>
  reviewees: Record<string, RevieweeRecord>
  reviewers: Record<string, ReviewerRecord>
  feedback: FeedbackEntry[]
  stats: GalleryStats
}

interface GalleryWalkSession extends SessionRecord {
  type?: string
  data: GalleryWalkSessionData
}

interface JsonResponse {
  status(code: number): JsonResponse
  json(payload: unknown): JsonResponse | void
  send?(payload: string): JsonResponse | void
  setHeader?(name: string, value: string): void
}

interface RouteRequest {
  params: Record<string, string | undefined>
  body?: unknown
}

interface GalleryWalkRouteApp {
  post(path: string, handler: (req: RouteRequest, res: JsonResponse) => void | Promise<void>): void
  get(path: string, handler: (req: RouteRequest, res: JsonResponse) => void | Promise<void>): void
}

interface GalleryWalkSocket extends ActiveBitsWebSocket {
  sessionId?: string | null
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function ensurePlainObject(value: unknown): Record<string, unknown> {
  return isPlainObject(value) ? value : {}
}

function normalizeStage(stage: unknown): GalleryStage {
  return stage === 'review' ? 'review' : DEFAULT_STAGE
}

function normalizeCountRecord(value: unknown): Record<string, number> {
  if (!isPlainObject(value)) return {}

  const normalized: Record<string, number> = {}
  for (const [key, rawCount] of Object.entries(value)) {
    if (typeof rawCount === 'number' && Number.isFinite(rawCount) && rawCount >= 0) {
      normalized[key] = rawCount
    }
  }

  return normalized
}

function normalizeReviewees(value: unknown): Record<string, RevieweeRecord> {
  if (!isPlainObject(value)) return {}

  const reviewees: Record<string, RevieweeRecord> = {}
  for (const [id, rawReviewee] of Object.entries(value)) {
    const reviewee = ensurePlainObject(rawReviewee)
    const name = sanitizeName(reviewee.name)
    if (!name) continue

    const projectTitle = sanitizeName(reviewee.projectTitle, null)
    reviewees[id] = projectTitle ? { name, projectTitle } : { name }
  }

  return reviewees
}

function normalizeReviewers(value: unknown): Record<string, ReviewerRecord> {
  if (!isPlainObject(value)) return {}

  const reviewers: Record<string, ReviewerRecord> = {}
  for (const [id, rawReviewer] of Object.entries(value)) {
    const reviewer = ensurePlainObject(rawReviewer)
    const name = sanitizeName(reviewer.name)
    if (!name) continue
    reviewers[id] = { name }
  }

  return reviewers
}

function normalizeFeedbackEntries(value: unknown): FeedbackEntry[] {
  if (!Array.isArray(value)) return []

  return value
    .map((entry) => ensurePlainObject(entry))
    .map((entry) => {
      const to = sanitizeName(entry.to)
      const from = sanitizeName(entry.from)
      const message = sanitizeName(entry.message, '', 2000) || ''
      return {
        id: sanitizeName(entry.id) || generateShortId(),
        to: to || '',
        from: from || '',
        fromNameSnapshot: sanitizeName(entry.fromNameSnapshot, 'Anonymous Reviewer') || 'Anonymous Reviewer',
        message,
        createdAt: typeof entry.createdAt === 'number' ? entry.createdAt : Date.now(),
        styleId: normalizeNoteStyleId(entry.styleId),
      }
    })
    .filter((entry) => Boolean(entry.to && entry.from && entry.message))
}

function normalizeSessionData(data: unknown): GalleryWalkSessionData {
  const source = ensurePlainObject(data)
  const statsSource = ensurePlainObject(source.stats)

  return {
    ...source,
    stage: normalizeStage(source.stage),
    config: ensurePlainObject(source.config),
    reviewees: normalizeReviewees(source.reviewees),
    reviewers: normalizeReviewers(source.reviewers),
    feedback: normalizeFeedbackEntries(source.feedback),
    stats: {
      reviewees: normalizeCountRecord(statsSource.reviewees),
      reviewers: normalizeCountRecord(statsSource.reviewers),
    },
  }
}

function asGalleryWalkSession(session: SessionRecord | null): GalleryWalkSession | null {
  if (!session || session.type !== 'gallery-walk') {
    return null
  }

  session.data = normalizeSessionData(session.data)
  return session as GalleryWalkSession
}

function readEmbeddedInstanceKey(session: GalleryWalkSession): string {
  if (!isPlainObject(session.data.embeddedLaunch)) {
    return `gallery-walk:${session.id}`
  }

  const candidate = session.data.embeddedLaunch.instanceKey
  return typeof candidate === 'string' && candidate.trim().length > 0
    ? candidate.trim()
    : `gallery-walk:${session.id}`
}

function buildGalleryWalkReportBundle(session: GalleryWalkSession): GalleryWalkReportBundle {
  return {
    version: 1,
    exportedAt: Date.now(),
    sessionId: session.id,
    reviewees: session.data.reviewees,
    reviewers: session.data.reviewers,
    feedback: session.data.feedback,
    stats: session.data.stats,
    stage: session.data.stage,
    config: session.data.config,
  }
}

export function sanitizeName(value: unknown, fallback: string | null = '', maxLength = 200): string | null {
  if (value == null || typeof value !== 'string') return fallback
  const trimmed = value.trim()
  if (trimmed.length === 0) return fallback
  return trimmed.length > maxLength ? trimmed.slice(0, maxLength) : trimmed
}

/** Thrown inside a mutation to answer the request with an error status without writing. */
export class GalleryWalkRefusal extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
    this.name = 'GalleryWalkRefusal'
  }
}

/** Thrown inside a mutation when the stored record is missing or not a Gallery Walk session. */
class NotGalleryWalkSession extends Error {}

/**
 * Atomic-write contract: every write to an existing Gallery Walk session goes through
 * here, on top of the store's `updateAtomic` (a plain `set()` would be silently
 * overwritten by, or overwrite, a concurrent compare-and-set). Concurrent kiosk
 * registrations and feedback posts used to read-modify-write the whole session and
 * drop each other's changes.
 *
 * Shared platform writers (entry-participant routes, SyncDeck child handoffs) still
 * write these sessions with get()/set() under `withSessionWriteLock`, and a plain
 * set() does not advance the revision the compare-and-set checks. So the update also
 * runs inside that lock, which serializes it with those writers in this process.
 * Cross-instance safety for the shared writers is tracked in #313.
 *
 * `mutate` receives a fresh normalized copy and may run more than once on a revision
 * conflict, so it must not have external side effects; generate ids/timestamps that
 * must be stable across retries before calling. A `GalleryWalkRefusal` thrown by
 * `mutate` propagates without writing. Returns the committed session, or null when
 * there is no such Gallery Walk session.
 *
 * Only a definite no-commit (`AtomicUpdateNotCommittedError`) is retried; any other
 * store error is ambiguous and propagates so a non-idempotent write is never doubled.
 */
export async function updateGalleryWalkSession(
  sessions: SessionStore,
  sessionId: string,
  mutate: (session: GalleryWalkSession) => void,
): Promise<GalleryWalkSession | null> {
  const apply = (draft: SessionRecord): SessionRecord => {
    const session = asGalleryWalkSession(draft)
    if (!session) throw new NotGalleryWalkSession()
    mutate(session)
    return session
  }

  for (let round = 1; ; round += 1) {
    try {
      const committed = await withSessionWriteLock(sessionId, async (): Promise<SessionRecord | null> => {
        if (typeof sessions.updateAtomic === 'function') {
          return await sessions.updateAtomic(sessionId, apply)
        }
        // Only minimal test doubles lack updateAtomic; both production stores have it.
        const current = await sessions.get(sessionId)
        const next = current ? apply(current) : null
        if (next) await sessions.set(sessionId, next)
        return next
      })
      return asGalleryWalkSession(committed)
    } catch (err) {
      if (err instanceof NotGalleryWalkSession) return null
      if (!(err instanceof AtomicUpdateNotCommittedError) || round >= ATOMIC_UPDATE_ROUNDS) throw err
      console.warn('[gallery-walk] Session update retrying after an uncommitted attempt', {
        sessionId,
        round,
        error: err.message,
      })
      await new Promise((resolve) => setTimeout(resolve, (5 + Math.floor(Math.random() * 20)) * round))
    }
  }
}

/**
 * Reads a session for a snapshot that clients act on (initial/reconnect loads, and a
 * kiosk deciding whether its saved station still exists). `getStrict` bypasses the
 * node-local session cache, which can be up to 30 s behind a write made on another
 * instance; a stale "station missing" answer would make a kiosk register a duplicate.
 * A failed read throws rather than looking like a missing session.
 */
async function readFreshGalleryWalkSession(sessions: SessionStore, sessionId: string): Promise<GalleryWalkSession | null> {
  const session = typeof sessions.getStrict === 'function'
    ? await sessions.getStrict(sessionId)
    : await sessions.get(sessionId)
  return asGalleryWalkSession(session)
}

/**
 * Picks an id that `isTaken` does not report: `preferred` when it is free, otherwise
 * up to `maxAttempts` fresh ids from `generate`. Returns null when every candidate is
 * taken. Shared by station and feedback ids so neither can silently reuse an existing
 * record's id.
 */
export function allocateUniqueId(
  preferred: string,
  isTaken: (id: string) => boolean,
  generate: () => string = generateShortId,
  maxAttempts = MAX_ID_ATTEMPTS,
): string | null {
  let candidate = preferred || generate()
  let attempts = 0
  while (isTaken(candidate) && attempts < maxAttempts) {
    candidate = generate()
    attempts += 1
  }
  return isTaken(candidate) ? null : candidate
}

/**
 * The session's commit revision, sent with snapshots and stage broadcasts so clients can
 * order them. `updateAtomic` advances `mutationRevision` on every Gallery Walk write, so a
 * higher value is a later commit.
 */
function readCommitRevision(session: SessionRecord): number {
  return typeof session.mutationRevision === 'number' && Number.isFinite(session.mutationRevision)
    ? session.mutationRevision
    : 0
}

function handleReadError(res: JsonResponse, route: string, sessionId: string, err: unknown): void {
  console.error('[gallery-walk] Session read failed', {
    route,
    sessionId,
    error: err instanceof Error ? err.message : String(err),
  })
  res.status(503).json({ error: 'Session temporarily unavailable. Please try again.' })
}

function handleWriteError(res: JsonResponse, route: string, sessionId: string, err: unknown): void {
  if (err instanceof GalleryWalkRefusal) {
    res.status(err.status).json({ error: err.message })
    return
  }
  console.error('[gallery-walk] Session write failed', {
    route,
    sessionId,
    error: err instanceof Error ? err.message : String(err),
  })
  res.status(500).json({ error: 'Unable to save changes. Please try again.' })
}

registerSessionNormalizer('gallery-walk', (session) => {
  session.data = normalizeSessionData(session.data)
})

registerActivityReportBuilder('gallery-walk', (session, params) => {
  const normalizedSession = asGalleryWalkSession(session)
  if (!normalizedSession) {
    return null
  }

  return buildGalleryWalkStructuredReportSection(
    buildGalleryWalkReportBundle(normalizedSession),
    { instanceKey: params.instanceKey },
  )
})

/**
 * Data-free socket message telling clients to re-read the session snapshot: sent when
 * this instance's cross-instance broadcast subscription becomes active, since updates
 * published before then were not delivered.
 */
export const GALLERY_WALK_RESYNC_MESSAGE = 'resync'

export default function setupGalleryWalkRoutes(app: GalleryWalkRouteApp, sessions: SessionStore, ws: WsRouter): void {
  // A socket can open, and its client re-read the session, before this instance's
  // cross-instance subscription is active; Valkey does not replay what was published
  // in between. When the subscription becomes active (or active again after the
  // subscriber reconnects), tell the session's local sockets to re-read.
  const ensureBroadcastSubscription = createBroadcastSubscriptionHelper(sessions, ws, undefined, undefined, {
    onActive: (sessionId) => sendResyncToLocalSockets(sessionId),
  })

  function sendResyncToLocalSockets(sessionId: string): void {
    const serialized = JSON.stringify({ type: GALLERY_WALK_RESYNC_MESSAGE })
    let notified = 0
    for (const socket of (ws.wss.clients ?? new Set<ActiveBitsWebSocket>()) as Set<GalleryWalkSocket>) {
      if (socket.readyState === 1 && socket.sessionId === sessionId) {
        try {
          socket.send(serialized)
          notified += 1
        } catch (err) {
          console.error(JSON.stringify({ event: 'gallery-walk.resync-send-failed', sessionId, error: String(err) }))
        }
      }
    }
    console.info(JSON.stringify({ event: 'gallery-walk.subscription-active', sessionId, notifiedSockets: notified }))
  }

  async function broadcast(type: string, payload: unknown, sessionId: string): Promise<void> {
    const message = { type, payload }
    const serialized = JSON.stringify(message)

    if (sessions.publishBroadcast) {
      try {
        await sessions.publishBroadcast(`session:${sessionId}:broadcast`, message as Record<string, unknown>)
      } catch (err) {
        console.error('Failed to publish gallery-walk broadcast', err)
      }
    }

    const clients = ws.wss.clients ?? new Set<ActiveBitsWebSocket>()
    for (const socket of clients as Set<GalleryWalkSocket>) {
      if (socket.readyState === 1 && socket.sessionId === sessionId) {
        try {
          socket.send(serialized)
        } catch (err) {
          console.error('Failed to send gallery-walk broadcast', err)
        }
      }
    }
  }

  ws.register('/ws/gallery-walk', (socket, queryParams) => {
    const client = socket as GalleryWalkSocket
    client.sessionId = queryParams.get('sessionId') || null
    ensureBroadcastSubscription(client.sessionId)
  })

  app.post('/api/gallery-walk/create', async (_req, res) => {
    const session = await createSession(sessions, {
      data: {
        stage: DEFAULT_STAGE,
        config: {},
        reviewees: {},
        reviewers: {},
        feedback: [],
        stats: { reviewees: {}, reviewers: {} },
      },
    })

    session.type = 'gallery-walk'
    session.data = normalizeSessionData(session.data)
    await sessions.set(session.id, session)
    ensureBroadcastSubscription(session.id)
    res.json({ id: session.id, sessionId: session.id })
  })

  app.post('/api/gallery-walk/:sessionId/stage', async (req, res) => {
    const sessionId = req.params.sessionId
    if (!sessionId) {
      res.status(404).json({ error: 'invalid session' })
      return
    }

    const body = ensurePlainObject(req.body)
    const requestedStage = normalizeStage(body.stage)
    try {
      const session = await updateGalleryWalkSession(sessions, sessionId, (draft) => {
        draft.data.stage = requestedStage
      })
      if (!session) {
        res.status(404).json({ error: 'invalid session' })
        return
      }
      const revision = readCommitRevision(session)
      await broadcast('stage-changed', { stage: session.data.stage, revision }, session.id)
      res.json({ ok: true, stage: session.data.stage, revision })
    } catch (err) {
      handleWriteError(res, 'stage', sessionId, err)
    }
  })

  app.post('/api/gallery-walk/:sessionId/reviewee', async (req, res) => {
    const sessionId = req.params.sessionId
    if (!sessionId) {
      res.status(404).json({ error: 'invalid session' })
      return
    }

    const body = ensurePlainObject(req.body)
    const providedIdRaw = typeof body.revieweeId === 'string' ? body.revieweeId.trim() : ''
    const providedId = /^[A-Z0-9]{6}$/i.test(providedIdRaw) ? providedIdRaw.toUpperCase() : ''
    const name = sanitizeName(body.name)
    const projectTitle = sanitizeName(body.projectTitle, null)

    if (!name) {
      res.status(400).json({ error: 'revieweeId and name are required' })
      return
    }

    // A provided id that is already taken gets a fresh one rather than overwriting:
    // station ids are public (they appear in reviewer QR links), so an existing
    // station must never be renamed by another registration.
    let revieweeId = ''
    try {
      const session = await updateGalleryWalkSession(sessions, sessionId, (draft) => {
        const allocated = allocateUniqueId(providedId, (id) => Object.hasOwn(draft.data.reviewees, id))
        if (!allocated) {
          throw new GalleryWalkRefusal(409, 'revieweeId already exists')
        }
        revieweeId = allocated
        draft.data.reviewees[revieweeId] = projectTitle ? { name, projectTitle } : { name }
      })
      if (!session) {
        res.status(404).json({ error: 'invalid session' })
        return
      }
      console.info('[gallery-walk] Reviewee registered', {
        sessionId,
        revieweeId,
        revieweeCount: Object.keys(session.data.reviewees).length,
      })
      await broadcast('reviewees-updated', { reviewees: session.data.reviewees }, session.id)
      res.json({ ok: true, revieweeId, reviewees: session.data.reviewees })
    } catch (err) {
      handleWriteError(res, 'reviewee', sessionId, err)
    }
  })

  app.post('/api/gallery-walk/:sessionId/reviewer', async (req, res) => {
    const sessionId = req.params.sessionId
    if (!sessionId) {
      res.status(404).json({ error: 'invalid session' })
      return
    }

    const body = ensurePlainObject(req.body)
    const reviewerId = sanitizeName(body.reviewerId) || ''
    const name = sanitizeName(body.name)
    if (!reviewerId || !name) {
      res.status(400).json({ error: 'reviewerId and name are required' })
      return
    }

    try {
      const session = await updateGalleryWalkSession(sessions, sessionId, (draft) => {
        draft.data.reviewers[reviewerId] = { name }
      })
      if (!session) {
        res.status(404).json({ error: 'invalid session' })
        return
      }
      res.json({ ok: true })
    } catch (err) {
      handleWriteError(res, 'reviewer', sessionId, err)
    }
  })

  app.post('/api/gallery-walk/:sessionId/feedback', async (req, res) => {
    const sessionId = req.params.sessionId
    if (!sessionId) {
      res.status(404).json({ error: 'invalid session' })
      return
    }

    const body = ensurePlainObject(req.body)
    const revieweeId = sanitizeName(body.revieweeId) || ''
    const reviewerId = sanitizeName(body.reviewerId) || ''
    const message = sanitizeName(body.message, '', 2000) || ''

    if (!revieweeId || !reviewerId || !message) {
      res.status(400).json({ error: 'revieweeId, reviewerId, and message are required' })
      return
    }

    // Stable across CAS retries of the mutation below (the id changes only if a retry
    // finds it taken).
    const preferredFeedbackId = generateShortId()
    const createdAt = Date.now()
    const styleId = normalizeNoteStyleId(body.styleId)
    // Set by the mutation; its last run is the one that committed.
    const committed: { entry?: FeedbackEntry } = {}
    try {
      const session = await updateGalleryWalkSession(sessions, sessionId, (draft) => {
        const takenIds = new Set(draft.data.feedback.map((existing) => existing.id))
        const feedbackId = allocateUniqueId(preferredFeedbackId, (id) => takenIds.has(id))
        if (!feedbackId) {
          throw new GalleryWalkRefusal(409, 'Unable to allocate a feedback id. Please try again.')
        }
        const reviewer = draft.data.reviewers[reviewerId]
        const entry: FeedbackEntry = {
          id: feedbackId,
          to: revieweeId,
          from: reviewerId,
          fromNameSnapshot: reviewer?.name || 'Anonymous Reviewer',
          message,
          createdAt,
          styleId,
        }
        draft.data.feedback.push(entry)
        committed.entry = entry
        draft.data.stats.reviewees[revieweeId] = (draft.data.stats.reviewees[revieweeId] ?? 0) + 1
        draft.data.stats.reviewers[reviewerId] = (draft.data.stats.reviewers[reviewerId] ?? 0) + 1
      })
      const feedbackEntry = committed.entry
      if (!session || !feedbackEntry) {
        res.status(404).json({ error: 'invalid session' })
        return
      }
      await broadcast('feedback-added', { feedback: feedbackEntry }, session.id)
      res.json({ ok: true, feedback: feedbackEntry, stats: session.data.stats })
    } catch (err) {
      handleWriteError(res, 'feedback', sessionId, err)
    }
  })

  app.get('/api/gallery-walk/:sessionId/feedback', async (req, res) => {
    const sessionId = req.params.sessionId
    if (!sessionId) {
      res.status(404).json({ error: 'invalid session' })
      return
    }

    let session: GalleryWalkSession | null
    try {
      session = await readFreshGalleryWalkSession(sessions, sessionId)
    } catch (err) {
      handleReadError(res, 'feedback', sessionId, err)
      return
    }
    if (!session) {
      res.status(404).json({ error: 'invalid session' })
      return
    }

    res.json({
      feedback: session.data.feedback,
      reviewees: session.data.reviewees,
      reviewers: session.data.reviewers,
      stats: session.data.stats,
      stage: session.data.stage,
      config: session.data.config,
      revision: readCommitRevision(session),
    })
  })

  app.get('/api/gallery-walk/:sessionId/feedback/:revieweeId', async (req, res) => {
    const sessionId = req.params.sessionId
    if (!sessionId) {
      res.status(404).json({ error: 'invalid session' })
      return
    }

    let session: GalleryWalkSession | null
    try {
      session = await readFreshGalleryWalkSession(sessions, sessionId)
    } catch (err) {
      handleReadError(res, 'feedback-reviewee', sessionId, err)
      return
    }
    if (!session) {
      res.status(404).json({ error: 'invalid session' })
      return
    }

    const revieweeId = req.params.revieweeId
    if (!revieweeId) {
      res.status(400).json({ error: 'revieweeId required' })
      return
    }

    const filtered = session.data.feedback.filter((entry) => entry.to === revieweeId)
    res.json({
      feedback: filtered,
      reviewee: session.data.reviewees[revieweeId] || null,
      reviewers: session.data.reviewers,
      stage: session.data.stage,
      config: session.data.config,
      revision: readCommitRevision(session),
    })
  })

  app.get('/api/gallery-walk/:sessionId/export', async (req, res) => {
    const sessionId = req.params.sessionId
    if (!sessionId) {
      res.status(404).json({ error: 'invalid session' })
      return
    }

    const session = asGalleryWalkSession(await sessions.get(sessionId))
    if (!session) {
      res.status(404).json({ error: 'invalid session' })
      return
    }

    const bundle = buildGalleryWalkReportBundle(session)

    res.json(bundle)
  })

  app.get('/api/gallery-walk/:sessionId/report-data', async (req, res) => {
    const sessionId = req.params.sessionId
    if (!sessionId) {
      res.status(404).json({ error: 'invalid session' })
      return
    }

    const session = asGalleryWalkSession(await sessions.get(sessionId))
    if (!session) {
      res.status(404).json({ error: 'invalid session' })
      return
    }

    const bundle = buildGalleryWalkReportBundle(session)
    const section = buildGalleryWalkStructuredReportSection(bundle, {
      instanceKey: readEmbeddedInstanceKey(session),
    })
    res.json(section)
  })

  app.get('/api/gallery-walk/:sessionId/report', async (req, res) => {
    const sessionId = req.params.sessionId
    if (!sessionId) {
      res.status(404).json({ error: 'invalid session' })
      return
    }

    const session = asGalleryWalkSession(await sessions.get(sessionId))
    if (!session) {
      res.status(404).json({ error: 'invalid session' })
      return
    }

    const bundle = buildGalleryWalkReportBundle(session)

    const html = buildGalleryWalkReportHtml(bundle)
    const filename = buildGalleryWalkReportFilename(bundle)
    res.setHeader?.('Content-Type', 'text/html; charset=utf-8')
    res.setHeader?.('Content-Disposition', `attachment; filename="${filename}"`)
    if (typeof res.send === 'function') {
      res.send(html)
      return
    }
    res.json({ html, filename })
  })

  app.post('/api/gallery-walk/:sessionId/title', async (req, res) => {
    const sessionId = req.params.sessionId
    if (!sessionId) {
      res.status(404).json({ error: 'invalid session' })
      return
    }

    const body = ensurePlainObject(req.body)
    const title = sanitizeName(body.title ?? '', '', 200) || ''
    try {
      const session = await updateGalleryWalkSession(sessions, sessionId, (draft) => {
        draft.data.config = ensurePlainObject(draft.data.config)
        draft.data.config.title = title
      })
      if (!session) {
        res.status(404).json({ error: 'invalid session' })
        return
      }
      res.json({ ok: true, title })
    } catch (err) {
      handleWriteError(res, 'title', sessionId, err)
    }
  })
}
