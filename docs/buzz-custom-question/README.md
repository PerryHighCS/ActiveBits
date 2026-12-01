# Buzz custom questions (Type C)

ActiveBits work on serving Agilix Buzz Type C (Custom) assessment questions. The goal is a screenshot-response component for the AP CSP Personalized Project Reference. Buzz stores, reviews and grades the responses, so ActiveBits stores no student work.

| File | Purpose |
|---|---|
| [PROTOCOL.md](PROTOCOL.md) | The protocol: §0 is what is verified in live Buzz; later sections are earlier research and sources. |
| [TESTING.md](TESTING.md) | Test matrix, client-side scoring test, payload capacity sheet, results. |
| [`.agent/plans/buzz-custom-question-probe.md`](../../.agent/plans/buzz-custom-question-probe.md) | Working plan, probe contract and checklist. |

These docs moved here from PerryHighCS/codeprinter `public/buzz/sandbox/` on 2026-12-01. ActiveBits now hosts everything; print.mycode.run is no longer used.

## Probe endpoint (temporary diagnostic)

`ALL /buzz/cq/:probe` (`server/routes/buzzCustomQuestionProbeRoute.ts`) serves `probe-a` and `probe-b`, with or without a `.xml` suffix. Any method returns `200 application/xml` with the definition from `server/buzz-cq-probes/`. Use **probe B**: its body is CDATA, which is the format Buzz renders (PROTOCOL §0.3).

Each request writes one structured log line (`"component":"buzz-cq-probe"`). It contains the method, media type, header names, query-parameter names and the body's element/field/key **names and lengths, never values**.

## Testing in Buzz

Question (text-editor format):

```text
Type: C
Custom: https://<activebits-host>/buzz/cq/probe-b
1) Probe B
```

1. Use instructor preview or a test student. Never use real student accounts while probing.
2. Optional: in the Buzz page console, run `window.logCustomMessages = true` to log `CQ_setAnswer` and `CQ_updateHeight` messages.
3. The grey info box shows `CQ.getInfo()`: mode, divId, `question.data`, `publicdata`, `response`, and the saved answer's length and FNV-1a/32 fingerprint.
4. To save, type in the box or pick a generated payload, click **Save via CQ.setAnswer**, then use Buzz's own Save or Submit.
5. In the hosting logs, search for `"component":"buzz-cq-probe"` to see what Buzz sent.
6. Record results in [TESTING.md](TESTING.md).

The probe body still nests `https://print.mycode.run/buzz/sandbox/` as its iframe test; that frame isn't needed for any of the tests above. The probes are byte-for-byte copies of the codeprinter originals (provenance in `server/buzz-cq-probes/README.md`).
