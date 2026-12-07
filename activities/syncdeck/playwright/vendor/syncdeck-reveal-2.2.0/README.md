# Vendored syncdeck-reveal 2.2.0 runtime (test fixture only)

Source: [PerryHighCS/SyncDeck-Reveal](https://github.com/PerryHighCS/SyncDeck-Reveal), commit `beb012c` (merge of SyncDeck-Reveal#29). The build is byte-identical to the one first vendored from `ed142cb` (SyncDeck-Reveal#28). SHA-256 of `syncdeck-reveal.js`: `3282b656…87db`; of `syncdeck-reveal.css`: `462d70c5…5f33`. Files are the repo's committed build, `dist/syncdeck-reveal.js` and `dist/syncdeck-reveal.css`, copied unchanged. The bundle includes Reveal.js and reveal-iframe-sync with `IFRAME_SYNC_VERSION = '2.2.0'`. Real decks load the same build from `https://perryhighcs.github.io/SyncDeck-Reveal/dist/`.

`activities/syncdeck/playwright/student-real-runtime.spec.ts` serves these files to the student presentation iframe. Its boundary, replay and fragment-lock regressions therefore run against the published runtime, not only the hand-written fixture deck in `student-boundary-navigation.spec.ts`. Nothing outside Playwright loads them.

To refresh after a runtime release:
1. Copy `dist/syncdeck-reveal.js` and `dist/syncdeck-reveal.css` from the release commit into this folder.
2. Rename the folder if the protocol version changed.
3. Update the commit above.
4. Run `npm run test:e2e -- activities/syncdeck/playwright/student-real-runtime.spec.ts`.

CodeQL flags patterns inside this third-party bundle, mostly in Reveal.js markdown/HTML parsing (`js/xss-through-dom`, `js/bad-tag-filter`). The repository uses CodeQL default setup, which cannot exclude a path, so those alerts are dismissed as "used in tests" (first done for PR #410). SyncDeck-Reveal instead excludes its `dist/` through an advanced-setup CodeQL config (SyncDeck-Reveal#29). ActiveBits could do the same for `**/playwright/vendor/**` if it moves to advanced setup. After a refresh, new alerts may appear for the new file contents. Check that they are inside the vendored bundle, then dismiss them the same way.
