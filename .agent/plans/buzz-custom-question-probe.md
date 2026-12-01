# Buzz Custom Question (Type C) Probe Plan

## Status: Protocol confirmed in live Buzz; size and review-mode tests pending

## Goal

Discover how Agilix Buzz's **server** resolves a Type C question's `Custom:` URL into
the `question.custom = { body, display, version, publicdata, legacyexception }` object
that Buzz's front end renders in a `sandbox="allow-scripts"` srcdoc iframe. The end goal
is a screenshot-response component for the AP CSP Personalized Project Reference whose
answer is saved through `CQ.setAnswer`, so Buzz owns storage, review and grading.

Prior findings live in PerryHighCS/codeprinter `public/buzz/sandbox/PROTOCOL.md`
(section 0 is verified against live Buzz). Key facts: the browser never fetches the
custom URL; `getattempt` returned no `custom` object when the URL pointed at GitHub Pages,
which answers POST with 405.

## Contract (temporary diagnostic)

- Owner: Buzz CQ protocol discovery (this plan).
- Route: `ALL /buzz/cq/:probe` (`probe-a`, `probe-b`, optionally with a `.xml` suffix), registered in `server/server.ts`
  before the SPA fallback. Implementation: `server/routes/buzzCustomQuestionProbeRoute.ts`.
- Response: `200 application/xml; charset=utf-8`, `Cache-Control: no-store`,
  `Access-Control-Allow-Origin: *`, body byte-for-byte from
  `server/buzz-cq-probes/probe-{a,b}.xml` (copied from codeprinter `main` @ `d34fd7c9`).
  Same for every method; `OPTIONS` answers 204 preflight. Unknown probe → 404 (not
  logged); missing files → 503 plus a `probe-unavailable` log entry.
- Invariant: **no request value is logged or stored.** Logs carry method, normalized
  media type, declared length, header names, query-parameter names, and the body *shape*
  (XML element paths/attribute names/text lengths, form field names/value lengths with
  nested-XML shape, JSON key paths/types, multipart part names) from
  `server/routes/buzzProbeRequestShape.ts`. Names that look like identifiers are
  replaced (`#digits`, `#id`). Output is capped at 200 entries.
- Failure behavior: bodies over 4 MB are logged as `body-rejected` and still receive the
  probe. Malformed `application/json` bodies are rejected with 400 by the app-wide JSON
  parser before the route runs and are not logged (accepted: legacy Buzz posts XML).
- Rate limit: 120 requests/minute per client.
- Cleanup: remove the route, probe files and this plan's diagnostic section once the
  Buzz request/response contract is recorded and a production custom-question endpoint
  (or another resolution) replaces it.

## Findings (live Buzz, 2026-12-01, PR #399 Render preview)

- Buzz's server **does** fetch an external `Custom:` URL and turns the `<custom>` response
  into `question.custom`. It uses **`POST`, `Content-Type: text/xml`**, no query string
  (seen through Render/Cloudflare; Buzz itself added no custom headers). GitHub Pages
  answers POST with 405, which explains the earlier failure. **A static host cannot serve
  the definition; a POST-capable endpoint is required.**
- Request body (structure only, from the redacted log): root `<info id mode isteacher>` with
  - `question` (attrs `questionid version flags schema partial actualentityid
    resourceentityid creation*/modified*`) → `body`, `customurl`, `interaction type`
  - `item` (attrs `id version actualentityid resourceentityid derivativedepth origindepth
    creation*/modified*`) → `data` with `type parent sequence title href timetocomplete
    category categorysequence period groupsetid projectgroupsetid gradable weight
    gradeentry gradeentry2 inputtable dropbox2 completiontrigger xapi flags
    questions/question[id] examflags attemptlimit meta-proctor`
  - `submission partid type` → **`answer`** (the student's saved answer; empty in this
    request) and `attemptquestion id version` → `attemptpossible`
  - `response foreignid pointspossible type`
- **Privacy consequence:** Buzz POSTs the student's saved answer to the custom URL on
  every render. With a screenshot answer that is student work of up to several MB per
  load. The production endpoint must not parse, log or store the body; it should
  discard it and return the static definition.
- **Save/restore works** through `CQ.setAnswer` + the normal attempt save (instructor
  preview). **A nested iframe** (`https://print.mycode.run/buzz/sandbox/`) loads inside
  the custom body. **Decision (2026-12-01): everything moves to ActiveBits**; the UI will
  not use print.mycode.run / GitHub Pages. It will be inlined in the CDATA body or served
  by ActiveBits as a nested frame with a postMessage bridge to `CQ.setAnswer`.
- **Size:** a 2 MiB (2,097,152-char) answer saved, submitted and restored intact in
  **Review** mode on the submission page (fnv32 `71f29e3f` = expected for the
  deterministic 2048 KiB payload; `CQ.getInfo` reported `mode: "Review"`, divId 28).
  Buzz POSTs that answer to the custom URL on each render, so endpoint body limits must
  exceed the largest answer.
- **Grading:** on the submission page probe B (answered, no score prefix) shows **no
  points box**; probe A (no answer) shows 0/1. Buzz has no manual-grade box for an
  unscored custom answer, so scoring must come from the component. Only documented
  mechanism: answer prefix `score|` (`[score|]data`, "client-graded"). Scale
  (fraction vs points) and whether a teacher `setAnswer` in Review mode persists are
  untested.
- **Probe B (body as CDATA) renders as a live page.** Probe A (body as inline XHTML)
  renders as plain text: every child element is dropped and only the concatenated text
  nodes remain (the `<script>` source appears as text, and its `//<![CDATA[ … //]]>`
  wrappers were unwrapped to bare `//`). Buzz XML-parses the response and uses the
  **text content of `<body>`** as the HTML string. **Required body format: one CDATA
  section (or entity-escaped HTML).** The body must not contain `]]>`.
- `$QUESTIONID$` substitution works inside the body and inside script text (probe A text
  showed `var qid = '9'`).
- Probe B frame environment (Active mode, instructor preview): `location.origin` `null`,
  in an iframe, `typeof CQ === 'object'`, `CQ.getInfo` returned `mode: "Active"`,
  `version: ""` (the `<custom version="…">` attribute is **not** used), `divId: 10`,
  `question.data: ""`, `publicdata` undefined, `response: {"pointspossible":1}`, no saved
  answer.
- Pending: `score|` prefix scale and display, teacher re-score in Review mode,
  test-student (non-teacher) run.

## Checklist

- [x] Branch `feat-buzz-cq-probe`
- [x] Copy `probe-a.xml` / `probe-b.xml` byte-for-byte into `server/buzz-cq-probes/`
- [x] Redacted request-shape describer + decision-table tests
- [x] `ALL /buzz/cq/:probe` route + HTTP tests (GET/POST bytes, redaction, oversize,
      OPTIONS, 503, 429)
- [x] Smoke test against real `server.ts` (route precedes SPA fallback; no values logged)
- [x] Deploy and point a Buzz test question at `https://<activebits-host>/buzz/cq/probe-a`
      (instructor preview or test student only)
- [x] Record outcome: request + render (2026-12-01, PR #399 Render preview)
- [x] Body format: CDATA works, inline XHTML does not
- [x] Request format recorded (POST text/xml `<info>`; see Findings)
- [x] Save/restore works; nested iframe loads
- [x] 2 MiB save/restore intact; Review mode renders
- [ ] Grading: `1|` / `0.5|` prefix with 4-point question; teacher `setAnswer` in Review
- [ ] Design production endpoint: POST-capable, body discarded unread, CDATA body,
      UI hosted by ActiveBits (inline or nested frame) with `CQ.setAnswer` bridge
- [ ] Remove the probe (cleanup condition above)
