import { AsyncLocalStorage } from 'node:async_hooks'

/**
 * Process-local, per-session write lock for whole-session read-modify-write spans.
 *
 * Session stores write whole records, so two handlers that each read a session,
 * change a copy and `set()` it back can overwrite each other's change. Every
 * writer of a session type protected by this lock runs its read-modify-write span
 * inside `withSessionWriteLock(sessionId, ...)`; spans for the same id run one at a
 * time, in call order, so each reads the result of the previous one.
 *
 * The lock is reentrant within one async call chain: nested work for an id the
 * chain already holds runs immediately instead of deadlocking. A held lock is a
 * token that is deactivated on release, so a timer or detached promise started
 * inside a span (which inherits the async context) does not keep holding the lock
 * after the span ends.
 *
 * This only serializes writers inside one process. Cross-instance safety needs the
 * `updateAtomic` migration tracked in #313.
 */
interface HeldSessionWriteLock {
  readonly sessionId: string
  active: boolean
}

const heldLocks = new AsyncLocalStorage<readonly HeldSessionWriteLock[]>()
const queueTailsBySessionId = new Map<string, Promise<void>>()

/** True when the current async call chain holds the write lock for `sessionId`. */
export function isSessionWriteLockHeld(sessionId: string): boolean {
  return (heldLocks.getStore() ?? []).some((held) => held.active && held.sessionId === sessionId)
}

/**
 * Runs `span` while holding the write lock for `sessionId`, waiting for earlier
 * spans for the same id to settle first. A rejection from `span` releases the lock
 * and propagates to the caller unchanged.
 */
export async function withSessionWriteLock<T>(sessionId: string, span: () => Promise<T>): Promise<T> {
  if (isSessionWriteLockHeld(sessionId)) {
    return await span()
  }

  const previousTail = queueTailsBySessionId.get(sessionId) ?? Promise.resolve()
  let release!: () => void
  const released = new Promise<void>((resolve) => {
    release = resolve
  })
  const tail = previousTail.then(() => released)
  queueTailsBySessionId.set(sessionId, tail)

  await previousTail
  const held: HeldSessionWriteLock = { sessionId, active: true }
  const stillHeld = (heldLocks.getStore() ?? []).filter((entry) => entry.active)
  try {
    return await heldLocks.run([...stillHeld, held], span)
  } finally {
    held.active = false
    release()
    if (queueTailsBySessionId.get(sessionId) === tail) {
      queueTailsBySessionId.delete(sessionId)
    }
  }
}

/** Number of session ids with a held or queued write lock. For tests. */
export function getActiveSessionWriteLockCount(): number {
  return queueTailsBySessionId.size
}
