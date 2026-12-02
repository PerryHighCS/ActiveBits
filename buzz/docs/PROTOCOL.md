# Buzz Custom Question Protocol: Findings

> **Probe removed (2026-12-02).** The `/buzz/cq/probe-a` and `probe-b` endpoints described here were a temporary discovery tool and have been removed; their code is in the git history (`buzz/server/probe/`, last present at commit `45af3a11`). References to them below are a record of how the findings were made.

Status as of **2026-12-01**: **A custom question definition served by ActiveBits renders, saves and restores in live Buzz.** Section 0 is the current, authoritative contract. Sections 1–7 are the earlier research and are kept for their sources and reasoning. Where they disagree with section 0, section 0 wins. This file separates what Agilix documents, what we have checked ourselves, and what is still a guess.

Moved here from PerryHighCS/codeprinter `public/buzz/sandbox/` on 2026-12-01. ActiveBits now hosts all custom-question work; print.mycode.run / GitHub Pages is no longer part of the design. Related: [TESTING.md](TESTING.md) (results), [README.md](../README.md) (question catalog and test procedure), and the probe plan in [`.agent/plans/complete/buzz-custom-question-probe.md`](../../.agent/plans/complete/buzz-custom-question-probe.md).

## Evidence labels

| Label | Meaning |
|---|---|
| **[API-DOC]** | Current Buzz API reference at `api.agilixbuzz.com/docs`, read directly. |
| **[SUPPORT-DOC]** | Agilix support center (`support.agilix.com`). The site returns HTTP 403 to automated requests, so this content comes **from search-engine excerpts only**. Read the original pages in a browser to confirm. |
| **[LEGACY-DOC]** | BrainHoney documentation (`help.brainhoney.com`). BrainHoney is the predecessor of Buzz. Its host no longer resolves and the Wayback Machine was offline during this research, so this content also comes **from search excerpts only**. It is unknown whether current Buzz still works this way. |
| **[VERIFIED]** | Checked directly by us, with the date. |
| **[HYPOTHESIS]** | Our inference. Not confirmed. |
| **[UNKNOWN]** | Open question. |

---

## 0. Verified end to end in live Buzz (2026-12-01) — authoritative

Method: the ActiveBits probe endpoint `ALL /buzz/cq/:probe` (PR #399 Render preview) answered Buzz's request with the `probe-a` / `probe-b` `<custom>` definitions and logged only the redacted *shape* of each request. All results are from instructor preview. **[VERIFIED]**

### 0.1 How Buzz loads the definition

- **Buzz's server POSTs to the `Custom:` URL** with `Content-Type: text/xml` and no query string. It adds no custom headers of its own; the only extra headers came from Render and Cloudflare. This is hypothesis H1 in section 4.
- So **a static host cannot serve the definition** (GitHub Pages answers POST with 405, which explains the earlier failure). It needs a POST-capable endpoint.
- The endpoint responded `200 application/xml; charset=utf-8` with the same bytes for every method. Both `…/probe-a` and `…/probe-a.xml` URLs work, because the probe accepts the suffix.

### 0.2 Request body

Element and attribute names only. Values were never logged.

```
<info id mode isteacher>
  <question questionid version flags schema partial actualentityid resourceentityid
            creationby creationdate modifiedby modifieddate>
    <body/>                      question text from the text editor
    <customurl/>                 the Custom: URL
    <interaction type/>
  </question>
  <item id version actualentityid resourceentityid derivativedepth origindepth
        creationby creationdate modifiedby modifieddate>
    <data> type parent sequence title href timetocomplete category categorysequence
           period[inherit] groupsetid projectgroupsetid gradable weight gradeentry
           gradeentry2 inputtable[inherit] dropbox2[…] completiontrigger xapi[…] flags
           questions/question[id]* examflags attemptlimit meta-proctor </data>
  </item>
  <submission partid type>
    <answer/>                    the student's saved answer
    <attemptquestion id version> <attemptpossible/> </attemptquestion>
  </submission>
  <response foreignid pointspossible type/>
</info>
```

- **Privacy consequence:** `submission/answer` carries the student's saved answer, so Buzz POSTs the student's work to the custom URL **every time the question renders**. With a screenshot answer that can be megabytes per load. A production endpoint must **not parse, log or store the body**, and its body-size limit must exceed the largest answer.
- `info@isteacher` matters: it is the only signal of who is viewing (`CQ.getInfo()` has no role), so the endpoint logs it. (The screenshot question used it to serve teacher grade controls until 2026-12-02; it now serves one definition.) `info@mode` is optional for the server, because the frame also reads the mode from `CQ.getInfo()`.

### 0.3 Response format

- Buzz XML-parses the response and uses the **text content of `<body>`** as the question's HTML.
  - Probe A (body as inline XHTML elements) rendered as **plain text**: every element was dropped, only the concatenated text nodes survived, and the script's `//<![CDATA[ … //]]>` wrappers were unwrapped to bare `//`.
  - Probe B (body as one **CDATA section**) rendered as a **live page**.
  - **Rule: put the body HTML in one CDATA section** (entity-escaped HTML should also work). The HTML must not contain `]]>`.
- `<display>Active,Review,Print,ShowBody</display>` worked (the frame rendered in Active and Review mode).
- The `<custom version="…">` attribute is **not** used: `CQ.getInfo().version` was `""`.
- `$QUESTIONID$` is replaced in the body, including inside script text, with the per-question div id (`9`, `10` and `28` were seen).

### 0.4 Frame environment (`CQ.getInfo()`, probe B)

| Field | Active (taking) | Review (submission page) |
|---|---|---|
| `location.origin` | `null`, in an iframe | same |
| `typeof CQ` | `object` | same |
| `mode` | `Active` | `Review` |
| `version` | `""` | `""` |
| `question.data` | `""` | `""` |
| `submission.attempt.publicdata` | undefined | undefined |
| `response` | `{"pointspossible":1}` | `{"pointspossible":1}` |
| `submission.answer` | none, or the saved answer | the saved answer |

- A **nested iframe** to an external HTTPS page loads inside the custom body. That page inherits the `allow-scripts`-only sandbox.

### 0.5 Saving and size

- `CQ.setAnswer(id, answer)` followed by the normal attempt save **persists**, and the answer comes back in `submission.answer` on reload.
- **A 2 MiB answer (2,097,152 chars) saved, submitted and restored intact**, in Review mode on the submission page. Its FNV-1a/32 `71f29e3f` matches the deterministic probe payload (see [TESTING.md](TESTING.md#payload-capacity)). Larger sizes are untested.

### 0.6 Grading

- **2026-12-02, instructor grader:** the grader shows Buzz's own **Points** entry for each screenshot question (also on the printout), and saving a grade from inside the question there did **not** change the score. The screenshot question's in-question grading was removed; teachers grade with the Points box. The notes below are the earlier probe findings.

- On the submission page, **an answered question with no score prefix shows no points box.** Probe A (no answer) showed `0/1`. Buzz gives no manual-grade box for an unscored custom answer, so the score has to come from the component.
- **The answer prefix `score|` sets the grade** (`[score|]data`, "client-graded", §2.2). Verified 2026-12-01 with both probes. The user reports the score is in **points**, not a fraction.
- Untested: whether a teacher's `CQ.setAnswer` from Review mode persists after the attempt is submitted. The instructor view reset during testing. Test procedure: [TESTING.md](TESTING.md#test-g-client-side-scoring).
- **Trust:** the score is whatever the frame saves. A student who can run script in the frame (DevTools) can set their own score. Treat grades as teacher-reviewed, not tamper-proof.

---

## 0a. Verified in Buzz's front-end code (2026-12-01)

Sources: the DOM of a live Buzz assessment preview with `Custom: https://print.mycode.run/buzz/sandbox/?instance=1&…`, plus Buzz's shipped front-end code (`assets/vendor/custom-question-wrapper.js` and the main Angular chunk, class `y6` / component `lib-custom-question`). **[VERIFIED]**

- **The browser never requests the custom URL.** No Buzz front-end code fetches `customurl`. It is only edited, echoed, and used to switch the question into custom mode. The renderer reads a **server-provided** `question.custom = { body, display, version, publicdata, legacyexception }`.
- **`getattempt` response for our question** (`Custom: https://print.mycode.run/buzz/sandbox/?instance=1&…`): `interaction: { type: "custom", flags: 0, data: "" }`, `customUrl: { name: "<our URL>" }`, `submission: {}`, and **no `custom` object at all**. So the server either never fetched the URL or failed to turn the response into a definition. We cannot tell which from the client. GitHub Pages keeps no access logs we can see.
- The shape `customUrl: { name: … }` hints that the value may also be a **registered name** rather than a URL. Compare the Adaptive Assessment docs, where the item value "is either a url or a predefined name" defined in a domain customization. **[HYPOTHESIS]**
- With no `custom.body`, Buzz still renders the custom frame for `type: custom`, with an empty `<div id='<n>'>`. That is what we saw.
- **Rendering (current "v2" path, used unless `custom.legacyexception` is set):** Buzz replaces the placeholder with
  `<iframe class="custom-question-frame" srcdoc="…" sandbox="allow-scripts">`. The frame has an opaque `null` origin, so no same-origin access, forms, popups or downloads. The `srcdoc` contains:
  1. `var CQ_DATA = { infoJson: '<JSON>', uid: 'agxCQ_<n>', origin: '<buzz origin>' }`
  2. `<script src="{xliBase}/vendor/custom-question-wrapper.js">` followed by `new CustomQuestionWrapper(window)`
  3. `<body><div id='<n>'>${custom.body}</div></body>`, where every `$QUESTIONID$` in the body has been replaced by `<n>`.
- The frame is rendered only when **`custom.display.ShowBody`** is truthy. It was rendered in our test, so the server set `ShowBody` even though the body was empty.
- **`window.CQ` inside the frame** (the wrapper):
  - `CQ.getInfo()` returns the parsed `infoJson`: `{ divId, version, mode: "Active"|…, question: { body, type: "Custom", texttype, maxfiles, filetypes, flags, data /* interaction.data */, choices, answers, left, right }, submission: { answer /* previously saved answer */, attempt: { parameters, choices, publicdata }, attachments }, response: { pointspossible, pointsassigned } }`.
  - `CQ.setAnswer(id, answer)` calls `parent.postMessage({ name: 'CQ_setAnswer', uid, data: { id, answer } }, '*')`.
  - `CQ.onBeforeSave()` is deprecated and does nothing.
  - The wrapper itself sends `CQ_updateHeight { height }` every second when the body height changes.
  - If `window.logCustomMessages` is set in the frame, it logs what it sends. In the Buzz top window, the same flag logs what Buzz receives.
- **Buzz host message handling:** a message is ignored unless `event.origin === 'null'`, `data.name` and `data.data` are present, and `data.uid === 'agxCQ_<n>'`.
  - `CQ_setAnswer`: the `id` argument is **ignored**. If `answer` differs from the current one, Buzz stores it in `question.submission.answer` and calls `notifyChange()`, which is the normal attempt-save path. For `custom` questions there is no further transformation.
  - `CQ_updateHeight`: the frame only grows (`height + 5` px).
- **Implications:**
  - Persistence, review and grading all go through Buzz's normal `submission.answer`. No external storage is needed.
  - The definition must come from something Buzz's **server** can fetch and parse into `body` and `display`. The XML schema and the HTTP method the server uses are still **[UNKNOWN]**. That is what `probe-a.xml` (body as inline XHTML) and `probe-b.xml` (body as CDATA) test.
  - The custom body can contain inline `<script>`, because the frame allows scripts. A static app could either be inlined in the body or loaded as a nested iframe, which inherits the `allow-scripts`-only sandbox, with a small `postMessage` bridge to `CQ.setAnswer`.
  - Our `index.html` sandbox is **not** what Buzz loads. It is only useful as a nested frame inside a working `custom.body`.

## 1. Bottom line (original pre-test analysis)

1. Buzz custom questions are **real and documented at the data level**: a `customurl`, opaque `interaction.data`, and a stored answer string. **[API-DOC]**
2. The only documented **runtime contract** is the legacy BrainHoney one. The assessment player **POSTs XML from the server to the custom URL**. The URL must return a `<custom>` XML document whose inline HTML/JavaScript calls a **`CQ` JavaScript API** (`CQ.setAnswer(id, answer)` and others) to store the student's answer. **[LEGACY-DOC]**
3. If Buzz still uses that model, **GitHub Pages cannot be the custom URL directly**. It answers POST requests with **HTTP 405**. **[VERIFIED 2026-12-01]**
4. Nothing we found documents an **iframe + `postMessage`** protocol for custom *questions*. Agilix documents `postMessage` only for other custom iframes (menu entries, toolbar buttons, SCOs), and only for idle-timeout keepalive. **[SUPPORT-DOC]**
5. The first experiment therefore has to find out **how Buzz fetches the custom URL** (section 4) before any submission code is written. The sandbox is built to answer that question from whichever side it lands on.

---

## 2. Documented facts

### 2.1 Question definition

- The text editor supports question **Type `C` (Custom)**. Its **`Custom`** property takes a "URL or path" to "use custom rendering for the question". The docs show an example with `Type: C` and a `Custom:` line pointing at a web server, and say variables can be used to add question data. **[SUPPORT-DOC]**
- Agilix describes custom questions as ranging "from simple formatting overrides of standard questions to complete custom-question rendering and grading systems hosted on external servers". **[SUPPORT-DOC]**
- Question XML schema (`Schema/Question`): **[API-DOC]**
  - `customurl`: "Url to webserver **or path to resource** that contains the definition for a custom question."
  - `interaction.type = custom`
  - `interaction.data`: "Opaque data for custom questions."
  - `interaction.flags` includes `UnsafeHtml (0x2000)`: "Displays unfiltered HTML in question body. Usually the API server filters the HTML to prevent unsafe HTML." This matters for any approach that puts `<script>` or `<iframe>` into question HTML.
  - `PutQuestions` can set all of the above through the API.
- `GetAttempt` and `GetAttemptReview` return an interaction `data` field described as "Custom question data". **[API-DOC]**

### 2.2 Response storage

- `Schema/Submission`, `submission.answer` for `custom` interactions: **`[score|]data`**, meaning "Optional score and vertical bar for client-graded questions, followed by question-specific data string." **[API-DOC]**
  - **Design implication:** a response that starts with digits followed by `|` could be read as a score. Sandbox payloads start with `BCQS1;` to rule this out. The screenshot component should use a non-numeric prefix too.
- `Schema/AttemptQuestion` has `customversion`, `customgrade` (a "Webservice URL to grade this question"), `custompublicdata` and `customprivatedata`. These hold attempt-specific data for the custom question. **[API-DOC]**
- **No documented size limit** for `answer`, `custompublicdata`, or `customprivatedata`. **[UNKNOWN]**

### 2.3 Legacy runtime model (BrainHoney)

All points in this section are **[LEGACY-DOC]** and come from search excerpts of `CQ_Overview`, `CQ_WSAPI`, `CQ_WebExample` and `CQ_JSAPI`.

- "The assessment player **posts XML to a web service URL**, which the question defines, to render the question." The response says how to render the question and how to grade the student's response.
- The web service returns an XML document described as **`<custom>`**. Its **`body`** element "contains the HTML and Javascript that renders the question, stores student answers, and optionally scores them."
- A **`display`** element lists supported rendering modes, comma-separated. Values seen include `Active`, `Review`, `Print`, `PrintKey`, `Template` and `ShowBody`.
  - `Active`: the student is taking the exam. An Active-mode question **may already contain an answer** (saved and continued), so the docs say to always render the answer.
  - `Review`: the user is reviewing answers and feedback.
  - The web-service request has an `active` value that is `true` in Active mode and `false` in Review.
- **JavaScript API.** All methods start with `CQ.`:
  - `CQ.setAnswer($id$, answer)` is "the one common required feature of all questions". `$id$` is a template placeholder for the question id. A client-side scorer can pass a score in the same call.
  - `CQ.getInfo` retrieves information about the question. Externally hosted questions usually skip it because the web-service request already carries the details. A Connexus EMS guide, which uses the same format, says `publicdata` is sent to the client "for use with CQ.getInfo", in Active mode only.
  - `CQ.onBeforeSave(callback)` lets the answer be written only on save or submit instead of on every change.
  - The editor preview's `CQ.setAnswer` shows the answer in an `alert` for troubleshooting.
- **Scoring:** the `<custom>` document can name a score web service. **"Without it BrainHoney routes the question to the instructor for manual grading."** This is the behavior we want for screenshots.
- Because students cannot see the server-to-server POSTs, BrainHoney "does not filter out any information, like the correct answer, from the web-service posts".
- The full `<custom>` XML schema, the request field names, and the `CQ.getInfo` return shape were **not recovered**. **[UNKNOWN]**

### 2.4 Scripts in question and template HTML

- Assessment Templates: Buzz **does not load external `.js` or `.css` files**. **Inline** `<script>` and `<style>` are allowed, at the author's own risk. In a community thread, an Agilix team member recommended inline JavaScript for an interactive question. **[SUPPORT-DOC]**

### 2.5 Iframe messaging (documented for other integrations)

- "How do I keep idle timeout updated in iframes?": custom iframes such as **Main Menu entries, top-level toolbar buttons and SCOs** can send `window.top.postMessage({"name": "ResetIdle"}, '*')`. Buzz checks idle state once a minute, so a once-per-minute debounce is fine. **[SUPPORT-DOC]**
- **`window.logCustomMessages = true`**, set in the **Buzz page's own console**, logs all such custom messages. `window.logLtiMessages = true` does the same for LTI messages. **[SUPPORT-DOC]**
- It is **[UNKNOWN]** whether custom *questions* are iframes at all, or whether `logCustomMessages` covers them. Setting the flag inside the sandbox frame does nothing. It is a Buzz top-window flag.
- A community thread (date not checked) reports that the BrainHoney Data Exchange JavaScript API for Custom Activities did not work in Buzz. **[SUPPORT-DOC]** This suggests some legacy client APIs did not carry over, so the `CQ` API may not have either. **[HYPOTHESIS]**

### 2.6 Hosting facts

All checked against the existing `https://print.mycode.run/ppr/`. **[VERIFIED 2026-12-01]**

| Check | Result | Consequence |
|---|---|---|
| `GET` | 200 | Browsers and servers can fetch static files. |
| `POST` | **405 Method Not Allowed** | Cannot serve as a legacy web-service custom URL. |
| `X-Frame-Options` / CSP `frame-ancestors` | absent | Buzz can embed the page in an iframe. |
| `Access-Control-Allow-Origin` | `*` | Browser JavaScript on Buzz origins can `fetch()` our files. |

---

## 3. Sandbox observations (local only)

> Historical: about codeprinter's `index.html` sandbox page, which was not moved to ActiveBits.

**[VERIFIED 2026-12-01, headless Chromium, simulated hosts — not Buzz]**

- Standalone: the simulated adapter round-trips 4 KiB, and the restored SHA-256 matches.
- Cross-origin iframe: a fake parent's messages are captured with origin, sender, structure and size. Sensitive keys (`token`, `email`, `firstName`) are redacted in the log and in the JSON export. The parent is correctly reported as not accessible. `ResetIdle` reaches the parent.
- Same-origin host that defines a `window.CQ` stub: the sandbox detects it, reads `getInfo()`, and calls `setAnswer(id, text)` only when the button is pressed.
- Payload SHA-256 values match Node's `crypto` for 1 KiB and 2 MiB. The JavaScript fallback hash matches Web Crypto. The 2 MiB "safe" payload gzips to about 82% of its size, so it does not compress trivially.

---

## 4. How might Buzz load the custom URL? (resolved: H1)

> **Resolved 2026-12-01 (§0.1): H1.** Buzz's server POSTs `text/xml` and expects `<custom>` XML back. The table is kept for the record.

| # | Hypothesis | What the sandbox shows | What the browser Network tab shows | Static hosting viable? |
|---|---|---|---|---|
| **H1** | Buzz **server** POSTs XML to the URL and expects `<custom>` XML back (legacy model). | Nothing loads. Buzz shows an error or an empty question. | **No** request from the browser to `print.mycode.run`. | **No** (405). Needs a server, or H4. |
| **H2** | Buzz embeds the URL in an **iframe**. | Sandbox appears. "Hosting mode: Embedded in an iframe". Ancestor origins show the Buzz domain. Any messages are logged. | A `document` request to `print.mycode.run/buzz/sandbox/?instance=…`. | **Yes**, but persistence depends on a messaging contract no one has documented. |
| **H3** | Buzz **browser JavaScript fetches** the URL (XHR/fetch GET) and parses it as a definition. | Our HTML is not valid `<custom>` XML, so it likely fails to render. Possibly the raw text appears. | An `xhr`/`fetch` request to `print.mycode.run`. | **Maybe.** A static `<custom>` XML file could work if the schema is known. |
| **H4** | "Path to resource" means a **file stored in the Buzz course** (course resources). | Not applicable to an external URL. | Requests stay on Buzz origins. | **Yes, without any external host for the definition.** |
| **H5** | Buzz **inlines** fetched HTML into the assessment page. | "Own document (marker present): no". Origin = Buzz domain. Possibly the `CQ` API is found and non-standard globals are listed. | Request type depends on the fetch. | Possibly, subject to HTML filtering and `UnsafeHtml`. |

**How it was decided:** the browser made no request (§0a). The ActiveBits probe endpoint logged a server-side `POST text/xml` (§0.1).

---

## 5. Candidate architectures

> **Chosen 2026-12-01: B, hosted entirely on ActiveBits.** An ActiveBits endpoint accepts Buzz's POST, discards the body unread, and returns a `<custom>` definition whose CDATA body holds the UI. The UI is either inlined or an ActiveBits-served nested frame with a `postMessage` bridge to `CQ.setAnswer`. Persistence and review go through Buzz (§0.5). Grading is still open (§0.6). The print.mycode.run references below are historical.

**[HYPOTHESIS]** As originally written (pre-test):

- **A. Iframe-only (H2 with a Buzz message contract).** Only possible if Buzz turns out to send or accept messages to custom-question iframes. Nothing documents this today.
- **B. Inline bridge (H1/H4/H5 with a working `CQ` API).** Store a `<custom>` definition where Buzz can read it: a Buzz course resource (H4) or, if needed, a tiny server (H1). Its inline `body` script would embed `https://print.mycode.run/...` in an iframe and relay between the two with **our own** `postMessage` protocol, checking the origin on both sides. It would call `CQ.setAnswer(id, data)` on save or `CQ.onBeforeSave`, and in Review mode pass the stored answer back down to the iframe. Buzz would handle persistence, auth and grading. The app stays static. This depends on: (1) `CQ` still existing in Buzz; (2) inline script surviving HTML filtering, possibly with `UnsafeHtml` set; (3) answer size limits that fit screenshots.
- **C. Native fallback.** Buzz has a native **`fileupload`** interaction (`PutAttemptFile` / `GetAttemptFile`) **[API-DOC]**, and Assignments that accept images. If custom questions are a dead end, the PPR tool could stay standalone and only make the PDF download/upload smoother.

---

## 6. Open questions

Status 2026-12-01: answered items are marked, with the section that answers them.

1. ~~Which hypothesis in section 4 is true for current Buzz?~~ **H1** (§0.1).
2. ~~Does the `CQ` JavaScript API exist in current Buzz?~~ Yes (§0a, §0.4).
3. Request structure: answered (§0.2). Response: `body` (CDATA) and `display` work (§0.3). The rest of the `<custom>` schema (score service, `publicdata`, version source) is still unknown.
4. How does the text-editor line `a. {…}` (answer definition) map onto a Type C question: `interaction.data`, `answer`, or neither?
5. Do text-editor variables reach the custom URL, and how?
6. Maximum size of a custom `answer`: **at least 2 MiB, unchanged on round trip** for the safe charset (§0.5). The ceiling, stress characters and `custompublicdata`/`customprivatedata` are untested.
7. Does a custom question with no score service land in the manual grading queue? **Apparently not**: no points box for an unscored answer (§0.6). Client-side `score|` is the next test.
8. Instructor submission page: renders with `mode: "Review"` and the saved answer (§0.4). Student review: untested.
9. ~~Is HTML filtering applied to `<custom>` bodies?~~ Not to a CDATA body: inline `<script>` and `<iframe>` ran without `UnsafeHtml` (§0.3).
10. Can a custom question see other questions' responses? Expected: no. To be confirmed by Test 16.

### Suggested questions for Agilix support

Questions (1)–(3) are now answered by testing, and (4) partly (at least 2 MiB). Still worth asking: the answer size limit, the `[score|]data` score scale, and how instructors grade custom answers manually.

> We want a Type C custom assessment question whose UI is a static page on our own HTTPS domain. (1) Does the current Buzz player fetch the `Custom:` URL from the server (POST, legacy BrainHoney web-service model), fetch it from the browser, or embed it in an iframe? (2) Is the `CQ` JavaScript API (`CQ.setAnswer`, `CQ.getInfo`, `CQ.onBeforeSave`) still supported, and where is it documented? (3) Can the custom definition be a file in course resources ("path to resource")? (4) What is the size limit for a custom question answer? (5) Can you share the current `<custom>` XML schema and the web-service request format?

---

## 7. Sources

- Buzz API: [Question schema](https://api.agilixbuzz.com/docs/entry/Schema/Question.md), [Submission schema](https://api.agilixbuzz.com/docs/entry/Schema/Submission.md), [Attempt Question schema](https://api.agilixbuzz.com/docs/entry/Schema/AttemptQuestion.md), [InteractionFlags](https://api.agilixbuzz.com/docs/entry/Enum/InteractionFlags.md), [GetAttempt](https://api.agilixbuzz.com/docs/entry/Command/GetAttempt.md), [GetAttemptReview](https://api.agilixbuzz.com/docs/entry/Command/GetAttemptReview.md), [PutQuestions](https://api.agilixbuzz.com/docs/entry/Command/PutQuestions.md), [Adaptive Assessment overview](https://api.agilixbuzz.com/docs/entry/Concept/Adaptive/Overview.md) (it points to Custom Questions for per-question rendering), [doc index](https://api.agilixbuzz.com/llms.txt)
- Agilix support (search excerpts): [Text editor for questions](https://support.agilix.com/hc/en-us/articles/209133326-How-do-I-use-the-assessment-practice-questions-Text-editor-), [Create questions](https://support.agilix.com/hc/en-us/articles/204820049-How-do-I-create-questions-for-Assessment-and-Practice-questions-activities), [Idle timeout in iframes](https://support.agilix.com/hc/en-us/articles/14168463275796-How-do-I-keep-idle-timeout-updated-in-iframes), [Assessment Templates](https://support.agilix.com/hc/en-us/articles/115005682946-How-do-I-use-Assessment-Templates), [Custom Activity and BH Data Exchange API not working](https://support.agilix.com/hc/en-us/community/posts/205524606-Custom-Activity-and-BH-Data-Exchange-API-not-working)
- BrainHoney (legacy, search excerpts): [CQ_Overview](https://help.brainhoney.com/docs/CQ_Overview), [CQ_JSAPI](https://help.brainhoney.com/docs/CQ_JSAPI), [CQ_WebExample](https://help.brainhoney.com/docs/CQ_WebExample), [CQ_WSAPI mirror](https://aug2010.brainhoney.com/docs/CQ_WSAPI)
- [Connexus EMS: How do I build custom questions](https://support.ems.connexus.com/hc/en-us/articles/360008098073-Connexus-EMS-How-Do-I-Build-Custom-Questions-) (same `<custom>` format; search excerpts)
