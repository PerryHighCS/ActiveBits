# Testing Patterns

Capture reusable test setup patterns, common failure modes, and reliability guidance.

## Entry Template

- Date:
- Scope: unit | integration | e2e
- Pattern:
- Why it helps:
- Example (file/path):
- Failure signal:
- Follow-up action:
- Owner:

## Entries

- Date: 2026-08-20
- Scope: CI | GitHub Actions matrix
- Pattern: Put a fixed-name gate job after a dynamically generated matrix job. Run it with `if: ${{ always() }}`, depend on the matrix job with `needs`, and fail unless `needs.<matrix-job>.result` is `success`. Configure the fixed gate name—not individual generated matrix checks—as the required GitHub status check.
- Why it helps: Matrix check labels can vary with generated groups, while branch rules require a stable check name.
- Example (file/path): `.github/workflows/ci.yml` (`activities-test-gate`)
- Failure signal: A matrix shard fails or is cancelled and `activities-test-gate` fails, blocking a merge.
- Follow-up action: In the GitHub `Protect Main` ruleset, require the stable `activities-test-gate` status check. Preserve the gate whenever activity-group matrix generation changes.
- Owner: Codex

- Date: 2026-07-27
- Scope: e2e | MobCode Python runner | WebKit
- Pattern: Use the runner suite's 15-second completion window when asserting the terminal popup reaches its `Done` state, including blank and comment-only source files.
- Why it helps: WebKit can finish Brython worker initialization after Playwright's default five-second assertion timeout even though the popup and terminal have loaded correctly.
- Example (file/path): `activities/mobcode/playwright/runner.spec.ts`
- Failure signal: The popup accessibility tree still shows `Stop Python runner` and `[Python] Running test.py`, while `Close Python runner` is absent after five seconds.
- Follow-up action: Keep the terminal-running assertion as the popup readiness check and use the longer timeout only for actual execution completion.
- Owner: Codex

## Valkey session-wrapper coverage without an external service

- Date: 2026-08-08
- Pattern: Pass a minimal in-memory `ValkeySessionStore` test double as the optional third argument to `createSessionStore()` when a test must execute the real cache/wrapped-store branch. Assert through its record map and touch call list after `flushCache()` for cached touches, and immediately for uncached touches.
- Why it helps: This exercises production cache/direct-touch sequencing without requiring a running Valkey instance or opening a network connection in unit tests.
- Evidence: `server/sessionStore.test.ts`.
- Owner: Codex

## Session-store selection logging

- Date: 2026-08-08
- Pattern: Treat session-store startup selection as a structured server event, and capture `console.info` in a focused unit test to assert its stable discriminator fields for both in-memory and Valkey-backed modes.
- Evidence: `server/core/sessions.ts`; `server/sessionStore.test.ts`.
- Owner: Codex

- Date: 2026-07-27
- Scope: typecheck | activities
- Pattern: Run the activities TypeScript check one activity directory at a time through `scripts/typecheck-activities.mjs`. The runner reuses `activities/tsconfig.json` compiler options and shared contracts, but narrows source inclusion to the current activity.
- Why it helps: Isolated typechecks identify the failing activity and reduce peak compiler memory while retaining the activity's normal type boundary.
- Example (file/path): `scripts/typecheck-activities.mjs`; `activities/package.json`
- Failure signal: A workspace-wide `tsc --noEmit` is killed or reports errors without identifying the smallest activity scope.
- Follow-up action: Keep this runner's activity discovery aligned with `scripts/lint-activities.mjs` when adding a new excluded directory.
- Owner: Codex

- Date: 2026-07-26
- Scope: unit | e2e | MobCode Python runner
- Pattern: When wrapping user Python in a function, treat blank and comment-only source as an empty suite and emit `pass`; test both source shapes in the real Brython popup as well as the source builder.
- Why it helps: Indented comments and blank lines do not satisfy Python's requirement for a function body, so string-presence checks can generate an `IndentationError` even though the user file has no executable code.
- Example (file/path): `activities/mobcode/client/runner/runnerUtils.ts`; `activities/mobcode/playwright/runner.spec.ts`
- Failure signal: Running an empty or comment-only Python file reports `expected an indented block` against the generated async wrapper.
- Follow-up action: Keep this coverage when changing the runner wrapper or source transformations.
- Owner: Codex

- Date: 2026-07-24
- Scope: unit | CI
- Pattern: Keep activity tests free of mutations to `globalThis.window`, `document`, `navigator`, or global browser timers when the activities workspace runs files concurrently; extract browser-timer behavior behind an injected helper and test it with a local timer double instead.
- Why it helps: A temporary JSDOM environment can collide with another test file's runtime while Node runs the suite concurrently, producing a file-level failure without a useful assertion trace.
- Example (file/path): `activities/syncdeck/client/learn/learnSyncDeckWaitingUtils.ts`; `activities/syncdeck/client/learn/learnSyncDeckWaitingUtils.test.ts`
- Failure signal: An isolated test passes but the same file fails only in a concurrent activity-test group, often as an opaque file-level failure.
- Follow-up action: Prefer helper-level tests for timer, abort, and retry policy; only use a JSDOM component test when its DOM lifecycle is isolated from concurrent files.
- Owner: Codex

- Date: 2026-07-24
- Scope: integration
- Pattern: Cap multi-file activity tests with Node's `--test-concurrency`, defaulting to four workers and allowing `ACTIVITY_TEST_CONCURRENCY` to lower the cap in memory-constrained environments.
- Why it helps: The activities workspace has many `tsx`/`jsdom` test files; Node's unconstrained test-file parallelism can trigger an OOM SIGKILL (exit 137) before test failures are reported.
- Example (file/path): `activities/package.json` (`test`, `test:scope`, `test:activity`)
- Failure signal: `npm --workspace activities test` or root `npm test` exits 137, with cgroup `memory.events` reporting `oom_kill` increments.
- Follow-up action: Lower the cap with `ACTIVITY_TEST_CONCURRENCY=2` on smaller CI runners; only increase the default after confirming peak memory stays within the runner budget.
- Owner: Codex

- Date: 2026-07-16
- Scope: e2e | MobCode Python runner
- Pattern: Exercise error diagnostics through the Brython popup with both an assertion failure and a nested ordinary runtime failure; assert the terminal names the selected file and the deepest failing user line.
- Why it helps: Brython traceback chains include async-wrapper frames that share the entry filename, so unit checks of generated runner text cannot detect an early-return regression that hides the actual source location.
- Example (file/path): `activities/mobcode/playwright/runner.spec.ts`
- Failure signal: The terminal shows only `Error in <file>` or reports a wrapper line instead of the line containing the failing assertion or expression.
- Follow-up action: Preserve the browser coverage whenever the runner wrapper or traceback formatter changes; include another nested-call case if support for a new execution wrapper is added.
- Owner: Codex

- Date: 2026-07-16
- Scope: unit | SyncDeck utility UI
- Pattern: When a JSDOM component test triggers a detached async UI handler, wrap the interaction in `await act(async () => { ... })`, allow its promise continuations to settle inside that boundary, and unmount in a final `act` boundary before restoring global DOM objects.
- Why it helps: The `node:test` runner can otherwise observe a pending React state update after the test has restored `window`/`document`, producing an intermittent uncaught `TypeError` despite all assertions passing.
- Example (file/path): `activities/syncdeck/client/util/SyncDeckLaunchPresentation.test.tsx`
- Failure signal: CI reports asynchronous activity after the test ends, often with an error reading an event property, while the named assertion has already passed.
- Follow-up action: Apply this only to tests that own a temporary JSDOM environment and invoke detached async handlers; do not add arbitrary delays when the interaction can be awaited through React's `act`.
- Owner: Codex

- Date: 2026-06-06
- Scope: unit | integration
- Pattern: For MobCode editor sync, test both sides of stale durable snapshot handling: editable manager clients should ignore remote durable `state-sync`/`file-tree-changed` echoes, and the server should merge durable `state-sync`/`file-tree-changed` payloads with the latest live websocket group only while an authenticated manager socket is connected. The merge keeps the requested file tree so creates/deletes/renames survive, while preserving live content for files that still exist in that requested tree.
- Why it helps: Instructor typing is sent live over websocket and persisted on a slower cadence. A delayed durable snapshot can otherwise overwrite newer local edits or rebroadcast stale content to students.
- Example (file/path): `activities/mobcode/client/manager/managerUtils.test.ts`; `activities/mobcode/server/routes.test.ts`
- Failure signal: Instructor code appears to revert while typing, or students briefly lose recent edits after a delayed persist/broadcast completes.
- Follow-up action: If MobCode later adds explicit revision numbers, update these tests to assert monotonic revision handling instead of relying on authenticated-manager-gated live-state merge preference.
- Owner: Codex

- Date: 2026-07-12
- Scope: e2e | SyncDeck embedded managers
- Pattern: Use `activities/syncdeck/playwright/embedded-manager-bootstrap.spec.ts` for activity-by-activity browser coverage of embedded instructor manager bootstrap. Each case should create a SyncDeck parent through its API, start the child through the authenticated embedded-start endpoint, mount the returned child manager URL with `embeddedManagerToken` in a real same-origin iframe, and assert an activity-specific instructor-ready UI state.
- Why it helps: The parent manager and an iframe do not share JavaScript memory, and sensitive bootstrap values are intentionally excluded from browser storage. Unit tests cannot validate that the child exchanged its token or that its post-auth UI bypassed configuration/error states.
- Example (file/path): `activities/syncdeck/playwright/embedded-manager-bootstrap.spec.ts`
- Failure signal: A child manager shows missing-credentials/configuration UI, or its expected instructor-ready control/content never appears after iframe navigation.
- Follow-up action: VideoSync, Resonance, MobCode, and Postboard now have cases. Add a case for each future passcode-protected SyncDeck embedded activity in the same spec, keeping the shared launch/iframe helpers unchanged.
- Owner: Codex

- Date: 2026-03-04
- Scope: integration
- Pattern: Session-store mocks for route tests should return deep clones from `get()` and store clones on `set()` when production storage serializes records between calls.
- Why it helps: Returning the same object by reference can make normalization or projection tests appear to "persist" changes even when the route never calls `sessions.set(...)`, which hides real persistence bugs and diverges from Valkey-backed behavior.
- Example (file/path): `activities/video-sync/server/routes.test.ts`
- Failure signal: Tests that inspect the backing mock store pass despite zero `set()` calls after a read-only route mutates the fetched session object.
- Follow-up action: Pair cloned-store mocks with explicit `set()` call assertions when a test cares about persistence versus response-only normalization; for `video-sync` session reads, expect `set()` when normalization repairs persisted fields, but not for ordinary projection-only reads.
- Owner: Codex

- Date: 2026-03-14
- Scope: unit
- Pattern: For waiting-room entry logic, put the outcome matrix in small shared server/client helpers and test those helpers directly before relying on route/component integration coverage.
- Why it helps: The important regressions here are policy/output combinations (`wait`, `join-live`, `continue-solo`, `solo-unavailable`, `render-ui`, `pass-through`) and one-shot handoff semantics, which are easier to exercise exhaustively in helper tests than through brittle full-component flows.
- Example (file/path): `server/entryStatus.test.ts`; `server/sessionEntryParticipants.test.ts`; `client/src/components/common/entryParticipantStorage.test.ts`
- Failure signal: A new policy branch or handoff behavior changes the resolved outcome/presentation or token cleanup semantics without any route/component snapshot obviously failing.
- Follow-up action: Keep helper-level matrix coverage current as new entry outcomes or handoff semantics are added, then add integration tests only for the riskiest UI or API glue.
- Owner: Codex

- Date: 2026-03-14
- Scope: integration
- Pattern: When a server test intentionally triggers noisy warning/error output on waiting-room entry paths, add a short `[TEST]` console marker immediately before the trigger so expected parse/auth noise is distinguishable from real regressions in the test log.
- Why it helps: Waiting-room and permalink tests now intentionally exercise corrupted-cookie and similar failure paths; explicit markers make the resulting server logs legible during focused runs and in broader sandbox fallback gates.
- Example (file/path): `server/persistentSessionRoutes.test.ts`
- Failure signal: Test output includes scary-looking parse/auth error logs with no nearby indication that the noise was intentionally triggered by the test.
- Follow-up action: Add the same marker pattern to future waiting-room tests that intentionally produce console noise, especially around cookie parsing, auth failures, or storage fallbacks.
- Owner: Codex

- Date: 2026-03-14
- Scope: unit
- Pattern: For shared components that are hard to import in the Node test runner because their container pulls Vite-only activity loading, extract a pure presentational seam and test that seam with `react-dom/server` markup assertions first.
- Why it helps: This gives us real accessibility and control-state coverage without forcing a new browser harness or trying to mock `import.meta.glob` inside the existing Node-based client suite.
- Example (file/path): `client/src/components/common/WaitingRoomContent.tsx`; `client/src/components/common/WaitingRoomContent.test.tsx`
- Failure signal: Important ARIA wiring or disabled-state regressions slip through because the only directly testable surface is a low-level helper, while the container component remains too heavy for the current test runner.
- Follow-up action: Use this seam pattern sparingly for high-value shared containers, then add fuller interaction tests later if the runtime boundary becomes easier to exercise.
- Owner: Codex

- Date: 2026-03-14
- Scope: unit
- Pattern: For `WaitingRoom` carry-forward behavior, extract the persistence branch into a helper that owns the “store server-backed token or fall back to local values” decision, then test that helper directly instead of trying to drive the whole container through storage and network state.
- Why it helps: The riskiest regression in this area is not the visual shell, it is whether entry data is preserved correctly when the server handoff succeeds, fails, or returns malformed payload. A focused helper test covers that contract cheaply and keeps the current Node client suite sufficient without jumping to Playwright.
- Example (file/path): `client/src/components/common/waitingRoomHandoffUtils.ts`; `client/src/components/common/waitingRoomHandoffUtils.test.ts`
- Failure signal: Waiting-room carry-forward silently stops preserving data after a failed handoff write, or starts storing raw values when an opaque token should have been written, without any render-only test noticing.
- Follow-up action: Reuse this seam-first pattern for other `WaitingRoom` transition branches, especially websocket-driven wait-state decisions, before considering a heavier browser harness.
- Owner: Codex

- Date: 2026-03-14
- Scope: unit
- Pattern: For `WaitingRoom` websocket message handling, move the message-to-transition decision into a helper that returns navigation, error, submit-state, or waiter-count updates, then test that matrix directly.
- Why it helps: It covers the highest-risk wait-state behavior, like teacher-authenticated routing and teacher-code rejection recovery, without trying to spin up the full websocket lifecycle inside the shared component test.
- Example (file/path): `client/src/components/common/waitingRoomTransitionUtils.ts`; `client/src/components/common/waitingRoomTransitionUtils.test.ts`
- Failure signal: Wait-state routing regresses, but render-only and storage-only tests still pass because the bug lives in message interpretation rather than UI presentation.
- Follow-up action: Keep the remaining websocket-specific tests focused on lifecycle wiring, such as open/close/error behavior, and only escalate to a browser harness if those cases cannot be covered cleanly through helper seams plus existing route tests.
- Owner: Codex

- Date: 2026-03-14
- Scope: unit
- Pattern: For heavy submit handlers inside `WaitingRoom`, extract just the post-request decision matrix instead of the whole network flow. Cover the branch between manage redirect, websocket verification, and user-facing error states with a pure helper.
- Why it helps: It captures the real product risk in teacher-code submission without forcing the client suite to mock the entire fetch + websocket + navigation stack inside the shared container.
- Example (file/path): `client/src/components/common/waitingRoomTeacherSubmitUtils.ts`; `client/src/components/common/waitingRoomTeacherSubmitUtils.test.ts`
- Failure signal: Teacher-code submit starts routing to the wrong destination or leaves the wrong error/submitting state behind, while fetch/auth helper tests still pass.
- Follow-up action: Treat the remaining uncovered portion as container wiring. If that wiring becomes important enough to test, prefer one higher-level interaction layer instead of continuing to split out tiny helpers.
- Owner: Codex

- Date: 2026-03-14
- Scope: unit
- Pattern: For websocket `onopen` branches that recover remembered teacher auth, extract the “fetch remembered code then send verification” flow into a small helper and test success, missing-data, fetch-failure, and send-failure cases directly.
- Why it helps: This covers the last substantial async branch inside `WaitingRoom` without introducing a browser harness just to exercise cookie-backed teacher auto-auth.
- Example (file/path): `client/src/components/common/waitingRoomAutoAuthUtils.ts`; `client/src/components/common/waitingRoomAutoAuthUtils.test.ts`
- Failure signal: Teacher-cookie auto-auth silently stops sending verification, or starts throwing on fetch/send failures, while message-transition and render tests still pass.
- Follow-up action: After this seam, be cautious about further extraction. The remaining websocket lifecycle cases are likely better treated as either accepted container risk or a reason to add a higher-level harness later.
- Owner: Codex

- Date: 2026-03-14
- Scope: unit
- Pattern: When the remaining untested logic in a heavy shared component is the websocket handler wiring itself, extract one attachment helper that owns `onopen`, `onmessage`, `onerror`, and `onclose` setup and test that at the event-handler level.
- Why it helps: This is the last efficient seam before a higher-level harness. It verifies the actual lifecycle wiring while still avoiding a browser runner and without fragmenting the component into many smaller helpers that only mirror individual lines.
- Example (file/path): `client/src/components/common/waitingRoomSocketUtils.ts`; `client/src/components/common/waitingRoomSocketUtils.test.ts`
- Failure signal: The component’s websocket lifecycle behavior regresses even though the smaller decision helpers still pass, because handlers were attached incorrectly or navigation/error behavior changed at the wiring layer.
- Follow-up action: Treat the remaining uncovered behavior as true container integration. If confidence beyond this point is required, prefer an explicit interaction harness decision over more helper extraction.
- Owner: Codex

- Date: 2026-03-14
- Scope: unit
- Pattern: For activity-owned reconnect/recovery behavior that hangs off websocket close events, extract the close-decision logic into a tiny activity-local helper and test that helper directly instead of trying to simulate the whole websocket lifecycle in the component test.
- Why it helps: It keeps the test focused on the product contract change, like “stale server-issued identity should clear cached registration and require rejoin,” without depending on browser WebSocket mocks or the full student component state machine.
- Example (file/path): `activities/syncdeck/client/student/reconnectUtils.ts`; `activities/syncdeck/client/student/reconnectUtils.test.ts`
- Failure signal: Recovery copy/state regressions slip through because the only available tests cover low-level URL builders or large render snapshots, not the close-event decision itself.
- Follow-up action: Reuse this pattern for other activity-owned reconnect paths when the decision surface is stable and the container wiring is much heavier than the rule being tested.
- Owner: Codex

- Date: 2026-03-13
- Scope: integration
- Pattern: Let port-dependent tests attempt to listen, then skip only a confirmed `EPERM` or `EACCES` bind denial with an explicit `[SKIPPED]` log. Keep all other listener and endpoint failures fatal.
- Why it helps: The ordinary server suite remains the common test path in both sandboxed and canonical environments; sandbox constraints no longer require an exclusion list that can hide real regressions.
- Example (file/path): `server/testPortBinding.ts`; `server/galleryWalkRoutes.test.ts`; `server/sessionStore.test.ts`; `server/statusRoute.test.ts`; `package.json` (`test:codex`)
- Failure signal: A test is skipped for any error other than the initial port-binding permission denial, or a test command maintains a hard-coded list of listener test files to omit.
- Follow-up action: Run the full server suite with port binding enabled periodically or in CI to ensure the guarded tests execute, and keep `test:nonport` only as a compatibility alias rather than an exclusion path.
- Owner: Codex

- Date: 2026-04-07
- Scope: integration
- Pattern: For alias-heavy `activities` tests, prefer the workspace scripts that already inject `tsx` plus `scripts/jsx-loader-register.mjs`, especially the single-file helper `npm run test:activities:file -- <path>` from the repo root or `npm --workspace activities run test:file -- <path>` directly, instead of ad hoc root-level `node --import tsx --test ...` commands.
- Why it helps: Direct Node invocations can miss the `activities` workspace loader/alias setup and fail on imports like `@src/*`, even when the underlying test is fine.
- Example (file/path): `activities/package.json` (`test:file`, `test:scope`, `test:activity`, `test`); repo-root `package.json` (`test:activities:file`, `test:activities:file:hb`)
- Failure signal: Tests that import activity UI modules fail with `ERR_MODULE_NOT_FOUND` for aliases such as `@src/components` when run manually from the repo root, but pass through the workspace script.
- Follow-up action: Keep repo-root passthrough scripts argument-safe with an inner `npm ... run ... --` separator, and add the same pattern for any other repeated alias-sensitive test shapes.
- Owner: Codex

- Date: 2026-03-05
- Scope: unit
- Pattern: Prefer behavior-driven assertions over source-text matching (for example, avoid `readFileSync` + regex checks against component source strings).
- Why it helps: Source-string tests are brittle under formatting/renaming and can fail without any runtime regression signal.
- Example (file/path): `activities/syncdeck/client/shared/syncDebug.test.ts`
- Failure signal: Tests fail after whitespace or symbol-name changes even though debug/tracing behavior is unchanged.
- Follow-up action: Keep checks at API/runtime boundary; place any unavoidable structural checks close to the owning component tests.
- Owner: Codex

- Date: 2026-02-26
- Scope: integration
- Pattern: When `server/activities/activityRegistry` is initialized during `node --test`, treat a discovered config file that disappears before import as a skippable race (`ERR_MODULE_NOT_FOUND` or loader-level `ENOENT`) instead of a fatal production config error.
- Why it helps: Server test files run concurrently and some tests create/remove temporary `activities/<id>` folders; registry initialization in another file can observe the directory during discovery and lose the config before load.
- Example (file/path): `server/activities/activityRegistry.ts`; `server/activities/activityRegistry.test.ts`
- Failure signal: CI fails with `[ERROR] Failed to load config for activity "...test-activity..."` followed by `ENOENT ... activity.config.js` and a fatal production exit during unrelated server tests.
- Follow-up action: Prefer temp fixtures outside the auto-discovered `activities/` root when possible, or mark them `isDev` and clean up deterministically.
- Owner: Codex

- Date: 2026-03-14
- Scope: e2e
- Pattern: Treat the `live/solo` permalink waiting-room transition as a strong first Playwright candidate if the repo adds browser-level coverage later, but do not block fixes on that harness while the seam suite still covers the logic reliably.
- Why it helps: This flow crosses the exact boundaries that are awkward in the current Node client runner: same-browser student/instructor reuse, teacher-code auth, websocket-driven state flips from solo to live join and back again, and permalink-specific router behavior while the same waiting-room screen stays mounted.
- Example (file/path): `client/src/components/common/WaitingRoom.tsx`; `client/src/components/common/SessionRouter.tsx`; `client/src/components/common/waitingRoomSocketUtils.test.ts`; `client/src/components/common/waitingRoomTeacherSubmitUtils.test.ts`
- Failure signal: Manual browser testing finds regressions in the `live/solo` permalink flow even though the helper/unit suite still passes, especially around teacher auth after a student has used the link, or around regaining solo/live actions after session state changes.
- Follow-up action: If or when Playwright is introduced, make this one of the first scenarios: student opens `live/solo` permalink, teacher starts live, student sees `Join Session`, teacher ends live before join, student regains solo action, and a second instructor can still reach the teacher-code path.
- Owner: Codex

- Date: 2026-03-17
- Scope: unit
- Pattern: Avoid mutating `process.env` inside individual `node:test` cases unless the file is explicitly serialized; when timeout/config overrides are needed, prefer direct event simulation or function parameters.
- Why it helps: Node test files run concurrently by default, so one test's temporary env override can leak into unrelated websocket/auth tests and create flaky failures that look like product regressions.
- Example (file/path): `activities/syncdeck/server/routes.test.ts`
- Failure signal: Seemingly unrelated tests start timing out or taking alternate auth paths only when a specific env-mutating test is present.
- Follow-up action: Replace env overrides with local simulation (`emit('close')`, explicit timeout args where exposed), or mark the suite/test non-concurrent only when unavoidable.
- Owner: Codex

- Date: 2026-03-18
- Scope: unit | integration
- Pattern: For `activities` workspace scoped lint/test scripts, pass the target via npm config (`npm_config_target=... npm --workspace activities run lint:scope|test:scope`) instead of forwarding `-- --target=...`.
- Why it helps: The scripts read `npm_config_target` internally. Forwarded CLI args can leak through to `eslint` as an invalid `--target` flag, and `test:scope` may fall back to `.` and run the full activities suite instead of the intended folder.
- Example (file/path): `activities/package.json`
- Failure signal: `eslint` exits with `Invalid option '--target'`, or a supposedly scoped activities test run starts executing unrelated activity suites.
- Follow-up action: Prefer the env-style invocation in agent notes, docs, and future validation commands until the script interface is changed.
- Owner: Codex

- Date: 2026-03-22
- Scope: e2e
- Pattern: For first-pass Playwright coverage in this repo, run the shared root harness against the real built app on `http://127.0.0.1:3100` via the isolated `playwright.config.ts` web server, and start with registry-backed smoke checks for `/` and `/manage` before deeper flows.
- Why it helps: The join page and manage dashboard are both driven by the shared activity registry, so browser assertions on their rendered cards catch whole-app regressions like missing emitted activity cards that unit tests around individual helpers can miss, while avoiding the dev-server `localhost:3000` launch behavior.
- Example (file/path): `playwright.config.ts`; `playwright/home-and-manage.spec.ts`; `package.json`
- Failure signal: An activity silently drops out of the join page or dashboard in the browser even though local unit tests for its helpers and config parsing still pass, or the Playwright harness starts depending on the interactive dev server instead of the isolated browser-test startup path.
- Follow-up action: Expand from these registry smoke checks into higher-value browser flows next, especially permalink waiting-room transitions and teacher/student handoff paths, while keeping browser runs on the shared root scripts (`npm run test:e2e`, `test:e2e:headed`, `test:e2e:ui`).
- Owner: Codex

- Date: 2026-03-22
- Scope: e2e
- Pattern: In Playwright config, derive `webServer.env.HOST` and `PORT` from the shared `baseURL` and keep the start command free of inline `HOST=... PORT=...` assignments.
- Why it helps: The browser harness then has one source of truth for the server bind address and the URL Playwright probes, which prevents silent drift when the test port or host changes later.
- Example (file/path): `playwright.config.ts`
- Failure signal: `webServer.url` and the actual server bind target diverge after a port/host edit, leading to startup timeouts or tests probing the wrong address.
- Follow-up action: Reuse the same pattern for any future Playwright projects or alternate browser configs in this repo.
- Owner: Codex

- Date: 2026-03-22
- Scope: e2e | CI
- Pattern: In GitHub Actions, prefer running browser smoke tests inside a version-matched Playwright container image rather than calling `npx playwright install --with-deps` during the job.
- Why it helps: The job starts with browsers and OS dependencies already present, which removes a network-heavy install step and keeps CI closer to a fixed, reproducible browser runtime.
- Example (file/path): `.github/workflows/ci.yml`
- Failure signal: CI spends time reinstalling Playwright browsers every run or flakes in the browser-install step despite the JS dependencies already being locked.
- Follow-up action: Keep the container tag aligned with the repo's `@playwright/test` version when upgrading Playwright, and set `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1` for workflow `npm ci` steps so non-browser jobs do not trigger Playwright postinstall downloads they never use.
- Owner: Codex

- Date: 2026-03-22
- Scope: CI
- Pattern: Guard Playwright container drift with a repo script that compares `package.json` `devDependencies["@playwright/test"]` against the Playwright image tag in `.github/workflows/ci.yml`, and run it both in CI and the root `npm test` chain.
- Why it helps: Version alignment becomes an enforced contract instead of a tribal-memory task, so Playwright upgrades fail fast if only the npm package or only the CI container tag is changed.
- Example (file/path): `scripts/verify-playwright-version-sync.mjs`; `package.json`; `.github/workflows/ci.yml`
- Failure signal: A Playwright dependency bump lands without the matching CI image tag update, or the workflow image tag changes independently and browser behavior drifts from the locked test runner version.
- Follow-up action: If additional workflows start using Playwright containers, either extend the verifier to cover them too or centralize the image tag in one reusable workflow path.
- Owner: Codex

- Date: 2026-03-22
- Scope: e2e | CI
- Pattern: When CI already built `client/dist` earlier in the job, let the Playwright `webServer.command` reuse that output and skip the Vite build, but rebuild unconditionally for local runs unless an explicit opt-in flag such as `PLAYWRIGHT_REUSE_CLIENT_DIST=1` is set.
- Why it helps: CI keeps the artifact-reuse speedup while local Playwright runs default to fresh assets, which avoids false-green browser tests against stale `client/dist` output after source changes.
- Example (file/path): `playwright.config.ts`; `package.json`
- Failure signal: Local `npm run test:e2e` passes against an old production bundle after source edits, or CI loses time by rebuilding the same production client bundle right before browser smoke.
- Follow-up action: Keep artifact reuse behind explicit opt-in flags for local runs, and if the server build also becomes part of the pre-e2e pipeline later, apply the same “CI reuse, local rebuild by default” rule there.
- Owner: Codex

- Date: 2026-03-22
- Scope: CI
- Pattern: When the root `npm test` chain is much slower than browser smoke tests, split GitHub Actions into parallel jobs for checks, workspace test suites, deploy/server verification, and Playwright smoke instead of running `npm test` serially in one job.
- Why it helps: The workflow wall clock becomes bounded by the slowest suite rather than by the sum of all suites, which is usually a larger gain than shaving a few seconds off an already-fast smoke test.
- Example (file/path): `.github/workflows/ci.yml`
- Failure signal: CI runtime is dominated by one long serialized job even though the underlying checks are independent and already cached well enough to run concurrently.
- Follow-up action: If repeated `npm ci` time starts to dominate after parallelizing, consider a reusable setup action or dependency/build artifact sharing as a second-stage optimization.
- Owner: Codex

- Date: 2026-03-22
- Scope: CI
- Pattern: After splitting the main test workflow, prefer one combined check job per workspace (`client`, `server`, `activities`) that runs lint and typecheck together, rather than doubling job count with separate lint and typecheck jobs for each workspace.
- Why it helps: This keeps the major workspace-level parallelism while reducing workflow overhead and visual noise in GitHub Actions, which is often a better tradeoff unless lint and typecheck durations are independently dominant.
- Example (file/path): `.github/workflows/ci.yml`; `client/package.json`; `server/package.json`; `activities/package.json`
- Failure signal: CI has many tiny check jobs with repeated setup cost and cluttered status output, but the wall-clock improvement over one-per-workspace check jobs is marginal.
- Follow-up action: If the combined `activities` test job remains the next bottleneck afterward, split that suite by activity or by a small matrix of the slowest activity groups; when signal quality matters more than maximum concurrency, it is also reasonable to re-linearize selected workspace lanes, and when setup reuse matters more than separate status checks, collapsing related workspace lanes back into one job (for example one combined client+server lane) is also a reasonable tradeoff.
- Owner: Codex

- Date: 2026-03-22
- Scope: CI
- Pattern: Generate activity test buckets automatically from discovered `activities/*` directories, and drive the number of buckets from one workflow env var such as `ACTIVITY_TEST_GROUP_COUNT`.
- Why it helps: The workflow avoids a fragile checked-in activity list while still letting us tune CI fan-out from one place as activities are added or the browser job remains the dominant cost.
- Example (file/path): `scripts/activity-test-groups.mjs`; `scripts/verify-activity-test-groups.mjs`; `.github/workflows/ci.yml`
- Failure signal: Adding a new activity requires touching a separate grouping manifest even though the desired behavior is simply “spread activities across N buckets automatically.”
- Follow-up action: If simple auto-balancing becomes too inaccurate later, add weighting inputs or timing history to the generator before going back to hand-maintained group lists, and keep recursive filesystem errors annotated with the unreadable directory path so CI failures stay diagnosable.
- Owner: Codex

- Date: 2026-03-22
- Scope: CI
- Pattern: Rebalance activity test buckets using observed per-bucket wall time from CI, not just test-file counts; a slightly uneven file-count split can still be the faster real-world matrix.
- Why it helps: Activities vary a lot in runtime cost, so grouping by actual measured duration keeps the matrix balanced better than counting files alone.
- Example (file/path): `scripts/activity-test-groups.mjs`; `scripts/run-activity-test-group.mjs`; `.github/workflows/ci.yml`
- Failure signal: One generated activity bucket consistently dominates CI even though the current grouping heuristic looks balanced by file count or raw test count.
- Follow-up action: When timings drift, adjust the grouping heuristic or target group count while keeping the generator and verifier aligned.
- Owner: Codex

- Date: 2026-03-22
- Scope: CI
- Pattern: When multiple activities run inside one matrix bucket, wrap each activity run in GitHub log groups and print per-activity elapsed time from the bucket runner script.
- Why it helps: You keep the lower job count of grouped buckets while still being able to see which specific activity is dominating a bucket's runtime without rerunning everything as one-activity-per-job.
- Example (file/path): `scripts/run-activity-test-group.mjs`
- Failure signal: A grouped activity bucket is slow in CI, but the logs do not show which activity consumed the time, so rebalancing remains guesswork.
- Follow-up action: If one activity still dominates after logging, tune the generator inputs or bucket count before expanding the whole matrix unnecessarily.
- Owner: Codex

- Date: 2026-03-22
- Scope: CI
- Pattern: When grouped activity runners pass discovered test files to `node --test`, derive the paths with `path.relative(...)` from the `activities/` root and normalize separators instead of stripping prefixes with a hard-coded `/`.
- Why it helps: The runner stays portable across platforms and avoids subtle path bugs when absolute prefixes do not match exactly or the filesystem uses non-POSIX separators.
- Example (file/path): `scripts/run-activity-test-group.mjs`
- Failure signal: Grouped activity tests work on Linux but break on Windows or other environments because the relative test-file arguments contain backslashes or an untrimmed absolute prefix.
- Follow-up action: Keep path derivation centralized in a small helper whenever this runner grows more subprocess arguments.
- Owner: Codex

- Date: 2026-03-22
- Scope: CI
- Pattern: After grouped activity runs finish, print a short end-of-bucket timing summary outside the collapsed log groups so the slowest activity stays visible even when the detailed logs remain collapsed.
- Why it helps: GitHub log groups reduce noise, but they also hide the timing details by default; a final rollup keeps rebalancing signals visible at a glance.
- Example (file/path): `scripts/run-activity-test-group.mjs`
- Failure signal: Contributors have to expand every grouped activity section just to see which one was slow, so the new logging still does not help quick CI tuning.
- Follow-up action: Keep the summary short and timing-only; if richer reporting is needed later, emit JSON or step summaries rather than bloating the console output.
- Owner: Codex

- Date: 2026-03-22
- Scope: CI
- Pattern: When a grouped test runner shells out to per-activity test processes, treat `spawnSync` signal exits or `null` status as hard failures, not implicit success.
- Why it helps: CI timeouts or runner terminations can otherwise let a killed child process look like a passed activity bucket, which undermines the whole grouped-test guardrail.
- Example (file/path): `scripts/run-activity-test-group.mjs`
- Failure signal: A bucket process is terminated by `SIGTERM` or similar, but the wrapper keeps going to the next activity and may exit zero.
- Follow-up action: Keep signal/null-status handling next to the normal exit-code check whenever this runner grows additional subprocess paths, avoid shell pipelines like `node --test | tee ...` unless the wrapper also enforces `pipefail`, and do not let missing log files mask a failed spawn.
- Owner: Codex

- Date: 2026-03-22
- Scope: CI
- Pattern: Use the Playwright container image only for browser-facing jobs, and run lint, typecheck, unit/integration tests, and server/build verification on plain `ubuntu-latest` unless they truly need browser binaries or Playwright system packages.
- Why it helps: Non-browser jobs avoid heavier container startup and keep the workflow intent clearer, while the Playwright-specific environment remains pinned exactly where browser coverage needs it.
- Example (file/path): `.github/workflows/ci.yml`; `scripts/verify-playwright-version-sync.mjs`
- Failure signal: Most CI jobs run inside the Playwright image even though only browser smoke tests exercise Playwright, increasing runtime or making container-specific workflow issues harder to reason about.
- Follow-up action: If another job later gains a real browser dependency, move just that job onto the Playwright image and keep the version verifier aligned with the remaining image references.
- Owner: Codex

- Date: 2026-03-22
- Scope: CI
- Pattern: For Playwright image drift checks, compare the workflow image tag against the lockfile-resolved `@playwright/test` version rather than the semver range in `package.json`.
- Why it helps: A caret range like `^1.58.2` can still resolve to a newer installed Playwright version after lockfile updates, so the lockfile is the actual source of truth for the browser build CI should match.
- Example (file/path): `scripts/verify-playwright-version-sync.mjs`; `package-lock.json`; `.github/workflows/ci.yml`
- Failure signal: The verifier still passes after a lockfile-only Playwright bump within the same semver range, leaving the CI browser image on an older Playwright build than the installed test runner expects.
- Follow-up action: If the repo ever pins `@playwright/test` exactly in `package.json`, keep the verifier on the lockfile anyway so install reality remains the guardrail.
- Owner: Codex

- Date: 2026-03-22
- Scope: CI
- Pattern: When browser smoke runs on plain `ubuntu-latest` with `npx playwright install --with-deps` instead of a Playwright container image, let the Playwright version verifier succeed with a clear “no image configured” message rather than treating the missing image tag as drift.
- Why it helps: The same verifier still protects image-based setups, but runtime-install experiments do not fail spuriously just because the workflow has no Playwright image reference to compare.
- Example (file/path): `scripts/verify-playwright-version-sync.mjs`; `.github/workflows/ci.yml`
- Failure signal: Switching browser smoke away from the Playwright container immediately breaks metadata checks because the verifier insists an image tag must exist even though the workflow intentionally installs browsers at runtime.
- Follow-up action: If the repo settles permanently on runtime installs, keep the verifier message explicit so future contributors understand why image drift checks are skipped.
- Owner: Codex

- Date: 2026-03-22
- Scope: CI
- Pattern: When many jobs share the same retrying `npm ci` logic, centralize it in a local composite action instead of repeating the shell loop in each workflow job.
- Why it helps: Install flags, retry counts, and logging stay in one place, so future CI tuning does not depend on keeping a long list of copied YAML snippets in sync.
- Example (file/path): `.github/actions/install-dependencies/action.yml`; `.github/workflows/ci.yml`
- Failure signal: One job quietly diverges onto different install behavior because a copied `Install dependencies` block was edited in some jobs but not others.
- Follow-up action: Keep the shared install action thin; if install setup later needs outputs or cross-job orchestration, promote it to a reusable workflow instead of reintroducing duplication.
- Owner: Codex

- Date: 2026-06-06
- Scope: e2e
- Pattern: Keep one root Playwright harness, but let it discover activity-owned browser specs under `activities/*/playwright/**/*.spec.ts` in addition to shared root specs under `playwright/**/*.spec.ts`.
- Why it helps: Activity-specific browser/runtime coverage stays self-contained with the owning activity while still using the repo-standard `npm run test:e2e` server/build setup and Playwright config.
- Example (file/path): `playwright.config.ts`; `activities/mobcode/playwright/runner.spec.ts`
- Failure signal: Activity browser specs either require ad hoc commands outside the root harness or pile up in the shared root `playwright/` directory even though the behavior belongs to one activity.
- Follow-up action: For future activity-owned browser flows, create or extend `activities/<activity-id>/playwright/...` and run them through the root `npm run test:e2e` scripts.
- Owner: Codex
# MobCode collaboration tests

- Test student response shaping by serializing the scoped snapshot and asserting that another student's display name, paths, and content are absent. This catches accidental leakage when session state grows new collaboration fields.
- For live student-mode browser coverage, use two isolated Playwright pages: bootstrap the instructor passcode through history state, issue an accepted participant token through the session entry route, and install that exact server-issued httpOnly cookie in the student context before navigation. This reliably exercises manager-to-student websocket and snapshot transitions in Chromium and WebKit. See `activities/mobcode/playwright/student-mode.spec.ts`.

# Activities lint memory

- Run the activities workspace lint through `scripts/lint-activities.mjs`. It starts one type-aware ESLint process per top-level activity directory, releasing the TypeScript program between directories instead of constructing one program for the whole workspace.
# Browser WebSocket lifecycle checks

- React development Strict Mode mounts, cleans up, then remounts effects. For browser WebSockets that are opened from an effect, defer the actual `connect()` to a cancellable microtask and mark cleanup as disposed first. This prevents an intentionally discarded effect from creating a socket that is immediately closed before its handshake, while the retained effect opens the real connection. Verify the retained manager/student connection with browser coverage.
- A resilient single-socket hook must ignore `open`, `message`, `error`, and `close` events from a socket it has already replaced. Otherwise a delayed close from the development-only socket can overwrite the current manager's connected state and trigger incorrect UI behavior. Keep the current socket identity as the event authority and regression-test replacement followed by a stale close.
- Date: 2026-09-02
- Pattern: Concurrency regressions need assertions at both persistence and delivery boundaries. For optimistic session updates, cover compare-and-set revision behavior, duplicate command delivery, reordered public state revisions, and a non-owning secondary manager's natural-completion event. A green single-process route test that merely re-reads before `set()` does not prove the final read-to-write window is safe.
- Evidence: `server/core/valkeyStore.test.ts`; `server/sessionStore.test.ts`; `activities/video-sync/server/routes.test.ts`; `activities/video-sync/client/syncMath.test.ts`.
- Date: 2026-09-02
- Pattern: A route that calls `sessions.updateAtomic` needs a test store that actually implements a revision-checked CAS, or the test silently exercises the non-atomic fallback. `activities/video-sync/server/routes.test.ts` `createSessionStore` takes an opt-in `atomic: true` (adds `getStrict` + a real `updateAtomic` retry loop over the shared store) plus an `onAtomicAttempt(attempt, store)` hook that mutates the store mid-loop to force a compare-and-set conflict. Keep it opt-in: flipping it on by default reroutes every existing route test and breaks `strictGetCalls` / `set`-count assertions.
- Evidence: `activities/video-sync/server/routes.test.ts` ("command route retries its atomic write and does not clobber a revision advanced by another instance", "command route atomic path accumulates the playback revision across sequential commands").
- Date: 2026-09-04
- Pattern: `activities/video-sync/server/routes.ts` keeps process-level maps/sets keyed by session id (`subscribersBySession`, `heartbeatTimers`, and now `migratedLegacyUnsyncedScopes`). A route test that shares a session id such as `s1` with earlier tests can observe state one of those tests left behind - e.g. a "once per process" guard that another test already tripped. When a new test depends on a *first-time* transition for an id, give it a dedicated id (`legacy-unsync-scope-move`) rather than `s1`.
- Pattern: `createMockVideoSyncValkeyStore().client.eval` dispatches on `script.includes('video-sync-unsynced-<op>')` and asserts `numKeys`. A new multi-key Lua (the `video-sync-unsynced-merge` scope fold takes 2 keys) needs its own branch handled *before* the shared `assert.equal(numKeys, 1)`.
- Evidence: `activities/video-sync/server/routes.test.ts` ("legacy session unsynced markers survive the scope move once created is persisted", "websocket initial snapshot failure unsubscribes the socket instead of leaving it in the broadcast set").

## Server-confirmed controls and same-millisecond ordering (2026-11-16)

- Pattern: A radio/checkbox whose `checked` is driven only by a WebSocket snapshot does not change on click, so Playwright `locator.check()` fails in Chromium with "Clicking the checkbox did not change its state" (WebKit happened to pass). Keep a local optimistic selection that clears when the server value changes and reverts on request failure; this also removes visible lag for users.
- Pattern: Route-handler tests that create two records back-to-back often get identical `Date.now()` timestamps. Any tie-break that falls through to random IDs then makes the test flaky. Use append order (array position) as the final tie-break for append-only lists, and run new ordering tests several times before trusting them.
- Evidence: `activities/commissioned-ideas/client/student/TeamNamingPanel.tsx`, `activities/commissioned-ideas/shared/naming.ts` (`breaksTieBefore`), `activities/commissioned-ideas/playwright/teams.spec.ts`.

## WebSocket mocks must close like real sockets

A mock socket whose `close()` only records the code lets later messages through and never fires `close` handlers. Tests then pass when the server wrongly keeps handling a closed socket, and presence cleanup is never exercised. In the Commissioned Ideas harness (`server/routeHandlers.test.ts`, `setupWsHarness`), `close()` sets `readyState = 3` and then fires the `close` handler, and `say()` delivers nothing once the socket is closed. Assert ignored frames (socket still open) separately from terminal refusals, and use one connection per terminal case. To cover async interleavings, do not rely on ticks to land "inside" an await. A tick does not prove the code has reached the store read. Hold the operation instead: the mock store's `getGate`/`onGet` (signals that a read started and holds it) and `commitGate` (holds a write before commit). Act while it is held, for example close the socket or commit a competing write, then release it and assert. A second "server instance" over the same store and pub/sub bus (`setupWsHarness(sameStoreAs)`) covers cross-instance delivery.

## Test doubles must enforce the production contracts the code relies on (2026-11-18)

Several review findings were tests that passed only because the double was more forgiving than production. The Commissioned Ideas store double (`createMockSessions` in `server/routeHandlers.test.ts`) now behaves like the real store:
- Compare-and-set commits only if the record still exists with the same revision and creation identity.
- `get` can serve a per-instance cache while `getStrict` reads shared data, so stale-cache bugs show up.
- Pub/sub delivers only to subscriptions that are active, and messages published before activation are lost.
- Failure injection runs the mutation before throwing, so code that logs or binds inside the callback gets caught.

When a test checks "X does not happen", make sure the fixture would otherwise make X happen. For example, a ballot test must use a voter who is eligible, or the voter check hides the rule under test.

## SyncDeck student host: fixture-deck Playwright pattern

- Date: 2026-12-03
- `activities/syncdeck/playwright/student-boundary-navigation.spec.ts` covers the student host ↔ presentation iframe boundary contract end to end. It serves an inline fixture deck through `context.route` at an `https://slides.example/...` presentation URL. The fixture follows the syncdeck-reveal student boundary rules and keeps a command log on `window.__deck`. An instructor WebSocket, opened in a second browser context, drives the host. An embedded activity started on a slide makes the host render its overlay arrows there.
- The fixture must post `ready` after the document `load` event, as Reveal.js does. The host resets its ready tracking in the iframe `onLoad`, so a `ready` sent while the script parses is discarded, and every later payload stays queued.
- To show that a boundary-free message did not shrink the boundary, follow it with a message on the same instructor socket that the deck does receive, and use that as an ordering barrier. A `state` broadcast always states the grant, so it cannot stand in for the manager's boundary-free `setState` relay.
- Check a new browser regression by temporarily disabling the fix and confirming the spec fails.

## SyncDeck student host: real-runtime Playwright pattern (2026-12-06)

- The fixture deck is a model of the runtime, and in PR #410 the model drifted from it several times. `activities/syncdeck/playwright/student-real-runtime.spec.ts` runs the replay, backtrack, boundary and fragment-lock regressions against the published runtime. That runtime is vendored, pinned and unchanged in `activities/syncdeck/playwright/vendor/syncdeck-reveal-2.2.0/`; see its README for the source commit and how to refresh it. ESLint ignores `**/playwright/vendor/**`. Instructor and host helpers shared by both specs live in `activities/syncdeck/playwright/support/boundaryHarness.ts`.
- Assert behaviour, not runtime internals. Use where `Reveal.getIndices()` lands and how far real keyboard input goes: `window.focus()` in the frame, then `page.keyboard.press`. `RevealIframeSyncAPI.getStatus()` is useful while debugging, for example to check `role` and `navigation.maxIndices`.
- To hold the deck's ready signal (a slow-loading deck), defer `initSyncDeckReveal` until the test posts `test-init`. A real deck starts the runtime on DOMContentLoaded and so hears the host's `setRole`, which is sent on the iframe load event. With a deferred init, `setRole` arrives too early and the deck stays `standalone`, with no boundary enforcement. Buffer early `reveal-sync` messages and re-dispatch them, keeping their origin and source, from a setter on `window.RevealIframeSyncAPI`. The runtime assigns it synchronously just before it announces ready.
- The runtime does not update the URL hash on remote moves, so a reloaded deck starts wherever its hash points, often slide 0. Reload tests should walk forward from there and assert the furthest reachable position.
- The runtime does not report a remote move. In WebKit the deck can also report slide 0 while Reveal.js finishes initializing, after the host's first sync. Before judging local moves, bring the host's record of the student position up to date by posting `requestState` to the deck and waiting for the host's `StudentLocalIndicesUpdate`.
