# Buzz custom-question probe definitions

Served byte-for-byte by `ALL /buzz/cq/:probe` (`server/routes/buzzCustomQuestionProbeRoute.ts`).

Source: [PerryHighCS/codeprinter](https://github.com/PerryHighCS/codeprinter)
`public/buzz/sandbox/probe-a.xml` and `probe-b.xml`, branch `main` at commit `d34fd7c9`.
Probe A carries the body as inline XHTML, probe B as CDATA. Edit them upstream first and
copy them here unchanged. The route tests compare responses against these files.

Temporary diagnostic: see `.agent/plans/buzz-custom-question-probe.md`.
