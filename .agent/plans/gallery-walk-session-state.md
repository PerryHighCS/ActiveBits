# Gallery Walk client session state: one owner, one ordering rule

Status: active (PR #413)

## Why

Four review rounds on PR #413 found ordering defects in the Gallery Walk client:
- a kiosk reset by a stale reviewee list;
- a reconnect snapshot reverting newer socket updates;
- a delayed stage broadcast undoing a newer snapshot;
- a superseded fetch leaving the manager empty;
- a stage HTTP reply bypassing the revision check;
- an older per-station response erasing recovered notes.

Each fix was a local patch: buffering, fetch sequencing, a ref holding the stage revision. Meanwhile several writers kept changing the same state through raw setters. The root cause is that no single owner orders updates from four sources: snapshots, socket messages, HTTP replies and the kiosk's per-station fetch. This plan replaces the patches with one contract.

## Contract

- **Owner:** `activities/gallery-walk/client/hooks/useGalleryWalkSession.ts`, through `galleryWalkSessionReducer` (exported and tested with a decision table). All server-sourced state is one record managed by `useReducer`. Pages change it only through the hook's named actions, never through raw setters.
- **Add-only collections:** stations (`reviewees`) and `feedback` have no removal route. Every source merges them (stations by id, feedback by id), so a response cannot remove anything, whatever order it arrives in. Fetches need no sequencing or buffering.
- **Replaceable values:** `stage`, `reviewers` (names can be re-saved) and `sessionTitle` carry the session commit revision (`mutationRevision`, advanced by every atomic Gallery Walk write).
  - An update applies only if its revision is newer than the revision of the value already shown (`isNewerCommit`).
  - An update without a revision cannot be ordered, so it applies.
  - A title edited locally on the manager page always wins over a server title. The edit records its session, and the manager autosaves only an edit made in the session now shown (`shouldAutosaveTitle`).
- **Kiosk per-station notes:** `StudentPage` keeps its notes from `GET /feedback/:revieweeId`. It merges them by id with the same helper, and ignores a response for a station it no longer shows.
- **Session scope:** every action carries the session it came from, and the reducer drops actions from any other session. `error`, `isLoading` and the resync count are scoped the same way (`isCurrentSession`). A late reply after a session switch can't show the old session's data or raise the new session's revision floor.
- **Failure behaviour:**
  - If the initial load fails, the hook sets `error`.
  - A resync on every socket open (the first included) retries with backoff. After the last failed attempt it sets `syncWarning` (separate from action `error`), which the next successful load requested since the latest open clears (`shouldClearSyncWarning`).
  - A failed fetch never clears state.
  - With a multi-instance Valkey store, the server sends a data-free `resync` notice when its broadcast subscription for the session is confirmed or re-confirmed; the client treats it like a socket open. A failed subscription is retried while a local socket for the session is open.
- **Assumption:** a Gallery Walk session id is never reused with its revision reset to 0. There is no persistent permalink and no reset route. If one is ever added, snapshots must also carry `created`, and a change of incarnation must reset the record.

## Checklist

- [x] Server: `GET /feedback`, `GET /feedback/:revieweeId`, the stage reply and `stage-changed` carry `revision`.
- [x] Hook: single reducer record; actions for snapshot, socket message, stage reply, added stations, server title, local title.
- [x] Remove the buffering, fetch sequencing and stage-revision ref patches.
- [x] ManagerPage: the stage reply goes through `applyStageReply`.
- [x] StudentPage: per-station notes are merged by id, a stale station is ignored, and the title goes through `applyServerTitle`.
- [x] Reconnect resync retries with backoff and exposes a final failure.
- [x] Decision-table tests for the reducer, covering ordinary, boundary, missing and conflicting inputs.
- [x] Promote the final contract to `.agent/knowledge/data-contracts.md`.
- [x] Session-scoped title edits and autosave (`shouldAutosaveTitle`); a separate `syncWarning` that clears on recovery (review round 5).
- [x] Session-scoped actions; resync on every socket open (review round 6).
- [x] Only a snapshot requested since the latest socket open clears `syncWarning`; the manager resets title save status when no save runs (review round 7).
- [x] Any applied current-session snapshot ends `isLoading`, so a resync that recovers during a stalled initial load is shown (review round 8).
- [x] Subscription readiness: the server sends `resync` once the cross-instance subscription is active (and after a subscriber reconnect); failed subscriptions retry; opt-in `onActive` on the shared helper (review round 9).
- [x] Errors, loading and the resync count are session-scoped (`isCurrentSession`); retry-path tests for the hook resync and the subscription helper (review round 10).
