# Buzz Custom Question (Type C) Probe Plan

## Status: Protocol confirmed in live Buzz; size and review-mode tests pending

## Goal

Discover how Agilix Buzz's **server** resolves a Type C question's `Custom:` URL into
the `question.custom = { body, display, version, publicdata, legacyexception }` object
that Buzz's front end renders in a `sandbox="allow-scripts"` srcdoc iframe. The end goal
is a screenshot-response component for the AP CSP Personalized Project Reference whose
answer is saved through `CQ.setAnswer`, so Buzz owns storage, review and grading.

Protocol docs moved from PerryHighCS/codeprinter to `docs/buzz-custom-question/`
(2026-12-01). Key facts: the browser never fetches the
custom URL; `getattempt` returned no `custom` object when the URL pointed at GitHub Pages,
which answers POST with 405.

## Contract (temporary diagnostic)

- Owner: Buzz CQ protocol discovery (this plan).
- Route: `ALL /buzz/cq/:probe` (`probe-a`, `probe-b`, optionally with a `.xml` suffix), registered in `server/server.ts`
  before the SPA fallback. Implementation: `server/routes/buzzCustomQuestionProbeRoute.ts`.
- Response: `200 application/xml; charset=utf-8`, `Cache-Control: no-store`,
  `Access-Control-Allow-Origin: *`, body byte-for-byte from
  `server/buzz-cq-probes/probe-{a,b}.xml` (CDATA bodies; A = student-side `score|`
  prefix and payload sizes, B = grade controls; originally copied from codeprinter
  `main` @ `d34fd7c9`, rewritten 2026-12-01).
  Same for every method; `OPTIONS` answers 204 preflight. Unknown probe → 404 (not
  logged); missing files → 503 plus a `probe-unavailable` log entry.
- Invariant: **no request value is logged or stored.** Logs carry method, normalized
  media type, declared length, header names, query-parameter names, and the body *shape*
  (XML element paths/attribute names/text lengths, form field names/value lengths with
  nested-XML shape, JSON key paths/types, multipart part names) from
  `server/routes/buzzProbeRequestShape.ts`. Names that look like identifiers are
  replaced (`#digits`, `#id`). Output is capped at 200 entries.
- Body handling: the route is registered **before** the app-wide body parsers and reads
  the raw stream itself (`readRequestBody`, 4 MB cap), so every content type, including
  large or malformed JSON, reaches it, and `req.body` is never used.
- Failure behavior: bodies over 4 MB are logged as `body-rejected` (`entity.too.large`) and
  still receive the probe, with `Connection: close`. Aborted/errored streams are logged as
  `body-rejected` too. Shape description is linear in input size (no regex over long
  attacker-controlled lines; closing-tag matching bounded by open-element counts).
- Rate limit: 120 requests/minute per client.
- Cleanup: remove the route, probe files and this plan's diagnostic section once the
  Buzz request/response contract is recorded and a production custom-question endpoint
  (or another resolution) replaces it.

## Findings

Recorded in [docs/buzz-custom-question/PROTOCOL.md §0](../../docs/buzz-custom-question/PROTOCOL.md)
(authoritative), with results in [TESTING.md](../../docs/buzz-custom-question/TESTING.md).
Summary: Buzz's server POSTs `text/xml` `<info>` (including the saved answer) to the
custom URL; `<body>` must be CDATA; `CQ` save/restore works up to at least 2 MiB; there
is no manual points box for an unscored answer, so `score|` client grading is next.
Decision: everything is hosted on ActiveBits (no print.mycode.run).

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
- [x] Move PROTOCOL/TESTING docs into `docs/buzz-custom-question/`
- [x] Rewrite probes: CDATA bodies, no external frame, A = score prefix, B = grade controls
- [x] Address CodeQL/CodeRabbit findings: stream body reader (no `req.body` type confusion),
      linear multipart scan, bounded closing-tag matching, probe before JSON parser,
      large-answer placeholder in probes
- [ ] Grading: `1|` / `0.5|` prefix with 4-point question; teacher `setAnswer` in Review
- [ ] Design production endpoint: POST-capable, body discarded unread, CDATA body,
      UI hosted by ActiveBits (inline or nested frame) with `CQ.setAnswer` bridge
- [ ] Remove the probe (cleanup condition above)
