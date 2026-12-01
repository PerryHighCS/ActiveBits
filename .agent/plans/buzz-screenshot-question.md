# Buzz Screenshot Question Plan

## Status: First version implemented on PR #399; awaiting live Buzz test

A reusable Agilix Buzz Type C screenshot-response question, served by ActiveBits, for the AP
CSP Personalized Project Reference (four questions, one per code section). Buzz stores,
reviews and grades the answers; ActiveBits stores nothing. Protocol:
`docs/buzz-custom-question/PROTOCOL.md` §0. Probe work: `buzz-custom-question-probe.md`.

## Decisions (2026-12-01)

- Generic component; per-section instructions live in the Buzz question text.
- **Teacher-only grading, in points.** Students never write a score prefix.
- Hosted entirely on ActiveBits; the UI is inlined in the CDATA body (no nested frame).
- Printing: screenshots at full column width in every mode, controls hidden in print.
- Browser code is TypeScript (`server/buzz-cq/`, own DOM-only tsconfig,
  `erasableSyntaxOnly`), type-stripped at startup with Node's `stripTypeScriptTypes`
  (Node ≥ 26; logs one ExperimentalWarning at startup). No new runtime dependencies.

## Contract

- Owner: `server/routes/buzzCustomQuestionRoutes.ts` (endpoint, definition assembly,
  `parseBuzzViewer`) and `server/buzz-cq/screenshot/` (UI, answer format).
- Invariants: the answer format and role rules are in `.agent/knowledge/data-contracts.md`
  ("Buzz screenshot custom question"). The request body is never parsed beyond the opening
  `<info>` tag, never logged, never stored.
- Failure behavior: unreadable source files → `definition-unavailable` log entry and 503.
  Missing or unparseable `<info>` → student definition. An image that cannot be fitted after
  6 shrink rounds → error status in the frame, nothing saved. `CQ` missing → error message,
  read-only.

## Checklist

- [x] Endpoint `ALL /buzz/cq/screenshot` before body parsers and the probe route
- [x] Student/teacher definitions from `isteacher`; body discarded after the `<info>` tag
- [x] Upload by file picker, drag and drop, paste; 3 images; downscale and encoding fallback
- [x] Read-only Review/Print; teacher grade panel (points, clamp to pointspossible)
- [x] Print CSS
- [x] Tests: route decision table and privacy (node:test), component in jsdom,
      real sandboxed frame in Playwright (Chromium)
- [x] Docs: README setup for the four PPR questions, data contract, security notes
- [ ] Live Buzz: student adds/removes screenshots, saves, submits, reloads
- [ ] Live Buzz: teacher view gets grade controls (check `role` in `buzz-cq` logs)
- [ ] Live Buzz: Review-mode *Save grade* persists and shows as the grade
- [ ] Live Buzz: print the submission and check the screenshots print full size
- [ ] Decide whether to sign grades server-side (see security notes)
- [ ] Remove the probe once the screenshot question is confirmed in Buzz
