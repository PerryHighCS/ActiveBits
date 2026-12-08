# ActiveBits Architecture

## Overview

ActiveBits is a modular, activity-based learning platform designed for classroom use. The architecture is organized around self-contained activities that can be easily added, removed, or modified.

## Directory Structure

```
ActiveBits/
├── activities/                      # Co-located activities (auto-discovered)
│   ├── raffle/
│   │   ├── activity.config.ts       # Metadata + client/server entry pointers
│   │   ├── client/                  # Manager/Student components and assets
│   │   └── server/                  # API/WebSocket routes and data
│   ├── syncdeck/
│   │   ├── dev-presentations/       # Optional dev-only sample decks, served locally only
│   │   ├── buzz/                            # Agilix Buzz custom questions (own workspace, see buzz/README.md)
├── client/
│   │   └── server/
│   ├── resonance/
│   │   ├── activity.config.ts
│   │   ├── client/
│   │   └── server/
│   ├── www-sim/
│   │   ├── activity.config.ts
│   │   ├── client/
│   │   └── server/
│   ├── java-string-practice/
│   │   ├── activity.config.ts
│   │   ├── client/
│   │   └── server/
│   └  ...
├── client/
│   └── src/
│       ├── activities/              # Loader that imports from /activities configs
│       ├── components/              # Shared UI and common components
│       └── App.tsx                  # Main app component
└── server/
    ├── activities/                  # Activity discovery/registry loader
    ├── core/                        # Core server modules
    └── server.ts                    # Main TypeScript server entry point
```

## User Flow

### Teacher Flow - Temporary Sessions
1. Navigate to `/manage`
2. Click a button to create a new activity session
3. System creates session and redirects to `/manage/{activity-id}/{session-id}`
4. Teacher shares the session ID with students
5. Teacher manages the activity from the manager view
6. Additional instructors can use `Teacher Join` on `/` with the session ID plus teacher code to recover the live manage view

For Learn-managed SyncDeck resources, a substitute teacher can use a time-bounded,
signed ActiveBits capability URL. ActiveBits verifies the capability, starts or reuses
the resource's instructor session, establishes its httpOnly recovery state, and redirects
to the normal SyncDeck manager route without retaining the capability in the final URL.

Teachers can also open `/launch/{activity-id}` to start the same temporary-session flow
from a URL-addressable launcher. The default launcher page requires a button click before
creating a session. Adding `?start=1` lets trusted instructor-authored links, such as links
inside a SyncDeck presentation, create the session from the ActiveBits client page and
redirect to `/manage/{activity-id}/{session-id}`. The GET route itself does not create a
session.

### Teacher Flow - Persistent Sessions
1. Navigate to `/manage`
2. Click "Make Permanent Link" for any activity
3. System creates a persistent session with HMAC-authenticated hash
4. Teacher creates a teacher code stored in httpOnly cookie
5. Permanent link is saved to teacher's session list
6. Teacher can access the session at any time via their link ( `/activity/{activityName}/{hash}` )
7. Auto-authentication using teacher code cookie
8. Download CSV backup of all permanent links
9. For `solo-allowed` links with no active live session, the waiting room remains visible so students can choose solo mode and instructors without a remembered cookie can still enter the teacher code to start a new live session
10. Once a live session is active, instructors without the original permalink can still rejoin from `/` because `Teacher Join` resolves the live session ID back to the persistent-session teacher auth for that activity

### Student Flow
1. Receive session ID or permanent link from teacher
2. Navigate to `/{session-id}` or enter ID at `/` or use permanent link ( `/activity/{activityName}/{hash}` )
3. System fetches session data and determines activity type
4. In waiting rooms, the entered `displayName` is remembered in a same-site, one-year browser cookie and used as the default on later visits; no participant IDs, credentials, or other waiting-room fields are stored there. After the server accepts an entry participant, it issues a separate opaque, httpOnly session-scoped token so activity APIs can resolve that participant server-side without trusting a client-supplied ID.
5. Student is shown the appropriate activity component
6. Student interacts with the activity

For live MobCode sessions, the instructor workspace remains `groups.default`. Newly initialized sessions broadcast instructor changes by default unless they begin with Try it enabled. When the instructor enables Try it, MobCode creates one private, server-backed workspace per accepted waiting-room participant from an explicit starter snapshot. The instructor controls whether their code is broadcast live or students keep the last published version. Student responses are participant-scoped and never include peer names or files; instructors may inspect named workspaces and publish one anonymous shared copy that they can edit and broadcast to the class in real time.

### Session Lifecycle
- **Temporary sessions**: Created on-demand, expire after inactivity
- **Linked-session keepalive**: A session may refresh one directly linked session on genuine activity; the relationship is deliberately single-hop to keep cycles safe. Activity session normalizers must preserve this generic field. An active Learn entry relies on this store-backed lifetime rather than a separate logical-expiry gate, and its link is cleared when that entry stops or activation rolls back.
- **Persistent sessions**: Permanent URLs that create on-demand sessions and allow both teacher and student to enter
- **Session termination**: Teacher can end any session, broadcasting to all connected students
- **WebSocket notifications**: Students automatically redirected when session ends

### Atomic Session Mutation

`SessionStore.updateAtomic(...)` is the shared optimistic-concurrency boundary for
read/modify/write operations that must survive horizontal scaling. In-memory
sessions replace a cloned snapshot under the current mutation revision; Valkey
sessions use an atomic compare-and-set script and bounded retries. The compare
also pins the session **incarnation** (`created`): a same-id delete+recreate
resets `mutationRevision` to `0`, so the revision check alone has an ABA hole -
the CAS additionally refuses to commit when the stored record's `created` no
longer matches the one the attempt read, and `updateAtomic` re-reads instead of
overwriting the replacement. Activity code must use this primitive when a write
based on a session snapshot could otherwise overwrite unrelated state committed
by another server instance.

Failures are classified for callers that retry. `updateAtomic` throws
`AtomicUpdateNotCommittedError` only when nothing was written: every
compare-and-set lost (retry budget exhausted), or the read before a write failed.
That is safe to retry by re-running the mutation. Any other error (for example a
failed compare-and-set call whose reply was lost) is ambiguous: the write may have
committed. A caller must not re-run a non-idempotent mutation after it, and should
report an unknown outcome instead.

When a caller supplies the incarnation it read, compare-and-set requires the
stored record to contain that exact `created` value. A missing stored identity
fails closed like a mismatch; revision-only compatibility applies only when the
caller itself read a legacy record without an incarnation.

The in-process read cache is guarded the same way, without comparing node-local
wall clocks. `SessionCache` stamps each id's write generation from one cache-wide monotonic
counter, advanced on every set / invalidate / eviction / expiry / clear; an async fill
(cache-miss load, strict read, CAS result, finalizer, keepalive revalidation)
claims a fresh per-id value before its await (so a later-started fill supersedes it)
and only publishes when it is unchanged,
or when a same-incarnation `mutationRevision` is strictly newer than the cached
revision. Equal revisions cannot prove freshness because legacy/plain whole-record
writes retain their revision. The per-id map is prunable at any time - a missing entry reads back as the
current counter, always ahead of any captured token. A result that raced
behind a newer commit, a stalled read of an incarnation that was since recreated,
or a strict read that completes after a `delete` therefore cannot roll `get()`
back - or resurrect a deleted session - for the cache TTL.

Within one process, `withSessionWriteLock(sessionId, span)` in
`server/core/sessionWriteLock.ts` serializes whole-session read/modify/write spans
for session types that still write with a plain `set()`. Spans for one id run one
at a time in call order, so each reads the result of the previous one. The lock is
reentrant within one async call chain (tracked with `AsyncLocalStorage`), and a
held-lock token is deactivated on release, so a timer started inside a span does
not keep the lock after the span ends. While the span is still running, detached
work it started (a timer, an unawaited promise) would inherit the held lock and
skip the queue, so a detached writer's entry point must be wrapped in
`detachFromSessionWriteLocks`; the Resonance deadline timer is. A queued WebSocket
message is dropped if its socket closed while it waited for the lock, since a
closed socket is no longer authorized. Credential revocation fails closed: no
write may restore revoked credentials, because the writer cannot tell whether
the participant replaced or consumed them since. SyncDeck's participant return
leaves already-revoked children revoked when a later write fails, closes the
participant's sockets on those children, and the instructor's retry completes it. Every writer of a Resonance session runs its span inside this
lock: Resonance's mutating REST routes and WebSocket message handling, the write
path of `loadResonanceSession` (deadline expiry and self-paced persistence, which
reloads under the lock when its caller does not hold it), the shared
`/api/session/:sessionId/entry-participant` and `/consume` routes,
manager-capability issuance (`issueManagerCapabilityAtomically`, whose
compare-and-set cannot see a plain `set()` from a writer that read earlier),
SyncDeck's one-time embedded manager token consumption (the passcode exchange
consumes under the lock; the capability exchange consumes and issues in one
locked span, since a writer holding an earlier copy would otherwise write the
consumed token back), and
SyncDeck's writes to embedded child sessions (start broadcast, socket replay,
start-route manager tokens, participant return, embedded `entry`,
`auto-activate`). Without it, a class joining a Resonance slide at once made
concurrent `register-student` writes overwrite each other, and the dropped
students got 403 from `/state`. The lock does not coordinate across instances;
the `updateAtomic` migration in #313 is still required before scaling out.

Video Sync additionally carries a monotonic `playbackRevision` in its public
playback state. Clients order state frames by that revision before considering
wall-clock timestamps, so server clock skew and reordered pub/sub delivery cannot
restore an older instructor command.

Commissioned Ideas uses the same idea for a different problem. Every snapshot and
every mutation response carries `revision` (the committed `mutationRevision`).
Client pending state from a write, such as keyboard focus after a move, the podium
reveal button, or a just-submitted ballot, is released only by a snapshot at or
after that write's revision. Clients drop older snapshots. Across instances, a
writer publishes a data-free invalidation after commit, and each instance re-reads
committed state with `getStrict` before delivering to its own sockets.

Pub/sub subscriptions are not replayed: Valkey drops messages published before a
SUBSCRIBE is confirmed. `subscribeToBroadcast` returns a promise that settles once
the subscription is active (a no-op store settles immediately). It rejects if the
SUBSCRIBE fails, and the channel is then not treated as active, so the next call
subscribes again (the rejection is pre-handled for callers that ignore it). When
the subscriber connection reconnects, ioredis re-subscribes, but messages published
while it was down are lost. The store then re-confirms each channel and calls the
handler's optional `onResubscribed` listener. A failed re-confirmation is retried
with capped backoff while the channel stays registered, and the listeners run only
after it succeeds. `close()` cancels those retries and clears the channel registry
before quitting the connections. `publishBroadcast` is fire-and-forget (it logs
failures). `publishBroadcastStrict` rejects on failure, for callers that must
deliver and will retry. A caller that must not miss an update
re-reads state after the promise settles and in `onResubscribed`. Adding the same
handler twice registers it once. `unsubscribeFromBroadcast` removes one handler (by
reference) and unsubscribes the channel when none remain.

The shared per-session forwarder `createBroadcastSubscriptionHelper`
(`server/core/broadcastUtils.ts`) follows this contract when an activity opts in
with `onActive`. The helper calls `onActive(sessionId)` once the session's
subscription is confirmed and again from `onResubscribed`, so the activity can tell
its local sockets to re-read state. A socket can open, and its client re-read,
before SUBSCRIBE is confirmed. With `onActive`, a failed SUBSCRIBE is retried with
capped backoff while a local socket for the session is open, and otherwise on the
next connection; a retry reuses the session's handler so messages are not forwarded
twice. Synchronous (in-memory) stores never call `onActive`. Without the option the
helper subscribes each session once, as before. Gallery Walk opts in.

## Activity Registration System

### Activity Containment Boundary

- Activities are self-contained by default. Activity-specific logic (validation rules, protocol handling, UI flow, and feature behavior) belongs in `activities/<id>/...`.
- Shared layers (`client/src/components/common`, `client/src/hooks`, shared server routes/core, etc.) should expose generic contracts only and remain activity-agnostic.
- Shared modules must not import activity-specific implementation files.
- If a shared capability is needed, add a generic interface/config contract in shared code and let each activity declare or implement its own behavior through that contract.

### Activity Configuration

Each activity owns a config at `/activities/<id>/activity.config.ts` that declares metadata plus pointers to the client and server entry files. The client auto-discovers these configs (and loads the client entries), and the server auto-discovers them to load route handlers. Adding a new activity only requires dropping a new folder with a config plus the corresponding client/server entry files—no central registry to update.

`activity.config.ts` (metadata + entry pointers):
```typescript
export default {
  id: 'activity-id',            // Unique identifier
  name: 'Display Name',         // Human-readable name
  description: 'Brief description', // Shown in dashboard
  color: 'blue',                // Accent color for activity card
  standaloneEntry: {            // Explicit standalone-entry capabilities
    enabled: false,
    supportsDirectPath: false,  // Supports /solo/:activityId
    supportsPermalink: false,   // Supports standalone-capable permalinks
    showOnHome: false,          // Show in the home-page standalone section
    title: 'Standalone Card Title',
    description: 'Standalone entry description',
  },
  utilities: [                  // Optional: extra utility routes/actions
    {
      id: 'gallery-walk-review-copy',
      label: 'Copy Gallery Walk Review Link',
      action: 'copy-url',
      path: '/util/gallery-walk/viewer',
      description: 'Upload and review feedback that was left for you.',
      surfaces: ['manage'],
      standaloneSessionId: 'solo-gallery-walk',
    },
    {
      id: 'gallery-walk-review-home',
      label: 'Gallery Walk Review',
      action: 'go-to-url',
      path: '/util/gallery-walk/viewer',
      description: 'Upload and review feedback that was left for you.',
      surfaces: ['home'],
      standaloneSessionId: 'solo-gallery-walk',
    },
    {
      id: 'syncdeck-launch-presentation',
      label: 'Launch Presentation',
      action: 'go-to-url',
      path: '/util/syncdeck/launch-presentation',
      renderTarget: 'util',      // optional: render the activity UtilComponent for this utility path
      // omit "surfaces" to keep the route hidden from /manage and /
    },
  ],
  clientRoutes: [                // Optional activity-owned browser routes
    {
      id: 'external-waiting-room',
      path: '/integrations/example/wait',
    },
  ],
  // Optional: shared permanent-link modal options and server-side link generation
  deepLinkOptions: {
    presentationUrl: {
      label: 'Presentation URL',
      type: 'text',
      validator: 'url',
    },
  },
  deepLinkGenerator: {
    endpoint: '/api/my-activity/generate-url',
    mode: 'replace-url', // optional: 'replace-url' | 'append-query'
    expectsSelectedOptions: true, // optional
    preflight: { // optional
      type: 'reveal-sync-ping',
      optionKey: 'presentationUrl',
      timeoutMs: 4000,
    },
  },
  createSessionBootstrap: { // optional: persist create-session response fields for manager entry
    selectedOptionsToSessionData: ['presentationUrl'], // optional selectedOptions keys to hydrate onto live session.data
    sessionStorage: [
      {
        keyPrefix: 'my_activity_student_',
        responseField: 'studentId',
      },
    ],
    historyState: [
      'instructorPasscode',
    ],
  },
  manageDashboard: { // optional shared dashboard hints/capabilities
    customPersistentLinkBuilder: true, // activity-owned persistent-link UI in dashboard modal
  },
  reportEndpoint: '/api/my-activity/:sessionId/report', // optional: activity-owned embedded report download route
  clientEntry: './client/index.ts',  // Component entry (TS/TSX)
  serverEntry: './server/routes.ts', // Server routes
};
```

`createSessionBootstrap` supports two persistence channels:

- `sessionStorage`: Array of `{ keyPrefix, responseField }` entries. Each matching string field from the create-session API response is written to browser sessionStorage using `${keyPrefix}${sessionId}` as the key.
- `historyState`: Array of response field names. Matching fields are attached to React Router navigation state when transitioning from `/manage/:activityId` to `/manage/:activityId/:sessionId`.
- `selectedOptionsToSessionData`: Array of persistent-link `selectedOptions` keys to copy onto top-level live `session.data` when a teacher starts a persistent session from the waiting-room WebSocket. This is intended for values that the live manager/student runtime needs as authoritative session state, such as SyncDeck's `presentationUrl`; other selected options remain available under `session.data.embeddedLaunch.selectedOptions`.

Use `historyState` when the value only needs to survive the immediate in-app navigation and should not be persisted in browser storage. Use `sessionStorage` only for non-sensitive values that should still be recoverable after reloads or later re-entry in the same tab. Instructor passcodes and manager credentials must never be written to Web Storage.

`reportEndpoint` is optional activity metadata for embedded-session reporting. When present, SyncDeck can treat it as the child activity's authoritative download surface during embedded end/report flows instead of hard-coding per-activity routes in shared code.

Embedded activity reports should be delivered as a single self-contained HTML document:

- inline the report data payload in the document itself
- inline any required CSS and JavaScript
- avoid external fonts, CDN assets, or follow-up API calls after download
- support multiple views inside the same file (for example class summary and per-student drill-down)
  rather than emitting separate report files for each perspective

These activity-level reports are building blocks for the higher-level SyncDeck session report.
The parent report should eventually aggregate all embedded activities launched during a session
into one self-contained export with:

- whole-session summary across activities
- activity-by-activity drill-down
- per-student drill-down that can span multiple embedded activities

For the aggregate path, SyncDeck should own the outer report container while activities own
their internal report rendering. The shared type contract should follow this split:

- SyncDeck chooses a report `scope` such as `activity-session`, `student-cross-activity`, or
  `session-summary`
- each child activity contributes structured report data for its child session
- each child activity may contribute generic structured report blocks (`scopeBlocks`,
  `studentScopeBlocks`) that the SyncDeck shell can render offline without understanding the
  child activity's raw session schema
- each activity may optionally provide a `ReportSectionComponent` later if richer client-side
  rendering is needed inside the SyncDeck session-report shell for the requested scope
- SyncDeck aggregates those sections through a parent-session manifest rather than trying to
  understand every activity's raw session schema directly

### Embedded Child Bootstrap

Some parent activities launch other activities as embedded child sessions instead of routing
through the normal dashboard create-session flow. In that case, launch options should be
persisted on the child session itself in a generic bootstrap envelope rather than passed
through activity-specific props.

- Parent launchers store embedded bootstrap metadata on `session.data.embeddedLaunch`.
- The bootstrap payload is activity-agnostic and should include the parent session identity,
  the embedded `instanceKey`, optional slide `location`, and `selectedOptions` for the child activity.
- SyncDeck treats embedded `instanceKey` values as runtime-generated identifiers. Student and
  manager activation should prefer the explicit embedded `location` stored on the parent record
  and broadcast in lifecycle payloads, with instance-key parsing kept only for legacy records.
- Child managers should read that payload through shared bootstrap helpers in the same spirit
  as `createSessionBootstrap` or permalink `selectedOptions`, so reloads and redeploys keep
  the launch intent intact.
- Embedded child lifetime should stay coupled to the parent activity session while the launch
  remains active. In practice, parent-session traffic should refresh launched child-session TTLs,
  and child-session reads should also refresh the recorded parent session so long-running embedded
  work does not get pruned on one side of the relationship.
- Activity-owned session normalizers should also stabilize any runtime session state that the
  embedded manager or student depends on after reload, such as manager auth credentials or
  authoritative “live run” fields. For example, Resonance now normalizes multi-question runs
  with `activeQuestionIds` plus a shared `activeQuestionDeadlineAt`, while still backfilling
  `activeQuestionId` for compatibility with older snapshots.
- Resonance registers students by exchanging a waiting-room identity (or direct name entry) for
  the shared opaque participant capability stored in an httpOnly, session-scoped cookie. Student
  REST projections/mutations and WebSocket admission derive identity from that capability; URL
  and body student IDs are never authority. Live runs use a persisted monotonic revision for
  snapshot ordering and draft/submission admission, while their separate start timestamp remains
  the timing boundary. Timed runs install a server-owned deadline task when loaded or activated so
  persisted drafts are finalized and broadcast without client activity. Draft clients treat a
  WebSocket write as persisted only after the server returns a correlated `resonance:draft-saved`
  acknowledgement; the student component (not the per-question view, which is remounted on every
  stack-tab switch) owns resending each active question's current answer on a short interval until
  acknowledged, and the student snapshot separately carries the viewer's own current-run draft per
  question so a reload or remount can recover it from the server. Client draft transport state is
  one record per question: whether it is unconfirmed, the run revision when it became dirty, the
  current send-attempt token, and whether that attempt needs an immediate retry. Run-specific edit
  sequences remain separately keyed by question and run; abandoning a draft clears the transport
  record without resetting its edit-sequence history.
  Deadline expiry is stated by the server, not inferred: every student snapshot carries
  `activeQuestionDeadlineExpired`, derived from the same clock sample the expiry finalization used,
  and the client discards an unconfirmed local answer at a deadline only when a refreshed snapshot
  reports it (or the run was replaced or ended), never from its own clock or a successful fetch.
  Direct-name registrations without an accepted-participant or capability principal are limited by
  session and trusted-proxy client IP before they mint capability records; a newer same-run draft
  takes precedence over its older confirmed response in instructor progress until submitted.
- The SyncDeck student host mounts an embedded child's iframe only after it has stored that
  student's entry handoff token for the child during the current activation
  (`resolveEmbeddedChildEntryState`). The token comes from a socket start message or replay
  received while the child is active, or from the embedded `entry` route. The child decides at
  load whether to show its join preflight, and a session snapshot can name a new child before
  the socket delivers its token. Without the gate, students on the activity slide could land in
  the child's waiting room. Readiness and recovery failure are dropped when the student leaves
  the child, so each return uses a fresh token. An earlier token may have been pruned, since the
  server keeps only the newest entry tokens per child.
- Embedded instructor iframes receive a short-lived, server-issued manager-entry token only after
  the authenticated parent start response arrives. Credentialed children exchange it atomically for
  the child passcode and replace the iframe URL to remove the attempted token whether the exchange
  succeeds or fails; credentialless
  children still receive the launch token so the parent can mount them through the same recovery
  path, but do not redeem it. This avoids putting instructor credentials in browser storage while
  preventing an iframe bootstrap race or concurrent reuse.
- The initiating SyncDeck manager reconciles a successful embedded-start response into its local
  embedded-activity map immediately. It must not depend solely on the instructor websocket echo:
  the deck can request an activity before that websocket finishes authenticating, and otherwise
  the returned child-manager token would have no iframe to redeem it until a later reload. The
  response `instanceKey` must match the requested embedded instance before any local lifecycle,
  credential-cache, retry, or success state is updated.
- If a credentialed child cannot redeem its one-time token, it sends its child session id (never
  credentials) to the same-origin parent. The parent invalidates its cached token and uses the
  existing authenticated start path to mint a replacement before remounting that iframe. Child
  refresh requests are capped per child session, and parent backfill failures retain their retry
  history so a persistent outage still reaches the recovery UI.
- SyncDeck's warm iframe eviction resets all per-child bootstrap completion, retry, and failure
  markers before a later remount requests a fresh token. Transient embedded-start failures use
  bounded retry, while non-retryable responses surface the manager recovery action immediately.
- Internal embedded-activity iframes delegate `autoplay` and `fullscreen` to support synchronized,
  muted nested media players such as Video Sync without relaxing their sandbox policy.
- Instructor websocket updates are serialized per SyncDeck connection before session persistence, so
  closely spaced reveal/chalkboard commands cannot overwrite one another across storage boundaries.
- Temporary SyncDeck managers receive a server-issued token stored in a bounded, browser-session
  httpOnly recovery cookie when their session is created. After a reload, the manager exchanges
  that opaque token for the in-memory instructor passcode through the same-origin recovery route;
  the server session's sliding TTL remains authoritative and the passcode itself never enters
  browser storage. Persistent SyncDeck links continue to recover through the remembered persistent
  teacher cookie.
- The SyncDeck student host keeps any student boundary it sets itself in step with the instructor.
  Local overlay navigation sends `setState` and then `setStudentBoundary(instructor max)`, which the
  syncdeck-reveal runtime stores as an *explicit* boundary; explicit boundaries are never advanced by
  later instructor `setState` syncs, and remote syncs skip boundary enforcement. The host therefore
  records the position of its own boundary and, on every inbound instructor payload, re-sends it
  before forwarding the instructor `setState` whenever the effective instructor max has moved,
  including to another fragment on the boundary's top slide (`resolveHostLocalBoundaryRefresh`).
  A move down the boundary slide's own vertical stack is not refreshed: the runtime never limits
  those children, and a boundary requested on a vertical child would clear the top-slide fragment
  lock, which no later vertical sync restores. A host boundary carries the exact max position, not the
  end-of-slide form: the runtime keeps the requested top-level fragment as an exact lock on the
  boundary slide, so `f: -1` would hide the fragments the instructor has shown there. The deck must
  run reveal-iframe-sync 2.2.0 or later (`REVEAL_SYNC_PROTOCOL_MIN_VERSION`; older versions are
  logged as incompatible). A student who stepped back with the deck's own controls (keyboard,
  touch) keeps the deck in follow mode: the host sends no boundary. An instructor sync that the
  host holds back, because of that backtrack or because the student is on another vertical child of
  the instructor's stack, is sent as `syncInstructorPosition` instead of being dropped
  (`resolveSuppressedInstructorPositionSync`), on live forwarding and on the post-ready replay. The
  deck records the instructor position, moving its follow-mode boundary, exact fragment lock and
  remembered top-slide fragment, without moving the student, so a student who returns up the stack
  can reach the fragments shown meanwhile. Position syncs never move an explicit boundary, so when an instructor
  release expires on a boundary-free payload (a relayed `setState` past it) and the host does not
  own the deck's boundary, the host retires it (`resolveExpiredInstructorGrantRetirement`): with
  `clearBoundary` when a position sync for that payload follows (a forwarded `setState`, or
  `syncInstructorPosition`), which then captures the follow-mode boundary at the instructor, and
  otherwise with the effective max sent as a tracked host boundary, so the deck never loses its
  forward limit. The forwarding decision is made once per payload, before the boundary steps, and
  reused when forwarding. Payloads that arrive while the deck loads are decided and queued first;
  the queue keeps only the latest boundary command, so a retirement replaces a queued expired
  release, and only the latest `syncInstructorPosition`, so position syncs cannot fill the queue cap
  and push out a queued boundary. All boundary inputs live in one
  record, `StudentBoundaryState` (`instructorGrant` and `hostBoundary`), owned by the student host.
  The effective max is never stored: it is always derived from the last instructor position and the
  grant (`resolveStudentEffectiveMaxPosition`). The grant only changes on payloads that state it, an
  instructor `state`/`ready`/`studentBoundaryChanged` payload with a `studentBoundary` field, a direct
  grant command, or a `clearBoundary`/`syncToInstructor` reset (`resolveInboundInstructorGrant`), and
  it is dropped once the instructor passes it. The instructor position used for these decisions also
  updates from the `indices` of a `studentBoundaryChanged` payload (`resolveInboundInstructorIndices`),
  so a grant change is never judged against a stale position. Boundary-free `setState` relays, chalkboard relays and
  other messages keep it, so neither they nor local overlay navigation can shrink a release ahead of
  the instructor. Tracking stops when any instructor-owned boundary change reaches the iframe:
  a boundary converted from an instructor state payload, a direct `setStudentBoundary`,
  `allowStudentForwardTo` or `clearBoundary` command, or a forwarded `syncToInstructor`. When the presentation iframe
  loads, the tracker is reset to the host boundary still waiting in the pre-ready payload queue, or
  cleared if none is queued (`resolveQueuedHostLocalBoundary`). Without this, a student pulled past
  a stale boundary is snapped back to it on their next local move and loses the forward control.
  After the reloaded deck signals ready, the host replays the latest instructor sync. It restores an
  instructor release that is still in effect from `instructorGrant` (`resolveReplayBoundaryRestore`),
  not from that payload: a boundary-free relay can be the latest payload while the release still
  applies, and the fresh deck would otherwise follow only the instructor and lose the released
  slides. The restored release is instructor-owned, so host boundary tracking stops. The host
  models the deck's explicit boundary from every command it sends (`reduceDeckExplicitBoundary`,
  fed when the host sends a payload, before the pre-ready queue can coalesce it away, and not reset
  on reload): a boundary command sets it, a position sync on its top slide moves the exact fragment
  lock, and a sync down the stack leaves the lock at the instructor's last top-slide fragment, as
  the runtime does, including its default of `-1` for an omitted fragment. When that boundary is on the released slide, the replay restores
  it instead of the stored end-of-slide form. The runtime treats a top-slide student boundary as an
  exact fragment lock and snaps back a student past it, which no later position sync undoes, so the
  bare `f: -1` form would move the student back and change which fragments are open.

`client/index.ts` (components/footer only, lazy-loaded chunk):
```typescript
import ManagerComp from './manager/ManagerComp';
import StudentComp from './student/StudentComp';

export default {
  ManagerComponent: ManagerComp,
  StudentComponent: StudentComp,
  PersistentLinkBuilderComponent: null, // optional: activity-owned permanent-link modal UI
  footerContent: null, // JSX if desired (use .tsx if footerContent includes JSX)
};
```

The loader merges `{...config, ...clientEntry}`; keeping metadata in `activity.config.ts` avoids dueling sources of truth.

Activities that need browser routes outside the shared session, manager, and utility
patterns declare `clientRoutes` in their config and export matching
`ClientRouteComponents` from their client entry. The shared app registers these
routes generically and never imports an activity implementation directly.

Client entries are lazy-loaded with `React.lazy` so each activity ships in its own Vite chunk, named `activity-<id>-<hash>.js` via `manualChunks` in `client/vite.config.ts`. An activity may add inner lazy boundaries for independently entered roles or optional tools; its entry should export ordinary component wrappers that render those lazy views, because the registry itself wraps the exported component in `React.lazy`.

### Automatic Route Generation

Routes are automatically generated in `App.tsx` based on registered activities:
- `/manage/{activity-id}` - Manager view without a sessionId (manager components should create sessions via dashboard APIs)
- `/manage/{activity-id}/{session-id}` - Manage existing session
- `/launch/{activity-id}` - Standalone instructor launcher that creates a normal temporary session via `POST /api/{activity-id}/create`, then redirects to the manager route; query params declared in the activity's `deepLinkOptions` are filtered and carried to the manager URL

### Adding a New Activity

See **[ADDING_ACTIVITIES.md](ADDING_ACTIVITIES.md)** for a complete step-by-step tutorial with working code examples.

## Standalone Entry

Standalone entry enables students to use certain activities without requiring a teacher-managed live session. Shared config now distinguishes between:
- direct standalone routes at `/solo/:activityId`
- standalone-capable permalinks
- utility routes that are not normal student-entry flows

### Configuration

Declare standalone capabilities in the activity configuration:

```typescript
export const myActivity = {
  id: 'my-activity',
  name: 'My Activity',
  standaloneEntry: {
    enabled: true,
    supportsDirectPath: true,
    supportsPermalink: true,
    showOnHome: true,
  },
  // ... other config
};
```

### How It Works

1. **Display**: Activities with `standaloneEntry.showOnHome: true` and `supportsDirectPath: true` appear as clickable cards in the standalone section on the join page (`/`)
   - Cards display in a responsive 3-column grid on medium screens and larger (1 column on mobile)
   - Each card shows the activity name, description, and clickable area to launch the activity
2. **Session ID Format**: Solo sessions use the format `solo-{activity-id}` (e.g., `solo-java-string-practice`)
3. **No Teacher Required**: Students can start practicing immediately without a teacher-managed session
4. **Client-Side State**: Solo activities typically use `localStorage` for progress persistence
5. **Utilities**: Optional top-level `utilities` lets an activity expose dashboard and home-page tools without overloading permalink or standalone-entry semantics
6. **Deep Linking Support**: Direct standalone routes can still support query parameters for pre-configuration, e.g., `/solo/algorithm-demo?algorithm=merge-sort`

Activities can also support standalone via permalink without supporting `/solo/:activityId`. SyncDeck is the motivating example for that split.

SyncDeck also supports ActiveBits-owned utility flows for statically hosted decks. For immediate temporary sessions, the external presentation redirects the browser to `/util/syncdeck/launch-presentation?presentationUrl=...`; ActiveBits runs the normal SyncDeck Reveal preflight on its own origin, then creates/configures a temporary SyncDeck session. By default the utility redirects into `/:sessionId` so the deck opens in solo student mode. Adding `mode=instructor` creates a hosted instructor session, hands the generated instructor credential to the manager through same-tab router state, and redirects into `/manage/syncdeck/:sessionId?presentationUrl=...`. For permanent links, `/util/syncdeck/permalink?presentationUrl=...` renders a builder page with the URL prefilled; after the teacher verifies the deck and enters a teacher code, the page calls the existing `POST /api/syncdeck/generate-url` endpoint. Both utility flows accept `presentation-url` as an alias for `presentationUrl`. This avoids cross-origin browser fetch/CORS requirements while keeping all session creation and permalink generation on the ActiveBits origin.

### Learn-managed SyncDeck sessions

The Learn integration is a separate server-to-server path. Learn signs requests with a
dedicated HMAC secret, and ActiveBits uses an activity-scoped opaque
`activityId`/provider/resource ID only as a
temporary waiting-or-active-session index. A student waiting-room launch is a one-time
browser handoff issued to Learn's server; ActiveBits consumes it, keeps the student in
an ActiveBits waiting room, and moves the browser into the shared SyncDeck session after
Learn starts it. The mapping is removed on Stop or session expiry and does not store a
durable Learn deck configuration. Instructor launch URLs are also one-time handoffs and
establish an httpOnly SyncDeck recovery cookie before redirecting to the manager.

### Solo Mode vs. Teacher Mode

| Aspect | Solo Mode | Teacher Mode |
|--------|-----------|--------------|
| **Session Creation** | Automatic (`solo-{id}`) | Teacher creates via dashboard |
| **State Management** | localStorage (client) | Server-side sessions |
| **Teacher Dashboard** | Not used | Active management |
| **Use Case** | Self-paced practice | Classroom activities |

### Implementation Tips

- **Manager Component**: Can be a simple stub for solo-only activities
- **Persistence**: Use localStorage with session-specific keys
- **Instructions**: Provide clear, self-explanatory UI since no teacher is present
- **Server Routes**: Optional if activity is fully client-side

## Agilix Buzz Integration

`buzz/` is a separate workspace (`activebits-buzz`) that serves Agilix Buzz Type C custom
assessment questions. Buzz, not ActiveBits, stores the answers. Details:
[buzz/README.md](buzz/README.md), protocol in [buzz/docs/PROTOCOL.md](buzz/docs/PROTOCOL.md).

- **Loading:** `server/integrations/buzzIntegration.ts` is the server's only dependency.
  At startup, before the app-wide body parsers, it dynamically imports
  `buzz/server/index.ts` and calls `registerBuzzRoutes({ app })`. Buzz code uses `.ts`
  import specifiers and erasable TypeScript, so Node runs it natively alongside the
  tsx-run server. A missing or broken module is logged
  (`buzz-integration`) and never stops the server.
- **Request flow:** Buzz's server POSTs `text/xml` `<info id mode isteacher>…</info>`,
  including the student's saved answer, to `/buzz/cq/<id>` on every render. The route
  reads only the opening `<info>` tag (≤ 8 KiB), discards the rest unread, and returns
  a `<custom>` definition whose CDATA body runs in Buzz's `sandbox="allow-scripts"`
  frame. The answer is saved through Buzz's `CQ.setAnswer`.
- **Registry:** question types are listed in `buzz/questions/index.ts`. Each gets an
  endpoint and a card on `GET /buzz`, which offers click-to-copy question text.

## Session Management

### Temporary Sessions
Sessions are stored in-memory with a TTL (time-to-live). Each session has:
- `id` - Unique session identifier
- `type` - Activity type (e.g., 'raffle', 'www-sim')
- `created` - Timestamp of creation
- `lastActivity` - Timestamp of last access
- `data` - Activity-specific data

### Persistent Sessions
Permanent sessions use HMAC-SHA256 authentication:
- **Hash Format**: 20 characters of `salt(8 hex) + hmac(12 hex)` derived from `activityName|hashedTeacherCode|salt`
- **Generic permalink URL state**: persistent links carry one canonical signed permalink state via a short `urlHash`. That canonical state is `entryPolicy` plus the activity's declared deep-link options (`deepLinkOptions`) after normalization. Missing or invalid signed state falls back to `instructor-required` / "Live Only".
- **Teacher Authentication**: Unique teacher codes stored in httpOnly cookies
- **Activity Manager Credentials**: Activities that expose manager-only controls should derive any session-scoped manager credential from create-session bootstrap data and/or teacher-cookie-validated recovery routes instead of trusting a client-selected websocket/API role
- **URL Format**: `/activity/{activityName}/{hash}` for permanent activity access
- **Query Parameters**: For persistent links, only canonical selected options represented in activity `deepLinkOptions` are authoritative and signed (for example `/activity/algorithm-demo/abc123?algorithm=merge-sort&entryPolicy=solo-allowed&urlHash=...`).
  - Unknown query params remain unsigned and must not influence persistent-link runtime behavior.
  - Persistent-session metadata routes expose only the canonical signed option subset via `queryParams`.
  - Activities that need recovered bootstrap values after redirects should use server-recovered/session-backed data instead of re-reading raw manage-route query params.
- **Auto-reset**: Session data resets each time teacher visits
- **Security**: 
  - httpOnly cookies prevent XSS attacks
  - Secure flag enabled in production (HTTPS only)
  - HMAC prevents URL tampering
  - Cookie size limit (20 sessions max with FIFO eviction)
  - Production startup fails when `PERSISTENT_SESSION_SECRET` is missing or weak

### Session Termination
When a teacher ends a session:
1. DELETE request to `/api/session/:sessionId`
2. Server broadcasts `session-ended` via WebSocket to all connected clients
3. Students receive message and redirect to `/session-ended` page
4. Persistent sessions reset (teacher code remains valid)
5. Teacher navigates to activity selection page

## API Patterns

### Common Endpoints
- `POST /api/{activity-id}/create` - Create new session
- `GET /api/session/{session-id}` - Get session data (any type)
- `DELETE /api/session/{session-id}` - Delete session and broadcast to clients
- `POST /api/persistent-session/create` - Create permanent session link
- `GET /api/persistent-session/list` - Get all permanent sessions (requires teacher codes in cookies)
- `POST /api/persistent-session/authenticate` - Verify teacher code for persistent session

### Activity-Specific Endpoints
Each activity defines its own endpoints under `/api/{activity-id}/...`

### Persistent Session Flow
1. Teacher clicks "Make Permanent Link" → enters custom teacher code → POST `/api/persistent-session/create`
2. Server generates HMAC hash from activity name + teacher code + salt
3. Teacher code stored in httpOnly cookie, hash returned to client
4. Teacher accesses `/activity/{activityName}/{hash}` → checks cookie → authenticates via WebSocket
5. Server validates HMAC and teacher code, creates/resets session
6. Teacher auto-authenticated and redirected to manager view

Activities can override the default link-generation endpoint using `activity.config.ts > deepLinkGenerator.endpoint`.

For simple permanent-link UX, shared `ManageDashboard` can render generic fields from `deepLinkOptions` and submit to the configured generator endpoint.
Supported generic field types are `text`, `select`, `number`, `checkbox`, and `multiselect`; `number` fields may declare `min`/`max`/`step`, and any field may declare a `defaultValue` that seeds the shared modal. Launch links use explicitly supplied query parameters or persisted selected options, so activities that need launch-time defaults should apply those defaults in their own option normalization.

For advanced or protocol-specific UX (for example iframe preview, upload-driven validation, or custom previews), an activity can set `activity.config.ts > manageDashboard.customPersistentLinkBuilder = true` and export `PersistentLinkBuilderComponent` from its client entry.

In that mode, the activity owns only activity-specific UI, validation, and `selectedOptions` preparation. Shared `ManageDashboard` still owns teacher-code input, entry-mode selection, and the final `/api/persistent-session/create|update` request.

`deepLinkGenerator.preflight` remains activity metadata, but shared dashboard code should not interpret activity-specific preflight protocol names directly.

### Deep Linking with Query Parameters
Activities can use URL query parameters for direct deep linking to specific content or configurations. This allows instructors to create presentation-ready links that automatically configure the activity.

**How it works:**
1. URL format: `/activity/{activityName}/{hash}?param1=value1&param2=value2`
2. Server extracts all query params (except reserved routing params) and returns them as `queryParams` object
3. Client components receive `queryParams` via props:
   - Managers: Read from `useSearchParams()` hook
   - Students: Receive via `persistentSessionInfo.queryParams` prop
4. Each activity decides which parameters to handle

**Example implementations:**
- **algorithm-demo**: `?algorithm=merge-sort` - Auto-selects merge sort on session start
- **gallery-walk**: `?preset=brainstorm` - Loads predefined brainstorming template
- **java-practice**: `?challenge=intermediate` - Starts with intermediate difficulty

**Implementation pattern (Manager):**
```typescript
import { useSearchParams } from 'react-router';

export default function MyActivityManager() {
  const [searchParams] = useSearchParams();
  const presetParam = searchParams.get('preset');
  
  useEffect(() => {
    if (presetParam && !hasLoaded) {
      loadPreset(presetParam);
    }
  }, [presetParam, hasLoaded]);
}
```

**Implementation pattern (Student):**
```typescript
export default function MyActivityStudent({ sessionData, persistentSessionInfo }) {
  const presetParam = persistentSessionInfo?.queryParams?.preset;
  
  useEffect(() => {
    if (presetParam) {
      console.log(`Activity configured with preset: ${presetParam}`);
    }
  }, [presetParam]);
}
```

## Status & Metrics

The server exposes runtime status for troubleshooting and monitoring.

- `/api/status` (JSON)
  - `storage`: `{ mode: 'valkey'|'in-memory', ttlMs, valkeyUrl? }` (URL masked)
  - `process`: `{ pid, node, uptimeSeconds, memory, loadavg }`
  - `websocket`: `{ connectedClients }`
  - `sessions`: `{ count, approxTotalBytes, byType, list: [...] }`
    - `list[*]`: `{ id, type, created, lastActivity, ttlRemainingMs, expiresAt, socketCount, approxBytes }`
  - `valkey`: `{ ping, dbsize, memory }` or `{ error }` when unavailable
    - `memory` includes selected metrics parsed from `INFO memory` (e.g., `used_memory`, `used_memory_rss`, humanized variants)

- `/status` (HTML)
  - Lightweight dashboard that polls `/api/status` on an interval (2s/5s/10s/30s)
  - Summary cards: mode/TTL, uptime, RSS/heap, connected sockets, session count/size
  - Sessions-by-type breakdown, Valkey info block
  - Table of active sessions (ID, type, sockets, last activity, expiry, TTL, approx size)

Notes
- Per-session TTL uses Valkey `PTTL` when available; otherwise derived from `lastActivity + ttlMs` in memory mode
- Valkey URL is masked to avoid credential leaks
- Endpoint is designed to be low-overhead; avoids heavy `INFO` sections beyond memory

## Component Patterns

### Manager Component
Receives `sessionId` from URL params via `useParams()`. Should use `SessionHeader` component for consistent UI:

```tsx
import SessionHeader from '@src/components/common/SessionHeader';

export default function MyActivityManager() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  
  const handleEndSession = async () => {
    // Optional: cleanup before ending
    await fetch(`/api/session/${sessionId}`, { method: 'DELETE' });
    navigate('/manage');
  };
  
  return (
    <div>
      <SessionHeader 
        activityName="My Activity"
        sessionId={sessionId}
        onEndSession={handleEndSession}
      />
      {/* Activity content */}
    </div>
  );
}
```

### Student Component
Receives `sessionData` prop from `SessionRouter`. Should handle session termination:

```tsx
import { useCallback, useEffect } from 'react';
import { useResilientWebSocket } from '@src/hooks/useResilientWebSocket';
import { useSessionEndedHandler } from '@src/hooks/useSessionEndedHandler';

export default function MyActivityStudent({ sessionData }) {
  const attachSessionEndedHandler = useSessionEndedHandler();

  const buildWsUrl = useCallback(() => {
    if (!sessionData?.sessionId) return null;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws/my-activity?sessionId=${sessionData.sessionId}`;
  }, [sessionData?.sessionId]);

  const { connect, disconnect } = useResilientWebSocket({
    buildUrl: buildWsUrl,
    shouldReconnect: Boolean(sessionData?.sessionId),
    onMessage: handleIncomingMessage,
    attachSessionEndedHandler,
  });

  useEffect(() => {
    if (!sessionData?.sessionId) return undefined;
    connect();
    return () => disconnect();
  }, [sessionData?.sessionId, connect, disconnect]);
}
```

### Shared UI Components
Located in `components/ui/` and imported with `@src/components/ui/ComponentName`.

- **Button** - Consistent button styling with variants
- **Modal** - Confirmation dialogs and overlays
- **RosterPill** - Student count display

### Common Session Components
Located in `components/common/`:

- **SessionHeader** - Unified header with join code, copy URL, end session button
- **SessionEnded** - Page shown when teacher ends session
- **WaitingRoom** - Lobby for persistent sessions before teacher arrives
- **ManageDashboard** - Main teacher dashboard with persistent session list

### Custom Hooks
Located in `hooks/`:

- **useSessionEndedHandler** - Centralized WebSocket listener for session termination
- **useResilientWebSocket** - Shared reconnection + lifecycle manager for all activity WebSockets (handles retries, cleanup, and integrates with `useSessionEndedHandler`)

### Activity-Specific Components
Located within each activity's `components/` folder and imported with relative paths.

## Key Principles

1. **Modularity** - Each activity is self-contained
2. **Scalability** - Easy to add new activities without modifying core code
3. **Maintainability** - Related code is grouped together
4. **Discoverability** - Clear structure makes it easy to find code
5. **Consistency** - Standardized patterns across all activities
6. **DRY Principle** - Routes and UI are generated from configuration

## Security Considerations

### Authentication
This is not for true authentication - there are no users, no persistent storage. Historically activities performed
no platform-level request gating (see **Shared Activity Runtime Auth** below for the in-progress change that gates
migrated activities such as Java Format Practice), but to allow for convenience teachers can create persistent links
that will get them and their students into an activity that contain a hash that allows teachers to use a code to
enter the management dashboard.

- **Teacher Codes**: User-created codes (minimum 6 characters) stored in httpOnly cookies for convenience
- **HMAC Hashing**: SHA-256 with 8-character salt prevents URL tampering
- **Cookie Security**: httpOnly flag prevents XSS, secure flag for HTTPS in production
- **Secret Management**: Production deployments must set `PERSISTENT_SESSION_SECRET` environment variable

### Shared Activity Runtime Auth (in progress)

A shared, activity-agnostic runtime boundary is being introduced so activities no
longer make their own trust decisions about client-supplied `role` / `studentId`
/ `participantId`. See `.agent/plans/shared-activity-runtime-authentication.md`
and `.agent/knowledge/activity-runtime-threat-model.md` for the full contract.

- **Platform owns**: session-scoped principal issuance and resolution. Manager
  authority is an opaque **capability** — only its SHA-256 hash is stored on the
  session record (`server/core/activityCapabilities.ts`), it carries a bounded
  server-side expiry, and the token travels only in an httpOnly cookie
  (`activebits_cap_<kind>_<base64url(sessionId)>`). Student authority is a
  server-issued **accepted-entry** token (`server/core/acceptedEntryParticipants.ts`),
  also hashed at rest, in `activebits_participant_<base64url(sessionId)>`.
  Participant identity is normally minted server-side by the waiting-room store.
  (A request-supplied `participantId` is still honored there for SyncDeck's
  embedded-activity handoff; hardening that into a trusted-only path is tracked
  for the Slice C adapter work.)
- **Activities own**: domain state, projections, and handlers, invoked only
  after the platform has resolved a principal.
- **Returning participants**: activities that register participants revoke the
  one-shot accepted-entry handoff and issue a participant capability instead.
  `GET /api/session/:sessionId/entry` therefore reports
  `participantAuthenticated: true` for either an unclaimed accepted-entry token or
  an unexpired `participant` capability with a subject
  (`isReturningSessionEntryParticipant` in `server/core/sessions.ts`), and the
  shared entry flow skips the waiting room for that browser. A participant who
  refreshes, or whose SyncDeck embedded iframe remounts after navigating away and
  back, then re-registers under the same id instead of entering the waiting room
  again and being minted a new participant.
- **Java Format Practice** is the first migrated activity (Slice A): `POST
  /create` issues the manager capability cookie, manager REST + WebSocket
  surfaces require it, `POST /stats` requires the participant cookie, and both
  sockets authenticate before any subscription or snapshot. The permalink /
  persistent-teacher entry path is adapted: the manager view redeems the
  verified `persistent_sessions` teacher cookie through `POST
  /api/session/:sessionId/persistent-manager-capability` for a manager
  capability before connecting its gated surfaces. A temporary session's
  manager still holding its `/create`-issued capability short-circuits that
  call with a 200 (`alreadyAuthorized` fast path); the 404 there is only for a
  caller that has neither a live manager capability nor a persistent record.
- **Rollout** is a clean cutover: sessions created before deployment have no
  capability records and are rejected on the migrated surfaces (403 / WebSocket
  `1008 activity-auth-required`); there is no legacy fallback.

### Input Validation
- Activity names validated against centralized registry (`activityRegistry.ts`)
- Teacher code length validated (6-100 characters) to prevent DoS attacks
- Session IDs sanitized before database/session lookups
- Cookie size limits prevent abuse (max 20 sessions per browser)
- Rate limiting on teacher code attempts (5 attempts per minute per IP+hash)

### Data Privacy
- Teacher codes never exposed in URLs or client-side JavaScript
- Session data cleared when teacher ends session
- Persistent sessions reset on each visit (no data persistence between uses)

## Future Improvements

- TypeScript for better type safety
- Activity marketplace/plugins
- Per-activity settings and preferences
- Rate limiting on all API endpoints
- Activity-level permission system

## Rejected Ideas
- Database backend for true persistent storage - no persistent storage allowed
