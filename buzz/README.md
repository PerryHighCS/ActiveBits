# ActiveBits Buzz integration

Agilix Buzz Type C (Custom) assessment questions served by ActiveBits. Buzz stores, reviews and grades every answer; ActiveBits stores no student work. First use: a screenshot-response question for the AP CSP Personalized Project Reference.

| Path | Purpose |
|---|---|
| `GET /buzz` | Catalog of question types with click-to-copy question text in Buzz's text-editor format. |
| `ALL /buzz/cq/<id>` (or `<id>.xml`) | `<custom>` definition for a registered question type. Buzz's server POSTs here on every render. Type options go in the query string, e.g. `?max=2`. |
| `ALL /buzz/cq/probe-a`, `probe-b` | Temporary protocol probe (below). |

| File | Purpose |
|---|---|
| [docs/PROTOCOL.md](docs/PROTOCOL.md) | The protocol: §0 is what is verified in live Buzz; later sections are earlier research and sources. |
| [docs/TESTING.md](docs/TESTING.md) | Test matrix, client-side scoring test, payload capacity sheet, results. |
| [`.agent/plans/buzz-screenshot-question.md`](../.agent/plans/buzz-screenshot-question.md) | Screenshot question plan and checklist. |
| [`.agent/plans/buzz-custom-question-probe.md`](../.agent/plans/buzz-custom-question-probe.md) | Probe plan, contract and checklist. |

The protocol docs moved here from PerryHighCS/codeprinter `public/buzz/sandbox/` on 2026-12-01. print.mycode.run is no longer used.

## Module layout

This is its own npm workspace (`activebits-buzz`). The server knows only `server/integrations/buzzIntegration.ts`, which imports `buzz/server/index.ts` at startup and calls `registerBuzzRoutes({ app })` before the app-wide body parsers. If the module is missing or fails to load, the loader logs `buzz-integration` and the rest of ActiveBits keeps running.

- Code uses `.ts` import specifiers and erasable TypeScript only, so Node runs it directly in production (native type stripping, no build step). `npm --workspace buzz test` runs on plain `node --test` to prove that.
- `server/`: `index.ts` (entry), `questionTypes.ts` (registry contract), `questionRoutes.ts` (endpoints), `viewer.ts` (reads only `<info isteacher mode>`), `customDefinition.ts` (CDATA wrapper), `catalog.ts` (`/buzz` page), `probe/`.
- `questions/<id>/index.ts` exports a `BuzzQuestionType`; `questions/<id>/client/` holds its browser script (TypeScript, DOM-only `tsconfig.client.json`, type-stripped and inlined), HTML and CSS.
- `playwright/`: real-browser specs, run by the root `npm run test:e2e`.

### Adding a question type

1. Create `questions/<id>/index.ts` exporting a `BuzzQuestionType`: a lowercase-hyphen `id`, `title`, `description`, at least one `preset` (copyable prompts), optional integer `options` (name, label, default, min, max), and `build(options)`. `build` returns the student and teacher `<custom>` definitions (use `buildCustomDefinition`; the body must not contain `]]>`).
   - Options are read from the `Custom:` URL query by `resolveQuestionOptions`. Missing or invalid values use the default, and unknown parameters are ignored.
   - The endpoint caches one definition per option set, and the catalog renders a labelled input for each option that rewrites the copy text.
2. Put browser code in `questions/<id>/client/`, written as an erasable-only script with no imports. Use `$QUESTIONID$` for element ids and call `window.CQ.getInfo` / `CQ.setAnswer`.
3. List the type in `questions/index.ts`. It then gets `/buzz/cq/<id>` and a catalog card. `validateQuestionTypes` rejects bad or duplicate ids at startup and in tests.
4. Document its answer format in `.agent/knowledge/data-contracts.md`. Add jsdom tests next to the client script and a Playwright spec when it relies on browser features.

## Screenshot question

`ALL /buzz/cq/screenshot` (or `…/screenshot.xml`) serves a reusable screenshot-response question. Students add screenshots (up to 3 by default, configurable per question) with an Add Image button, which are saved in Buzz through `CQ.setAnswer`. ActiveBits stores nothing. Source: `questions/screenshot/` (the browser script is TypeScript, type-stripped and inlined at startup).

**Use one question per code section.** The instructions go in the Buzz question text or in passages, and the component is only the upload area. On `/buzz`, copy one of these presets and paste it into the assessment's text editor:

- **Single question**: one `Type: C` question with a placeholder prompt.
- **AP CSP Personalized Project Reference (full assessment)**: the complete practice PPR, defined in `questions/screenshot/pprPreset.ts`. It has `Type: P` passages for the title, instructions and the Procedure and List headings (the first with `Options: MaintainQuestionOrder`), and four `Type: C` screenshot questions for procedure (i) with its requirement checklist, procedure (ii), list (i) and list (ii). Every `Custom:` URL is filled in from the host serving `/buzz` and the *Images allowed* setting. `pprPreset.fixture.txt` is the authored Buzz text it must reproduce.

| Topic | Behavior |
|---|---|
| Limit | Up to **3** screenshots by default. Set 1–6 per question with `?max=N` on the `Custom:` URL, or with the *Images allowed* setting on `/buzz`, which writes the URL for you. Missing or invalid values use 3. Lowering the limit later never hides screenshots a student already submitted. |
| Adding | **Add Image** button (file picker) or drag and drop anywhere on the question, which shows a dashed outline only while dragging. Pasting is deliberately unsupported, matching the AP PPR interface. PNG, JPEG, WebP or GIF; up to the question's limit. Each change is staged with `CQ.setAnswer`; students still use Buzz's Save/Submit. The status line shows only errors (and "Processing…" while an image is encoded). |
| Size | Images are downscaled to at most 1600 px. If an image is over its share of the 1.9 M-character answer budget (about 630 K characters at the default limit of 3, 315 K at 6), it is re-encoded as WebP or JPEG, or shrunk further. Buzz round-trips at least 2 MiB per answer (PROTOCOL §0.5). |
| Modes | `Active`: editable. `Review` / `Print`: read-only. |
| Grading | Teacher-only, in **points**. Students never save a score. The endpoint serves grade controls only when Buzz's request says `isteacher="true"`. The teacher's *Save grade* writes `<points>\|<unchanged data>`, so Buzz shows the grade. An ungraded answer has no points box in Buzz. |
| Printing | Review and Print show each screenshot at its natural size, never stretched (which would blur code), capped at the printable width (6.5 in) and one page tall (9 in). No borders; the first image starts at the top, and images are separated by a 12 px gap. While answering they show as centered thumbnails that open a lightbox. While answering, the question is a fixed 500 px tall on screen (not in print), so Buzz sizes the frame once. It uses that height: with no images yet the upload controls are centered vertically; once images are added the controls sit at the top and the thumbnails (up to 300×170) are centered in the space below. The lightbox covers that whole frame and shows the image at full size in a scroll area: arrow keys scroll it there and switch images elsewhere. Buzz never shrinks a frame (PROTOCOL §0a), so a fixed height keeps the lightbox from ever growing it, each with a red trash-can button in the top-right corner to remove it (accessible name "Remove image N"); the lightbox closes with a red × in its top-right corner, Escape, or a click outside it; printed thumbnails start at the left. As a hard guarantee, printed images are also capped at their share of the frame's own height (inside the frame `100vh` is the frame height), so printed content can never run past the frame onto the next question; images shrink only when they would otherwise overflow. Print hides controls, grade inputs and status (teachers keep the *Current grade* line), never enlarges anything, and hides the frame's scrollbars. **Why the caps:** Buzz sizes each frame on screen, never shrinks it, and Chrome prints each frame as one unbreakable block. So print must lay out at the same size as the screen. If images shrank on paper, the frame would keep its screen height and print the difference as blank space. If they grew (a Buzz column narrower than 6.5 in on screen), they would print past the frame over the next question. The script records each screenshot's on-screen width (`--abshot-screen-width`), and print never draws a screenshot wider than that. Buzz still decides page breaks between questions, so a frame that doesn't fit on the rest of a page moves to the next one, and a frame taller than a page is cut at the page edge. |
| Answer format | `[<points>\|]ABSHOT1:{"v":1,"images":[{"src":"data:image/png;base64,…","width":W,"height":H}]}`; see `.agent/knowledge/data-contracts.md`. |

## Probe endpoint (temporary diagnostic)

`ALL /buzz/cq/:probe` (`buzz/server/probe/probeRoute.ts`) serves `probe-a` and `probe-b`, with or without a `.xml` suffix. GET, POST and other methods return `200 application/xml` with the definition from `buzz/server/probe/`. An `OPTIONS` preflight returns `204` with CORS headers and no body. Both bodies are CDATA, which is the format Buzz renders (PROTOCOL §0.3).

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
6. Record results in [TESTING.md](docs/TESTING.md).

History of the probe files is in `buzz/server/probe/README.md`.
