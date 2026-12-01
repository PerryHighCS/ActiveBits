# Buzz Custom Question (Type C) Probe Plan

## Status: Diagnostic endpoint implemented; awaiting live Buzz test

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

## Checklist

- [x] Branch `feat-buzz-cq-probe`
- [x] Copy `probe-a.xml` / `probe-b.xml` byte-for-byte into `server/buzz-cq-probes/`
- [x] Redacted request-shape describer + decision-table tests
- [x] `ALL /buzz/cq/:probe` route + HTTP tests (GET/POST bytes, redaction, oversize,
      OPTIONS, 503, 429)
- [x] Smoke test against real `server.ts` (route precedes SPA fallback; no values logged)
- [ ] Deploy and point a Buzz test question at `https://<activebits-host>/buzz/cq/probe-a`
      (instructor preview or test student only)
- [ ] Record outcome: no request / request + render / request but no `custom` object
- [ ] If a request arrives: write the request format into codeprinter `PROTOCOL.md` and
      iterate on the `<custom>` response as needed
- [ ] If rendering works: run TESTING.md save/restore/size tests
- [ ] If no request arrives: contact Agilix support (PROTOCOL.md §6)
- [ ] Remove the probe (cleanup condition above)
