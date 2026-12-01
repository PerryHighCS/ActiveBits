# Buzz custom-question probe definitions

Served by `ALL /buzz/cq/:probe` (`server/routes/buzzCustomQuestionProbeRoute.ts`), with or
without a `.xml` suffix. Protocol and test docs: `docs/buzz-custom-question/`.

| Probe | Tests |
|---|---|
| `probe-a.xml` | Student-side scoring: saves `score\|text` (or a generated 1 KiB–2 MiB payload) through `CQ.setAnswer`. |
| `probe-b.xml` | Grade controls: student saves an unscored answer; *Save grade* / *Clear grade* rewrite only the `score\|` prefix, including from Review mode. |

Rules the route tests enforce (PROTOCOL §0.3): the `<body>` is one CDATA section, the HTML
contains no `]]>`, and there is no external frame. Payload fingerprints (FNV-1a/32) are
computed over the data **after** any score prefix, so they match the reference table in
TESTING.md.

History: the first versions were byte-for-byte copies of PerryHighCS/codeprinter
`public/buzz/sandbox/probe-{a,b}.xml` (commit `d34fd7c9`). Live Buzz showed that inline
XHTML bodies render as text, so both probes were rewritten here on 2026-12-01.

Temporary diagnostic: see `.agent/plans/buzz-custom-question-probe.md`.
