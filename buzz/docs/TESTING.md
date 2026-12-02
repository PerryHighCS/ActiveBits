# Buzz Custom Question: Test Matrix

> **Probe removed (2026-12-02).** The `/buzz/cq/probe-a` and `probe-b` endpoints described here were a temporary discovery tool and have been removed; their code is in the git history (`buzz/server/probe/`, last present at commit `45af3a11`). References to them below are a record of how the findings were made.

Record every run. Leave a cell blank until you have actually tested it.

Moved here from PerryHighCS/codeprinter `public/buzz/sandbox/TESTING.md` on 2026-12-01 and rewritten around the ActiveBits probe endpoint (see [README.md](../README.md)). The original matrix targeted codeprinter's `index.html` sandbox page, which is not used any more. Findings go into [PROTOCOL.md §0](PROTOCOL.md#0-verified-end-to-end-in-live-buzz-2026-12-01--authoritative).

**Result codes:** `PASS`, `FAIL`, `PARTIAL`, `N/P` (not possible yet; say why), `—` (not run)
**Evidence:** `OBS` (seen directly in Buzz), `LOG` (ActiveBits `buzz-cq-probe` log line), `INF` (inferred; say from what)

Keep logs and screenshots free of student data. Use instructor preview or a test student account.

## Run log

| Run | Date | Buzz role(s) | Endpoint | Definition | Notes |
|---|---|---|---|---|---|
| 1 | 2026-12-01 | Instructor preview, then submission page | PR #399 Render preview | probe-a, probe-b | First live render; 2 MiB round trip |

## Test 0: Protocol observation

| Observation | Value |
|---|---|
| Request reaches the endpoint? | **Yes**, from Buzz's server (LOG) |
| HTTP method and content type | **`POST`, `text/xml`** (LOG) |
| Query string | none (LOG) |
| Request structure | `<info id mode isteacher>` → `question`, `item`, `submission/answer`, `response` (LOG; full shape in PROTOCOL §0.2) |
| Probe A rendered | Plain text: elements dropped, only text kept (OBS) |
| Probe B rendered | Live page (OBS) |
| Buzz console output with `logCustomMessages = true` | |
| **Conclusion** | **H1**: server POST; body must be CDATA |

## Integration tests

| # | Test | Procedure | Expected | Result | Evidence | Notes |
|---|---|---|---|---|---|---|
| 1 | Buzz loads the definition | Preview as instructor, then open as a test student. | Probe B renders with `typeof CQ: object`. | PASS (instructor) | OBS | Test student: — |
| 2 | Question configuration reaches the frame | Compare `CQ.getInfo()` (info box) with the definition. Try a text-editor `a.` line or question variables. | Record which channel carries config. | — | | `question.data` is `""` without config |
| 3 | Frame can talk to Buzz | `CQ.getInfo` / `CQ.setAnswer`; `window.logCustomMessages = true` in the Buzz top window. | `CQ_setAnswer` received. | PARTIAL | OBS | `CQ` present and saves work; message log not captured |
| 4 | Short text response saves | Type text, **Save via CQ.setAnswer**, then Buzz's own Save. Reload. | Info box shows `saved answer` with the same length and fnv32. | PASS | OBS | |
| 5 | Survives question navigation | Go to another question and back. | Same length and fnv32. | — | | |
| 6 | Survives closing and reopening | Save & exit, close the tab, reopen. | Same length and fnv32. | — | | |
| 7 | Survives switching browser/computer | Reopen the in-progress attempt elsewhere. | Same length and fnv32. | — | | |
| 8 | Two instances keep independent state | Two probe questions with different text. Reload. | Each restores its own answer. | — | | Needed for four PPR sections |
| 9 | Progressively larger payloads | See the capacity table. | Largest size that saves is recorded. | PARTIAL | OBS | 2 MiB passes; ceiling unknown |
| 10 | Restored checksums match | Compare the restored fnv32 with the reference table. | Match. | PASS (2 MiB) | OBS | |
| 11 | Assessment can be submitted | Submit the attempt. | Buzz accepts it. | PASS | OBS | 2 MiB answer submitted |
| 12 | Instructor can grade it | Open the submission/grading view. | A way to score the custom question. | FAIL | OBS | No points box for answered probe B; probe A (no answer) showed 0/1. See Test G |
| 13 | Instructor can view the saved response | Open the student's attempt. | Renders with `mode: Review` and the answer. | PASS | OBS | Submission page, divId 28 |
| 14 | Student can review the submitted response | As the student, open the submitted attempt. | Same as 13. | — | | |
| 15 | Read-only review detected | In 13 and 14, check `mode` and whether `setAnswer` changes anything. | `mode: Review`; saving disabled or ignored. | PARTIAL | OBS | `mode: Review` is exposed; whether `setAnswer` persists in Review is untested (Test G step 5) |
| 16 | Cannot access other responses | Assessment with an Essay question plus a probe; inspect `CQ.getInfo()`. | No other question's data. | — | | Note: the server-side POST carries item-level data (§0.2) |

## Test G: client-side scoring

Buzz shows no manual points box for an unscored custom answer (Test 12). The documented answer format `[score|]data` lets a client-graded question send its own score. In every step, watch the info box's `response` line for a `pointsassigned` value.

1. Set the question to **4 points**, if possible, so a fraction and a point count give different results.
2. **Probe A**, student (preview): Score prefix **1**, **Save via CQ.setAnswer**, then save and submit. Record the score Buzz shows: 4/4 means a 0–1 fraction, and 1/4 means points.
3. Probe A, new attempt: Score prefix **0.5**. Record the score.
4. On the submission page, check that `saved answer` shows the `score prefix` and that `response` has `pointsassigned`.
5. **Probe B**: as the student, save an unscored answer and submit. As the teacher on the submission page (Review mode), enter **0.75**, click **Save grade**, then reload. Does `saved answer` show `score prefix 0.75`? Does the grade change?

| Step | Answer sent | Score shown | `saved answer` in Review | Notes |
|---|---|---|---|---|
| 2 | probe A, prefix `1` | Shown as the grade | | Scale reported as **points** (2026-12-01) |
| 3 | probe A, prefix `0.5` | | | |
| 5 | probe B, *Save grade* `0.75` (teacher, Review) | Not yet testable | | Instructor view reset after the quiz |

## Payload capacity

Probe A's **Payload** list produces deterministic ASCII payloads: header `BCQS1;n=<chars>;seed=probe;cs=safe;`, xorshift32 seeded `2463534242`. The info box reports the length and an FNV-1a/32 fingerprint of the data after any score prefix. Compare it with the reference.

| Requested | Chars | Reference fnv32 | Save | Restored fnv32 | Match | Notes |
|---|---|---|---|---|---|---|
| 1 KiB | 1024 | `81a9bcd9` | | | | |
| 16 KiB | 16384 | `c8ac4ec2` | | | | |
| 64 KiB | 65536 | `7cd18cdb` | | | | |
| 256 KiB | 262144 | `c07a4735` | | | | |
| 1 MiB | 1048576 | `e79e1392` | | | | |
| 2 MiB | 2097152 | `71f29e3f` | PASS | `71f29e3f` | ✓ | Restored in Review mode, submission page |

To size the screenshot component: a 1–2 MB PNG becomes about 1.4–2.7 MB as a base64 data URL. Four PPR sections are four separate questions, each with its own answer. Buzz also POSTs each saved answer to the endpoint on every render (PROTOCOL §0.2).

## Milestones

| Milestone | Criterion | Status | Date |
|---|---|---|---|
| 1 | Definition loads in a Buzz assessment and the loading model is known | Done | 2026-12-01 |
| 2 | Short text response saves and restores through Buzz | Done (Test 4; 5–7 pending) | 2026-12-01 |
| 3 | Payload capacity known, and instructor can retrieve and grade responses | Partial: 2 MiB OK, viewable; grading open | |
