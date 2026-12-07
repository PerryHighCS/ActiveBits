import { randomBytes } from 'crypto'
import {
  EMBEDDED_CHILD_SESSION_PREFIX,
  type Session as SharedSession,
  type SessionStore as SharedSessionStore,
} from '../../types/session.js'
import type { SessionEntryStatus } from '../../types/waitingRoom.js'
import { findHashBySessionId, resetPersistentSession } from './persistentSessions.js'
import { ValkeySessionStore } from './valkeyStore.js'
import type { BroadcastSubscribeOptions, SessionLike } from './valkeyStore.js'

/**
 * `updateAtomic` failed and definitely committed nothing (every compare-and-set lost, or
 * the read before the write failed), so the caller may safely run the mutation again.
 * Any other error from `updateAtomic` is ambiguous: the write may have committed with
 * its reply lost, and re-running a non-idempotent mutation could apply it twice.
 */
export class AtomicUpdateNotCommittedError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options)
    this.name = 'AtomicUpdateNotCommittedError'
  }
}
import { SessionCache } from './sessionCache.js'
import { withSessionWriteLock } from './sessionWriteLock.js'
import { normalizeSessionData } from './sessionNormalization.js'
import { getActivityWaitingRoomFieldCount } from '../activities/activityRegistry.js'
import {
  consumeSessionEntryParticipant,
  SessionEntryParticipantStoreError,
  storeSessionEntryParticipant,
} from './sessionEntryParticipants.js'
import { buildSessionEntryStatus } from './entryStatus.js'
import {
  acceptEntryParticipant,
  getSessionParticipantCookieName,
  issueAcceptedEntryParticipantToken,
  resolveAcceptedEntryParticipantToken,
} from './acceptedEntryParticipants.js'
import { consumeSessionDataToken } from './sessionTokenUtils.js'
import { resolveActivityPrincipalFromCookies } from './activityCapabilities.js'

export interface SessionRecord extends SharedSession<Record<string, unknown>> {
  [key: string]: unknown
}

// Legacy records receive a synthetic runtime timestamp so old consumers still
// see `created: number`; retain the absence of a persisted identity separately
// so route-level CAS guards do not bind that synthetic value.
const legacyCreatedSessions = new WeakSet<object>()

export function getSessionCreatedIdentity(session: object | null | undefined): number | null {
  if (session == null || legacyCreatedSessions.has(session)) return null
  const created = (session as { created?: unknown }).created
  return typeof created === 'number' ? created : null
}

function ensurePlainObject(value: unknown): Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

function getEmbeddedParentSessionId(session: SessionRecord | SessionLike | null | undefined): string | null {
  const data = ensurePlainObject(session?.data)
  const parentSessionId = typeof data.embeddedParentSessionId === 'string'
    ? data.embeddedParentSessionId.trim()
    : ''
  return parentSessionId.length > 0 ? parentSessionId : null
}

// Generic cross-record keepalive: any session may declare `data.linkedSessionId` to have its own
// touch()es refresh another store record (e.g. a Learn integration entry mapping keyed off this
// live session, so the mapping stays alive for as long as anyone is actually connected to it,
// independent of whatever external polling cadence would otherwise refresh it).
function getLinkedSessionId(session: SessionRecord | SessionLike | null | undefined): string | null {
  const data = ensurePlainObject(session?.data)
  const linkedSessionId = typeof data.linkedSessionId === 'string' ? data.linkedSessionId.trim() : ''
  return linkedSessionId.length > 0 ? linkedSessionId : null
}

function toSessionRecord(session: SessionLike): SessionRecord {
  const record: SessionRecord = {
    ...session,
    id: String(session.id),
    type: typeof session.type === 'string' ? session.type : undefined,
    created: typeof session.created === 'number' ? session.created : Date.now(),
    lastActivity: typeof session.lastActivity === 'number' ? session.lastActivity : undefined,
    data: ensurePlainObject(session.data),
  }
  if (typeof session.created !== 'number') legacyCreatedSessions.add(record)
  return record
}

export interface SessionStore extends SharedSessionStore<Record<string, unknown>> {
  get(id: string): Promise<SessionRecord | null>
  // Like get, but a backend read failure propagates instead of being mapped to
  // `null` (indistinguishable from "no such session"). Optional: only the
  // Valkey-backed store can fail a read.
  getStrict?(id: string): Promise<SessionRecord | null>
  set(id: string, session: SessionRecord, ttl?: number | null): Promise<void>
  // Optimistic cross-instance concurrency. `set()` does NOT bump
  // `mutationRevision`, so once a session type routes any of its writes through
  // `updateAtomic`/`compareAndSet`, every writer for that type must do the same:
  // a plain `set()` that lands between an `updateAtomic` read and its
  // compare-and-set carries the same revision the CAS expects and is therefore
  // silently overwritten. `compareAndSet` commits only when the stored
  // `mutationRevision` still equals `expectedMutationRevision`, then stamps
  // `expectedMutationRevision + 1`; `updateAtomic` re-reads strictly and retries
  // a bounded number of times on a revision conflict.
  // `expectedCreated`, when provided, also fails the commit if the stored
  // record's `created` no longer matches - a same-id delete+recreate can reset
  // `mutationRevision` to 0, so the revision check alone has an ABA hole.
  compareAndSet?(id: string, expectedMutationRevision: number, session: SessionRecord, ttl?: number | null, expectedCreated?: number | null): Promise<SessionRecord | null>
  updateAtomic?(id: string, mutate: (session: SessionRecord) => SessionRecord, ttl?: number | null): Promise<SessionRecord | null>
  consumeSessionDataToken?(id: string, field: string, token: string): Promise<SessionRecord | null>
  // Like consumeSessionDataToken, but a backend failure propagates instead of
  // mapping to `null` (indistinguishable from "already consumed / invalid").
  consumeSessionDataTokenStrict?(id: string, field: string, token: string): Promise<SessionRecord | null>
  delete(id: string): Promise<boolean>
  touch(id: string): Promise<boolean>
  refreshSessionExpiry?(id: string, expectedExpiresAt: number, nextExpiresAt: number, ttlMs: number): Promise<SessionRecord | null>
  getAll(): Promise<SessionRecord[]>
  getAllIds(): Promise<string[]>
  cleanup(): void
  close(): Promise<void>
  /**
   * Resolves (when the store supports it) once the subscription is active, and rejects
   * if it could not be made active; `onResubscribed` runs each time it is active again
   * after the subscriber reconnected. See ValkeySessionStore.
   */
  subscribeToBroadcast?(channel: string, handler: (message: unknown) => void, options?: BroadcastSubscribeOptions): void | Promise<void>
  /** Removes a handler added with `subscribeToBroadcast` (same function reference). */
  unsubscribeFromBroadcast?(channel: string, handler: (message: unknown) => void): void
  initializePubSub?(): void
  publishBroadcast?(channel: string, message: Record<string, unknown>): Promise<void>
  /** Like publishBroadcast, but rejects when the publish failed (so the caller can retry). */
  publishBroadcastStrict?(channel: string, message: Record<string, unknown>): Promise<void>
  valkeyStore?: ValkeySessionStore
  cache?: SessionCache<SessionRecord>
  flushCache?(): Promise<void>
  ttlMs?: number
}

interface WsClient {
  sessionId?: string | null
  readyState: number
  send(payload: string): void
}

interface WsServerLike {
  clients: Iterable<WsClient>
}

export { EMBEDDED_CHILD_SESSION_PREFIX }

class InMemorySessionStore implements SessionStore {
  public readonly ttlMs: number
  private readonly store: Record<string, SessionRecord>
  private readonly cleanupInterval: NodeJS.Timeout

  constructor(ttlMs = 60 * 60 * 1000) {
    this.ttlMs = ttlMs
    this.store = Object.create(null) as Record<string, SessionRecord>

    this.cleanupInterval = setInterval(() => this.cleanup(), 60_000)
    this.cleanupInterval.unref?.()
  }

  async get(id: string): Promise<SessionRecord | null> {
    const session = this.store[id]
    if (!session) {
      return null
    }

    normalizeSessionData(session)
    session.lastActivity = Date.now()
    const embeddedParentSessionId = getEmbeddedParentSessionId(session)
    if (embeddedParentSessionId && embeddedParentSessionId !== id) {
      await this.touch(embeddedParentSessionId)
    }
    return session
  }

  async set(id: string, session: SessionRecord): Promise<void> {
    this.store[id] = normalizeSessionData(session)
  }

  async compareAndSet(
    id: string,
    expectedMutationRevision: number,
    session: SessionRecord,
    _ttl: number | null = null,
    expectedCreated: number | null = null,
  ): Promise<SessionRecord | null> {
    const current = this.store[id]
    if (!current || (current.mutationRevision ?? 0) !== expectedMutationRevision) {
      return null
    }
    if (expectedCreated != null && current.created !== expectedCreated) {
      // Same id, revision reset by a delete+recreate: the incarnation this
      // caller read is gone. When the caller has an identity, a replacement
      // with no `created` also fails closed; only a caller that read a legacy
      // unidentified record degrades to revision-only matching.
      return null
    }
    const replacement = normalizeSessionData({
      ...session,
      mutationRevision: expectedMutationRevision + 1,
      lastActivity: Date.now(),
    })
    this.store[id] = replacement
    // Read-modify-write, like get()/consumeSessionDataToken(): keep an embedded
    // child's parent alive across atomic updates that never call get().
    const embeddedParentSessionId = getEmbeddedParentSessionId(replacement)
    if (embeddedParentSessionId && embeddedParentSessionId !== id) {
      await this.touch(embeddedParentSessionId)
    }
    return replacement
  }

  async updateAtomic(
    id: string,
    mutate: (session: SessionRecord) => SessionRecord,
  ): Promise<SessionRecord | null> {
    const current = this.store[id]
    if (!current) return null
    const expectedRevision = current.mutationRevision ?? 0
    const expectedCreated = typeof current.created === 'number' ? current.created : null
    const draft = structuredClone(current)
    return await this.compareAndSet(id, expectedRevision, mutate(draft), null, expectedCreated)
  }

  async consumeSessionDataToken(id: string, field: string, token: string): Promise<SessionRecord | null> {
    const session = consumeSessionDataToken(this.store[id], field, token)
    if (!session) {
      return null
    }

    session.lastActivity = Date.now()
    session.mutationRevision = (session.mutationRevision ?? 0) + 1
    const embeddedParentSessionId = getEmbeddedParentSessionId(session)
    if (embeddedParentSessionId && embeddedParentSessionId !== id) {
      await this.touch(embeddedParentSessionId)
    }
    return normalizeSessionData(session)
  }

  async delete(id: string): Promise<boolean> {
    const existed = Boolean(this.store[id])
    delete this.store[id]
    return existed
  }

  async touch(id: string): Promise<boolean> {
    const session = this.store[id]
    if (!session) {
      return false
    }

    session.lastActivity = Date.now()
    const linkedSessionId = getLinkedSessionId(session)
    if (linkedSessionId && linkedSessionId !== id) {
      this.touchDirect(linkedSessionId)
    }
    return true
  }

  private touchDirect(id: string): boolean {
    const session = this.store[id]
    if (!session) {
      return false
    }

    session.lastActivity = Date.now()
    return true
  }

  async refreshSessionExpiry(id: string, expectedExpiresAt: number, nextExpiresAt: number, _ttlMs: number): Promise<SessionRecord | null> {
    const session = this.store[id]
    if (!session || session.data.expiresAt !== expectedExpiresAt) return null
    session.data = { ...session.data, expiresAt: nextExpiresAt }
    session.mutationRevision = (session.mutationRevision ?? 0) + 1
    session.lastActivity = Date.now()
    const refreshed = normalizeSessionData(session)
    const embeddedParentSessionId = getEmbeddedParentSessionId(refreshed)
    if (embeddedParentSessionId && embeddedParentSessionId !== id) {
      await this.touch(embeddedParentSessionId)
    }
    return refreshed
  }

  async getAll(): Promise<SessionRecord[]> {
    return Object.values(this.store).map((session) => normalizeSessionData(session))
  }

  async getAllIds(): Promise<string[]> {
    return Object.keys(this.store)
  }

  cleanup(): void {
    const now = Date.now()
    for (const id in this.store) {
      if (now - (this.store[id]?.lastActivity ?? 0) > this.ttlMs) {
        delete this.store[id]
      }
    }
  }

  async close(): Promise<void> {
    clearInterval(this.cleanupInterval)
  }

  subscribeToBroadcast(): void {}
  unsubscribeFromBroadcast(): void {}
  initializePubSub(): void {}
  async publishBroadcast(): Promise<void> {}
  async publishBroadcastStrict(): Promise<void> {}
}

export function createSessionStore(valkeyUrl: string | null = null, ttlMs = 60 * 60 * 1000, providedValkeyStore: ValkeySessionStore | null = null): SessionStore {
  if (!valkeyUrl && !providedValkeyStore) {
    console.info(JSON.stringify({
      component: 'session-store',
      event: 'store-selected',
      store: 'in-memory',
      reason: 'valkey-url-not-configured',
    }))
    return new InMemorySessionStore(ttlMs)
  }

  console.info(JSON.stringify({
    component: 'session-store',
    event: 'store-selected',
    store: 'valkey',
    cacheEnabled: true,
  }))
  const valkeyStore = providedValkeyStore ?? new ValkeySessionStore(valkeyUrl!, { ttlMs })
  const linkedSessionRevalidatedAt = new Map<string, number>()
  // `toSessionRecord` supplies a current timestamp for pre-migration records
  // without `created`. Track those strict-read objects so updateAtomic does not
  // mistake that synthetic value for a stored incarnation identity.
  const strictReadLegacyCreated = new WeakSet<SessionRecord>()
  const LINKED_SESSION_REVALIDATION_MS = 5_000
  const MAX_LINKED_SESSION_REVALIDATIONS = 1_000
  const recordLinkedSessionRevalidation = (id: string, timestamp: number): void => {
    linkedSessionRevalidatedAt.delete(id)
    linkedSessionRevalidatedAt.set(id, timestamp)
    while (linkedSessionRevalidatedAt.size > MAX_LINKED_SESSION_REVALIDATIONS) {
      const oldestId = linkedSessionRevalidatedAt.keys().next().value
      if (oldestId === undefined) break
      linkedSessionRevalidatedAt.delete(oldestId)
    }
  }
  const pruneLinkedSessionRevalidations = (): void => {
    for (const id of linkedSessionRevalidatedAt.keys()) {
      if (!cache.has(id)) linkedSessionRevalidatedAt.delete(id)
    }
  }
  // Tiebreak for `SessionCache.replaceStaleFill` when the write generation moved
  // during a fill's await: publish only for the *same* incarnation (equal
  // `created`) at a strictly greater `mutationRevision`, which is monotonic.
  // Equal revisions are not enough: plain whole-record `set()` writers retain
  // the revision, so an equal-revision result that raced one may be stale.
  // `created` is
  // a node-local `Date.now()` from whichever instance created the id, so it is
  // NOT ordered across incarnations (a replacement minted on a peer with a
  // lagging clock can carry a *smaller* value) - a cross-incarnation fill that
  // raced a concurrent write is dropped rather than guessed at.
  const cacheEntrySupersedes = (incoming: SessionRecord, cached: SessionRecord): boolean => {
    const incomingCreated = typeof incoming.created === 'number' ? incoming.created : null
    const cachedCreated = typeof cached.created === 'number' ? cached.created : null
    if (incomingCreated == null || cachedCreated == null || incomingCreated !== cachedCreated) {
      return false
    }
    const incomingRevision = typeof incoming.mutationRevision === 'number' ? incoming.mutationRevision : 0
    const cachedRevision = typeof cached.mutationRevision === 'number' ? cached.mutationRevision : 0
    return incomingRevision > cachedRevision
  }
  const cache = new SessionCache<SessionRecord>({
    ttlMs: 30_000,
    maxSize: 1000,
    touchFn: async (id) => {
      await valkeyStore.touch(id)
    },
    supersedes: cacheEntrySupersedes,
  })

  const get = async (id: string): Promise<SessionRecord | null> => {
    const session = await cache.get(id, async (sessionId: string) => {
      const loaded = await valkeyStore.get(sessionId)
      return loaded ? toSessionRecord(loaded) : null
    })
    const normalizedSession = normalizeSessionData(session)
    const embeddedParentSessionId = getEmbeddedParentSessionId(normalizedSession)
    if (embeddedParentSessionId && embeddedParentSessionId !== id) {
      await touch(embeddedParentSessionId)
    }
    return normalizedSession
  }

  const loadSessionRecord = async (id: string): Promise<SessionRecord | null> => {
    const loaded = await valkeyStore.get(id)
    return loaded ? normalizeSessionData(toSessionRecord(loaded)) : null
  }

  const getStrict = async (id: string): Promise<SessionRecord | null> => {
    // Bypass the cache-miss loader (whose valkey read swallows failures) and
    // read strictly: a backend outage rejects here so recovery routes can keep
    // it retryable instead of treating a cold-cache blip as "no such session".
    const fillToken = cache.beginFill(id)
    const loaded = await valkeyStore.getStrict(id)
    const normalizedSession = loaded ? normalizeSessionData(toSessionRecord(loaded)) : null
    if (normalizedSession) {
      if (getSessionCreatedIdentity(normalizedSession) == null) {
        strictReadLegacyCreated.add(normalizedSession)
      }
      cache.replaceStaleFill(id, normalizedSession, fillToken)
      const embeddedParentSessionId = getEmbeddedParentSessionId(normalizedSession)
      if (embeddedParentSessionId && embeddedParentSessionId !== id) {
        await touch(embeddedParentSessionId)
      }
    } else {
      // Strict miss: the record is genuinely gone (a backend failure would have
      // rejected above). Drop any cached copy so a later ordinary get() cannot
      // resurrect the deleted session from stale cache, but only when this
      // strict read still owns the cache-fill token. A concurrent commit must
      // not be removed by this late miss.
      cache.invalidateStaleFill(id, fillToken)
    }
    return normalizedSession
  }

  const set = async (id: string, session: SessionRecord, ttl: number | null = null): Promise<void> => {
    const normalized = normalizeSessionData(session)
    await valkeyStore.set(id, normalized, ttl)
    cache.set(id, normalized, false)
  }

  const compareAndSet = async (
    id: string,
    expectedMutationRevision: number,
    session: SessionRecord,
    ttl: number | null = null,
    expectedCreated: number | null = null,
  ): Promise<SessionRecord | null> => {
    cache.invalidate(id)
    const fillToken = cache.beginFill(id)
    // Shape the candidate through the same normalizer as set() before it is
    // persisted; the Valkey CAS script cannot run it.
    const normalizedInput = normalizeSessionData(session)
    const updated = await valkeyStore.compareAndSet(id, expectedMutationRevision, normalizedInput, ttl, expectedCreated)
    if (!updated) return null
    const normalized = normalizeSessionData(toSessionRecord(updated))
    // Publish the commit, but not over an entry a faster follow-up commit (N+2)
    // or a recreated incarnation put here while this CAS was in flight.
    cache.replaceStaleFill(id, normalized, fillToken)
    // Read-modify-write, like getStrict(): refresh an embedded child's parent so
    // it does not expire under a caller that only ever calls updateAtomic.
    const embeddedParentSessionId = getEmbeddedParentSessionId(normalized)
    if (embeddedParentSessionId && embeddedParentSessionId !== id) {
      await touch(embeddedParentSessionId)
    }
    return normalized
  }

  const updateAtomic = async (
    id: string,
    mutate: (session: SessionRecord) => SessionRecord,
    ttl: number | null = null,
  ): Promise<SessionRecord | null> => {
    const maxAttempts = 12
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      let current: SessionRecord | null
      try {
        current = await getStrict(id)
      } catch (err) {
        // The read precedes any write in this attempt, and every earlier attempt's
        // compare-and-set definitely lost, so nothing was committed.
        throw new AtomicUpdateNotCommittedError(`Atomic session update could not read ${id}`, { cause: err })
      }
      if (!current) return null
      const expectedRevision = current.mutationRevision ?? 0
      // Bind the CAS to the incarnation this attempt just read: a same-id
      // delete+recreate that resets the revision to 0 between here and the
      // commit must fail the CAS (-> re-read, not silently overwrite the
      // replacement). Absent on pre-migration records (no `created`).
      const expectedCreated = strictReadLegacyCreated.has(current)
        ? null
        : getSessionCreatedIdentity(current)
      const draft = structuredClone(current)
      const updated = await compareAndSet(id, expectedRevision, mutate(draft), ttl, expectedCreated)
      if (updated) return updated
    }
    throw new AtomicUpdateNotCommittedError(`Atomic session update exhausted retry budget for ${id}`)
  }

  const finalizeConsumedToken = async (
    id: string,
    consumed: SessionLike | null,
    fillToken: number,
  ): Promise<SessionRecord | null> => {
    if (!consumed) {
      return null
    }
    const session = normalizeSessionData(toSessionRecord(consumed))
    cache.replaceStaleFill(id, session, fillToken)
    const embeddedParentSessionId = getEmbeddedParentSessionId(session)
    if (embeddedParentSessionId && embeddedParentSessionId !== id) {
      await touch(embeddedParentSessionId)
    }
    return session
  }

  const consumeSessionDataToken = async (id: string, field: string, token: string): Promise<SessionRecord | null> => {
    cache.invalidate(id)
    const fillToken = cache.beginFill(id)
    return finalizeConsumedToken(id, await valkeyStore.consumeSessionDataToken(id, field, token), fillToken)
  }

  const consumeSessionDataTokenStrict = async (id: string, field: string, token: string): Promise<SessionRecord | null> => {
    // A backend failure rejects here (-> the route's outer catch -> retryable
    // 500) instead of mapping to `null`, which a route treats as a definitive
    // "token invalid / already consumed" 403.
    cache.invalidate(id)
    const fillToken = cache.beginFill(id)
    return finalizeConsumedToken(id, await valkeyStore.consumeSessionDataTokenStrict(id, field, token), fillToken)
  }

  const del = async (id: string): Promise<boolean> => {
    cache.invalidate(id)
    linkedSessionRevalidatedAt.delete(id)
    return await valkeyStore.delete(id)
  }

  const touchDirect = async (id: string): Promise<{ touched: boolean; session: SessionRecord | null; fromCache: boolean }> => {
    const cached = cache.getFresh(id)
    if (cached) {
      cache.touch(id)
      return { touched: true, session: cached, fromCache: true }
    }

    const fillToken = cache.beginFill(id)
    const touched = await valkeyStore.touch(id)
    if (!touched) {
      cache.invalidateStaleFill(id, fillToken)
      return { touched: false, session: null, fromCache: false }
    }

    const session = await loadSessionRecord(id)
    if (session) {
      cache.replaceStaleFill(id, session, fillToken)
    }

    return { touched: true, session, fromCache: false }
  }

  const touch = async (id: string): Promise<boolean> => {
    const { touched, session, fromCache } = await touchDirect(id)
    if (!touched) return false

    // A stop handled by another process may have removed linkedSessionId after this
    // process cached the live session. Revalidate source data on a bounded cadence,
    // separate from high-frequency keepalive touches, before following the link.
    const now = Date.now()
    const shouldRevalidate = fromCache && (now - (linkedSessionRevalidatedAt.get(id) ?? 0) >= LINKED_SESSION_REVALIDATION_MS)
    const revalidateFillToken = shouldRevalidate ? cache.beginFill(id) : null
    const authoritativeSession = shouldRevalidate ? await loadSessionRecord(id) : session
    if (shouldRevalidate) recordLinkedSessionRevalidation(id, now)
    if (shouldRevalidate && !authoritativeSession) {
      cache.invalidateStaleFill(id, revalidateFillToken!)
      linkedSessionRevalidatedAt.delete(id)
      return false
    }
    if (shouldRevalidate && authoritativeSession) {
      cache.replaceStaleFill(id, authoritativeSession, revalidateFillToken!)
    }
    const linkedSessionId = getLinkedSessionId(authoritativeSession)
    if (linkedSessionId && linkedSessionId !== id) {
      await touchDirect(linkedSessionId)
    }

    return true
  }

  const refreshSessionExpiry = async (id: string, expectedExpiresAt: number, nextExpiresAt: number, ttl: number): Promise<SessionRecord | null> => {
    cache.invalidate(id)
    const fillToken = cache.beginFill(id)
    const refreshed = await valkeyStore.refreshSessionExpiry(id, expectedExpiresAt, nextExpiresAt, ttl)
    if (!refreshed) return null
    const session = normalizeSessionData(toSessionRecord(refreshed))
    cache.replaceStaleFill(id, session, fillToken)
    const embeddedParentSessionId = getEmbeddedParentSessionId(session)
    if (embeddedParentSessionId && embeddedParentSessionId !== id) {
      await touch(embeddedParentSessionId)
    }
    return session
  }

  const getAll = async (): Promise<SessionRecord[]> => {
    const all = await valkeyStore.getAll()
    return all.map((session) => normalizeSessionData(toSessionRecord(session)))
  }

  const getAllIds = async (): Promise<string[]> => {
    return await valkeyStore.getAllIds()
  }

  const cleanup = (): void => {
    cache.cleanup()
    pruneLinkedSessionRevalidations()
  }

  const flushCache = async (): Promise<void> => {
    await cache.flushTouches(async (id) => {
      await valkeyStore.touch(id)
    })
  }

  const close = async (): Promise<void> => {
    await cache.shutdown(async (id) => {
      await valkeyStore.touch(id)
    })
    await valkeyStore.close()
    linkedSessionRevalidatedAt.clear()
  }

  // Handlers are passed through unchanged so `unsubscribeFromBroadcast` can match them.
  const subscribeToBroadcast = (
    channel: string,
    handler: (message: unknown) => void,
    options?: BroadcastSubscribeOptions,
  ): Promise<void> => valkeyStore.subscribeToBroadcast(channel, handler, options)

  const unsubscribeFromBroadcast = (channel: string, handler: (message: unknown) => void): void => {
    valkeyStore.unsubscribeFromBroadcast(channel, handler)
  }

  const initializePubSub = (): void => {
    valkeyStore.initializePubSub()
  }

  const publishBroadcastStrict = async (channel: string, message: Record<string, unknown>): Promise<void> => {
    await valkeyStore.publishBroadcastStrict(channel, message)
  }

  const publishBroadcast = async (channel: string, message: Record<string, unknown>): Promise<void> => {
    await valkeyStore.publishBroadcast(channel, message)
  }

  return {
    valkeyStore,
    cache,
    get,
    getStrict,
    set,
    compareAndSet,
    updateAtomic,
    consumeSessionDataToken,
    consumeSessionDataTokenStrict,
    delete: del,
    touch,
    refreshSessionExpiry,
    getAll,
    getAllIds,
    cleanup,
    flushCache,
    close,
    subscribeToBroadcast,
    unsubscribeFromBroadcast,
    initializePubSub,
    publishBroadcast,
    publishBroadcastStrict,
  }
}

export async function generateHexId(store: Pick<SessionStore, 'get'>, length = 5): Promise<string> {
  let attempts = 0
  let len = length

  while (true) {
    const bytes = randomBytes(Math.ceil(len / 2))
    const id = bytes.toString('hex').slice(0, len)

    const existing = await store.get(id)
    if (!existing) {
      return id
    }

    attempts += 1
    if (attempts > 5) {
      len += 1
    }
  }
}

export async function createSession(
  store: Pick<SessionStore, 'get' | 'set'>,
  { data = {} }: { data?: Record<string, unknown> } = {},
): Promise<SessionRecord> {
  const id = await generateHexId(store)
  const now = Date.now()
  const session = normalizeSessionData({ id, created: now, lastActivity: now, data })
  await store.set(id, session)
  return session
}

/**
 * Decides whether a live-session entry request comes from a participant the
 * session already knows, so the shared entry flow may skip the waiting-room UI.
 *
 * Either credential is sufficient:
 * - an accepted waiting-room handoff cookie that has not yet been claimed by the
 *   activity (one-shot, revoked by activities on registration), or
 * - an unexpired participant activity capability cookie, which activities issue
 *   when they register the participant. Without this second case a returning
 *   participant (page refresh, or a SyncDeck embedded iframe remounting after the
 *   student navigates away and back) is sent through the waiting room again and
 *   re-enters under a brand-new participant id.
 */
export function isReturningSessionEntryParticipant(
  session: Pick<SessionRecord, 'data'>,
  sessionId: string,
  cookies: Record<string, unknown> | undefined,
): boolean {
  if (resolveAcceptedEntryParticipantToken(session, cookies?.[getSessionParticipantCookieName(sessionId)])) {
    return true
  }
  const principal = resolveActivityPrincipalFromCookies(session, sessionId, 'participant', cookies)
  return typeof principal?.subjectId === 'string' && principal.subjectId.length > 0
}

function setNoStore(response: ResponseLike): void {
  response.set?.('Cache-Control', 'no-store')
}

export function setupSessionRoutes(app: {
  get(path: string, handler: (req: { params: { sessionId: string }; cookies?: Record<string, unknown> }, res: ResponseLike) => void | Promise<void>): void
  post(path: string, handler: (req: { params: { sessionId: string }; body?: unknown }, res: ResponseLike) => void | Promise<void>): void
  delete(path: string, handler: (req: { params: { sessionId: string } }, res: ResponseLike) => void | Promise<void>): void
}, sessions: SessionStore, wss: WsServerLike | null = null): void {
  app.get('/api/session/:sessionId/entry', async (req, res) => {
    setNoStore(res)
    const { sessionId } = req.params
    const session = await sessions.get(sessionId)
    if (!session) {
      res.status(404).json({ error: 'invalid session' })
      return
    }

    const activityName = typeof session.type === 'string' ? session.type : ''
    const waitingRoomFieldCount = activityName ? getActivityWaitingRoomFieldCount(activityName) : 0
    const participantAuthenticated = isReturningSessionEntryParticipant(session, sessionId, req.cookies)
    const payload = {
      ...buildSessionEntryStatus({
        sessionId,
        activityName,
        waitingRoomFieldCount,
        resolvedRole: 'student',
        entryOutcome: 'join-live',
      }),
      ...(participantAuthenticated ? { participantAuthenticated: true } : {}),
    } satisfies SessionEntryStatus & Record<string, unknown>
    res.json(payload)
  })

  app.get('/api/session/:sessionId', async (req, res) => {
    const { sessionId } = req.params
    const session = await sessions.get(sessionId)
    if (!session) {
      res.status(404).json({ error: 'invalid session' })
      return
    }
    res.json({ session })
  })

  app.get('/api/session/:sessionId/embedded-launch', async (req, res) => {
    setNoStore(res)
    const { sessionId } = req.params
    if (!sessionId.startsWith(EMBEDDED_CHILD_SESSION_PREFIX)) {
      res.status(403).json({ error: 'embedded launch is only available for embedded child sessions' })
      return
    }

    const session = await sessions.get(sessionId)
    if (!session) {
      res.status(404).json({ error: 'invalid session' })
      return
    }

    const sessionData = ensurePlainObject(session.data)
    const embeddedLaunch = sessionData?.embeddedLaunch
    const embeddedLaunchRecord = embeddedLaunch != null && typeof embeddedLaunch === 'object' && !Array.isArray(embeddedLaunch)
      ? embeddedLaunch as Record<string, unknown>
      : null
    const selectedOptions = embeddedLaunchRecord?.selectedOptions
    const selectedOptionsRecord = selectedOptions != null && typeof selectedOptions === 'object' && !Array.isArray(selectedOptions)
      ? selectedOptions as Record<string, unknown>
      : null

    res.json({
      embeddedLaunch: {
        selectedOptions: selectedOptionsRecord,
      },
    })
  })

  app.post('/api/session/:sessionId/entry-participant', async (req, res) => {
    setNoStore(res)
    const { sessionId } = req.params
    // Whole-session read-modify-write: serialize with the session's other writers.
    await withSessionWriteLock(sessionId, async () => {
      const session = await sessions.get(sessionId)
      if (!session) {
        res.status(404).json({ error: 'invalid session' })
        return
      }

      try {
        const body = req.body != null && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {}
        const { token, values } = storeSessionEntryParticipant(session, body.values)
        await sessions.set(sessionId, session)
        res.json({ entryParticipantToken: token, values })
      } catch (error) {
        if (error instanceof SessionEntryParticipantStoreError) {
          res.status(error.statusCode).json({ error: error.message })
          return
        }
        console.error('Error storing session entry participant:', { sessionId, error })
        res.status(500).json({ error: 'internal server error' })
      }
    })
  })

  app.post('/api/session/:sessionId/entry-participant/consume', async (req, res) => {
    setNoStore(res)
    const { sessionId } = req.params as { sessionId: string }
    // Whole-session read-modify-write: serialize with the session's other writers.
    await withSessionWriteLock(sessionId, async () => {
      const session = await sessions.get(sessionId)
      if (!session) {
        res.status(404).json({ error: 'invalid session' })
        return
      }

      try {
        const body = req.body != null && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {}
        const token = typeof body.token === 'string' ? body.token : ''
        const values = consumeSessionEntryParticipant(session, token)
        if (!values) {
          res.status(404).json({ error: 'entry participant not found' })
          return
        }

        const acceptedParticipant = acceptEntryParticipant(session, values)
        const participantToken = acceptedParticipant
          ? issueAcceptedEntryParticipantToken(session, acceptedParticipant.participantId)
          : null
        await sessions.set(sessionId, session)
        if (participantToken) {
          res.cookie?.(getSessionParticipantCookieName(sessionId), participantToken, {
            httpOnly: true,
            sameSite: 'lax',
            secure: process.env.NODE_ENV === 'production',
            path: '/',
          })
        }
        res.json({ values })
      } catch (error) {
        console.error('Error consuming session entry participant:', { sessionId, error })
        res.status(500).json({ error: 'internal server error' })
      }
    })
  })

  app.delete('/api/session/:sessionId', async (req, res) => {
    const { sessionId } = req.params
    const session = await sessions.get(sessionId)
    if (!session) {
      res.status(404).json({ error: 'invalid session' })
      return
    }

    if (sessionId.startsWith(EMBEDDED_CHILD_SESSION_PREFIX)) {
      res.status(403).json({ error: 'embedded child sessions must be ended by the parent session' })
      return
    }

    if (sessions.publishBroadcast) {
      await sessions.publishBroadcast('session-ended', { sessionId })
    } else if (wss) {
      for (const client of wss.clients) {
        if (typeof client.sessionId !== 'undefined' && client.sessionId === sessionId && client.readyState === 1) {
          client.send(JSON.stringify({ type: 'session-ended' }))
        }
      }
    }

    const hash = await findHashBySessionId(sessionId)
    if (hash) {
      await resetPersistentSession(hash)
    }

    await sessions.delete(sessionId)
    res.json({ success: true, deleted: sessionId })
  })
}

interface ResponseLike {
  status(code: number): ResponseLike
  set?(field: string, value: string): ResponseLike
  cookie?(name: string, value: string, options: Record<string, unknown>): ResponseLike
  json(payload: Record<string, unknown>): void
}
