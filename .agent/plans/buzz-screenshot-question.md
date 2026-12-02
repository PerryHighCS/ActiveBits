# Buzz Screenshot Question Plan

## Status: First version implemented on PR #399; awaiting live Buzz test

A reusable Agilix Buzz Type C screenshot-response question, served by ActiveBits, for the AP
CSP Personalized Project Reference (four questions, one per code section). Buzz stores,
reviews and grades the answers; ActiveBits stores nothing. Protocol:
`buzz/docs/PROTOCOL.md` §0. Probe work: `complete/buzz-custom-question-probe.md`.

## Decisions (2026-12-01)

- Generic component; per-section instructions live in the Buzz question text.
- **Grading in Buzz's Points box** (2026-12-02; was teacher-only in-question grading). The question never writes a score prefix.
- Hosted entirely on ActiveBits; the UI is inlined in the CDATA body (no nested frame).
- Printing: Review/Print show screenshots at natural size, never stretched, capped at the
  printable width (6.5in) and one page tall (9in), with no borders and no space above the first
  image. Buzz sizes each frame on screen, never shrinks it, and Chrome prints a frame as one
  block, so screen and paper must lay out at the same size or the shrinkage prints as a blank
  tail (measured: 412px per question before the cap, 5px after). Print also never draws a
  screenshot wider than its recorded on-screen width (`--abshot-screen-width`): with a Buzz
  column narrower than 6.5in, images grew on paper and printed past the frame over the next
  item (sample printout page 6; measured 79px overflow, 0 after). Print only hides controls,
  and status and hides scrollbars.
  Buzz controls page breaks between questions; a frame taller than a page is cut at the edge.
- Browser code is TypeScript (`buzz/questions/<id>/client/`, own DOM-only tsconfig,
  `erasableSyntaxOnly`), type-stripped at startup with Node's `stripTypeScriptTypes`
  (Node ≥ 26; logs one ExperimentalWarning at startup). No new runtime dependencies.
- **Separate `buzz/` workspace** (`activebits-buzz`), not part of the server module. The
  server only has `server/integrations/buzzIntegration.ts`, which dynamically imports
  `buzz/server/index.ts` through a typed contract and logs (never throws) if it is
  missing or broken. Buzz code uses `.ts` import specifiers and erasable syntax so Node
  runs it natively in production without a build; its tests run on plain `node --test`.
- **Registry + catalog:** question types register in `buzz/questions/index.ts`
  (`BuzzQuestionType`: id, title, description, presets, `build()`). Each gets
  `/buzz/cq/<id>`; `GET /buzz` lists them with click-to-copy Buzz text-editor question
  text built from the request's host.

## Contract

- Owner: `buzz/server/` (endpoint, definition assembly, registry,
  `parseBuzzViewer`) and `buzz/questions/screenshot/` (UI, answer format).
- Invariants: the answer format and role rules are in `.agent/knowledge/data-contracts.md`
  ("Buzz screenshot custom question"). The request body is never parsed beyond the opening
  `<info>` tag, never logged, never stored.
- Failure behavior: unreadable source files → `definition-unavailable` log entry and 503.
  Missing or unparseable `<info>` → student definition. An image that cannot be fitted after
  6 shrink rounds → error status in the frame, nothing saved. `CQ` missing → error message,
  read-only.

## Checklist

- [x] Endpoint `ALL /buzz/cq/screenshot` before body parsers
- [x] Student/teacher definitions from `isteacher`; body discarded after the `<info>` tag
- [x] Answering view is a fixed 500px (screen only) and the lightbox covers the whole frame with a
      full-size scrollable image, so opening it never grows the frame
- [x] Upload by file picker or drag and drop (no paste, like the AP PPR interface); 3 images; thumbnails with a lightbox while answering; downscale and encoding fallback
- [x] Read-only Review/Print; teacher grade panel (removed 2026-12-02: the grader has its own Points box)
- [x] Print CSS
- [x] Tests: route decision table and privacy (node:test), component in jsdom,
      real sandboxed frame in Playwright (Chromium)
- [x] Docs: README setup for the four PPR questions, data contract, security notes
- [x] Move everything into the `buzz/` workspace with a server integration loader
- [x] Question-type registry and `GET /buzz` catalog with copy buttons
- [x] Configurable screenshot limit: `?max=N` (1–6, default 3), registry `options`, catalog setting input
- [ ] Live Buzz: confirm the `Custom:` URL query reaches the endpoint (`options` in `buzz-cq` logs)
- [ ] Live Buzz: student adds/removes screenshots, saves, submits, reloads
- [x] Live Buzz grader (2026-12-02): Buzz shows its own Points box; in-question *Save grade* did not change the score, so in-question grading was removed
- [x] Live Buzz grader (2026-12-02): the grader view ignores the assessment template (no instructions, no print handoff); frames print as Chrome slices them, which the question cannot control
- [ ] Live Buzz: print the submission and check screenshots print at natural size with no frame scrollbars
- [x] Decide whether to sign grades server-side: not needed, the question no longer sets grades
- [x] Assessment template experiments in Buzz (2026-12-02): template applies on screen and in print; `<style>`, inline styles, `<script>` and page breaks work; every item takes one `<a:question />` slot; question frames sit directly in the page (no wrapper frame)
- [x] PPR template: instructions in the template (hidden in print), four titled questions, print handoff so screenshots print at full size and never cut
- [x] Template **Print submission** button for read-only views (instructor views have no Buzz print button; printing a selection drops the frames): waits for every question's handoff (3 s cap), then prints the page
- [ ] Live Buzz: the Print submission button appears for instructors viewing a submission with the template and prints full-size screenshots
- [x] Template hides Buzz's print points boxes (`.question-score`)
- [x] TEMPORARY student-name probe in the PPR template (console only, `[ppr-name-probe]`): CQ.getInfo() and the server request carry no name, but the Buzz page shows it
- [x] Live Buzz (2026-12-02): the name probe found the student's name in no page element, storage key or API reply the template could see
- [x] Name source: a `Type: F` *Name* question first in the PPR preset, with its own slot at the top of the template
- [x] Remove the temporary name probe from the PPR template
- [ ] Live Buzz: PPR template print handoff (frames replaced in print, screenshots whole across page breaks)
- [x] Template-hosted lightbox and compact answering view (`abshot-host`, `abshot-lightbox-open`); standalone questions take the fixed 500px after a 1.5s wait
- [ ] Live Buzz: template lightbox opens over the page, focus returns to the thumbnail, answering frames stay compact
- [x] Remove the probe once the screenshot question is confirmed in Buzz (2026-12-02)
