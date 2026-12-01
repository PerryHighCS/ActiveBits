# Buzz custom questions (Type C)

ActiveBits work on serving Agilix Buzz Type C (Custom) assessment questions. The goal is a screenshot-response component for the AP CSP Personalized Project Reference. Buzz stores, reviews and grades the responses, so ActiveBits stores no student work.

| File | Purpose |
|---|---|
| [PROTOCOL.md](PROTOCOL.md) | The protocol: §0 is what is verified in live Buzz; later sections are earlier research and sources. |
| [TESTING.md](TESTING.md) | Test matrix, client-side scoring test, payload capacity sheet, results. |
| [`.agent/plans/buzz-custom-question-probe.md`](../../.agent/plans/buzz-custom-question-probe.md) | Working plan, probe contract and checklist. |

These docs moved here from PerryHighCS/codeprinter `public/buzz/sandbox/` on 2026-12-01. ActiveBits now hosts everything; print.mycode.run is no longer used.

## Probe endpoint (temporary diagnostic)

`ALL /buzz/cq/:probe` (`server/routes/buzzCustomQuestionProbeRoute.ts`) serves `probe-a` and `probe-b`, with or without a `.xml` suffix. Any method returns `200 application/xml` with the definition from `server/buzz-cq-probes/`. Both bodies are CDATA, which is the format Buzz renders (PROTOCOL §0.3).

| Probe | Use it to test |
|---|---|
| `probe-a` | Student-side scoring: pick a score prefix (none, 0–4) and save `score\|text`, or a generated payload for size tests. |
| `probe-b` | Grade controls: save an unscored answer, then use *Save grade* (`score\|<saved data>`) or *Clear grade*, from Active or Review mode. |

Each request writes one structured log line (`"component":"buzz-cq-probe"`). It contains the method, media type, header names, query-parameter names and the body's element/field/key **names and lengths, never values**.

## Testing in Buzz

Question (text-editor format):

```text
Type: C
Custom: https://<activebits-host>/buzz/cq/probe-a
1) Probe A
```

1. Use instructor preview or a test student. Never use real student accounts while probing.
2. Optional: in the Buzz page console, run `window.logCustomMessages = true` to log `CQ_setAnswer` and `CQ_updateHeight` messages.
3. The grey info box shows `CQ.getInfo()`: mode, divId, `question.flags`, `question.data`, `publicdata`, `response` (watch for `pointsassigned`), and the saved answer's score prefix, length and FNV-1a/32 fingerprint.
4. To save, click the probe's save button, then use Buzz's own Save or Submit. `CQ.setAnswer` only stages the answer.
5. In the hosting logs, search for `"component":"buzz-cq-probe"` to see what Buzz sent.
6. Record results in [TESTING.md](TESTING.md).

History of the probe files is in `server/buzz-cq-probes/README.md`.
