# Resonance Session Write Lock

Branch: `fix/resonance-concurrent-session-writes`

## Problem

When a SyncDeck class moves to a Resonance slide, every student's child page calls the shared
`entry-participant/consume` route and `POST /api/resonance/:sessionId/register-student` at about
the same moment. SyncDeck's embedded `entry` and `auto-activate` routes also write the child
session during that burst. Each of these writers reads the whole session, changes a copy, and
writes the whole record back with a plain `sessions.set()`. Overlapping writers overwrite each
other. In a reproduction, ten concurrent registrations all returned 200 with a capability cookie,
but only one student was stored. The others then get 403 from `GET /state`, which the student UI
shows as "Could not load session state".

This is the Resonance part of #313 (project-wide atomic session mutation).

## Contract

- Owner: `server/core/sessionWriteLock.ts` (`withSessionWriteLock`, `isSessionWriteLockHeld`).
  It is activity-agnostic and keyed by session id.
- Invariant: every writer of a Resonance session, including SyncDeck's writes to Resonance child
  sessions and the shared entry/capability routes, runs its whole read-modify-write span inside
  `withSessionWriteLock(sessionId, ...)`. Within one process, no two such spans for the same id
  overlap, so each span reads the result of every earlier committed span.
- Reentrancy: a span that already holds the lock for an id (tracked with `AsyncLocalStorage`) runs
  nested work for that id immediately. A held-lock token is marked inactive on release, so a timer
  or detached promise started inside a span does not inherit the lock after the span ends.
- `loadResonanceSession` may write (deadline expiry, self-paced persistence). When it must write
  and its caller does not hold the lock, it takes the lock and reloads, so the write is based on a
  read made under the lock.
- Failure behavior: a rejected span releases the lock and its rejection propagates to the caller
  unchanged; queued spans continue. The lock is process-local. A multi-instance deployment still
  needs the `updateAtomic` migration in #313; `DEPLOYMENT.md` already keeps Resonance to one
  instance.

## Checklist

- [x] Reproduce the lost update with concurrent `register-student` calls.
- [x] Inventory writers that can target a Resonance session.
- [x] Add `server/core/sessionWriteLock.ts` with tests (serialization, reentrancy, released-token
      timers, rejection, independent ids, map cleanup).
- [x] Lock every mutating Resonance REST route and WebSocket message span; lock the write path of
      `loadResonanceSession`.
- [x] Lock the shared `entry-participant` and `consume` routes and the manager-capability issuance.
- [x] Lock SyncDeck's child-session writers: embedded start broadcast, socket replay, start-route
      child token writes, participant return, embedded `entry`, `auto-activate` (the embedded
      manager-capability fallback is unreachable; see Notes).
- [x] Concurrency regression tests: a class registering at once; registrations with a concurrent
      submission; an embedded `entry` burst; a shared `consume` burst. Each fails with the lock
      disabled.
- [x] Update `ARCHITECTURE.md` and `.agent/knowledge/data-contracts.md`; note progress on #313.
- [x] `npm test` and `npm run test:e2e` pass.

## Notes

- `loadResonanceSession`'s deadline task takes the lock before reading, since its purpose is to
  write; other callers reload under the lock only when a write is needed.
- Not covered: session deletes, and Video Sync's separate `withSessionMutation` lock (SyncDeck's
  writes to Video Sync children do not serialize with it). Both belong to #313.
- SyncDeck's embedded-manager-capability `no-atomic-store` fallback writes a session read by the
  token consume; it is unreachable with the shipped stores, which both implement `updateAtomic`.

## Review round 1 (CodeRabbit)

- [x] Deadline timer armed inside a locked span inherited the held lock and could run while the
      span was still active. Added `detachFromSessionWriteLocks` and wrapped the deadline timer
      callback; lock tests and a Resonance regression fire the timer inside a held span.
- [x] Participant-return rollback restored whole child snapshots, erasing later commits. It now
      re-adds only the revoked records to the current child under the lock
      (`restoreRevokedChildParticipantRecords`, decision table plus route regression).

## Review round 2 (Copilot)

- [x] Rollback could restore an old auth token next to a newer acceptance, reviving a replaced
      credential. Compensation is now all-or-nothing: it restores only when the child holds no
      record for the participant.
- [x] Embedded manager token consumption ran outside the lock, so a stale child writer could
      write the consumed token back. Both exchanges now consume under the lock (the capability
      exchange consumes and issues in one span); overlap regressions for both routes.

## Review round 3 (Copilot) and root-cause analysis

Rule 16 applies: three rounds flagged the participant-return rollback (whole-snapshot restore,
stale token next to a newer acceptance, credentials revived after a completed registration).

- Root cause: the rollback re-granted credentials, and no writer can tell from the child's
  current state whether the participant replaced or consumed them since. Registration removes the
  same records the revocation removes, so "no record" does not mean "unchanged". Each patch
  narrowed the restore condition without fixing that.
- Decision (user): fail closed. The rollback and `restoreRevokedChildParticipantRecords` are
  removed. A failure partway leaves revoked children revoked and the parent unchanged; the
  instructor's retry completes the return, since revocation is idempotent. Contract updated in
  `ARCHITECTURE.md` and `data-contracts.md`.
- [x] Remove the rollback and its helper; route test covers fail-closed then retry, with a
      concurrent child change kept.
- [x] Queued WebSocket messages ran after their socket closed (for example on capability expiry).
      The message span now drops a closed socket's message after acquiring the lock and after
      the session load; regression fails without the check.

## Review round 4 (CodeRabbit)

- [x] A failed participant return left the participant's sockets open on children whose
      revocation had persisted. The failure path now closes them; the failed child and the parent
      keep theirs until the retry. The fail-closed route test asserts which sockets close.
