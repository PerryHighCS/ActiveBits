# Buzz custom questions (Type C)

ActiveBits work on serving Agilix Buzz Type C (Custom) assessment questions. The goal is a screenshot-response component for the AP CSP Personalized Project Reference. Buzz stores, reviews and grades the responses, so ActiveBits stores no student work.

| File | Purpose |
|---|---|
| [PROTOCOL.md](PROTOCOL.md) | The protocol: §0 is what is verified in live Buzz; later sections are earlier research and sources. |
| [TESTING.md](TESTING.md) | Test matrix, client-side scoring test, payload capacity sheet, results. |
| [`.agent/plans/buzz-custom-question-probe.md`](../../.agent/plans/buzz-custom-question-probe.md) | Working plan, probe contract and checklist. |

These docs moved here from PerryHighCS/codeprinter `public/buzz/sandbox/` on 2026-12-01. ActiveBits now hosts everything; print.mycode.run is no longer used.

## Screenshot question

`ALL /buzz/cq/screenshot` (or `…/screenshot.xml`) serves a reusable screenshot-response question. Students add up to 3 screenshots, which are saved in Buzz through `CQ.setAnswer`. ActiveBits stores nothing. Source: `server/buzz-cq/screenshot/` (the browser script is TypeScript, type-stripped and inlined at startup). Route: `server/routes/buzzCustomQuestionRoutes.ts`.

**Use one question per code section.** The instructions go in the Buzz question text, and the component is only the upload area. For the AP CSP Personalized Project Reference, create four Type C questions with the same `Custom:` URL:

```text
Type: C
Custom: https://<activebits-host>/buzz/cq/screenshot
1) Procedure (i): capture and paste the program code segment that defines your student-developed procedure. It must define the procedure's name and return type (if necessary), use one or more parameters that affect its functionality, and implement an algorithm with sequencing, selection and iteration. No comments; text at least 10-point.

Type: C
Custom: https://<activebits-host>/buzz/cq/screenshot
2) Procedure (ii): capture and paste the program code segment where your student-developed procedure is called.

Type: C
Custom: https://<activebits-host>/buzz/cq/screenshot
3) List (i): capture and paste the program code segment that shows how data has been stored in the list.

Type: C
Custom: https://<activebits-host>/buzz/cq/screenshot
4) List (ii): capture and paste the program code segment that shows the data in the same list being used as part of fulfilling the program's purpose.
```

| Topic | Behavior |
|---|---|
| Adding | Choose files, drag and drop, or paste (Ctrl+V / Cmd+V). PNG, JPEG, WebP or GIF; up to 3 per question. Each change is staged with `CQ.setAnswer`; students still use Buzz's Save/Submit. |
| Size | Images are downscaled to at most 1600 px. If an image is over about 630 K characters as a data URL (one third of a 1.9 M-character answer budget), it is re-encoded as WebP or JPEG, or shrunk further. Buzz round-trips at least 2 MiB per answer (PROTOCOL §0.5). |
| Modes | `Active`: editable. `Review` / `Print`: read-only. |
| Grading | Teacher-only, in **points**. Students never save a score. The endpoint serves grade controls only when Buzz's request says `isteacher="true"`. The teacher's *Save grade* writes `<points>\|<unchanged data>`, so Buzz shows the grade. An ungraded answer has no points box in Buzz. |
| Printing | Screenshots are full column width in every mode. In print, controls, grading and status are hidden and each screenshot stays on one page. Buzz's frame only grows, so the print layout must never be taller than the screen layout. |
| Answer format | `[<points>\|]ABSHOT1:{"v":1,"images":[{"src":"data:image/png;base64,…","width":W,"height":H}]}`; see `.agent/knowledge/data-contracts.md`. |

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
