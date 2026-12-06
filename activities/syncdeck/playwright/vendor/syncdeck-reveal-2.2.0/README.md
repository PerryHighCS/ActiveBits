# Vendored syncdeck-reveal 2.2.0 runtime (test fixture only)

Source: [PerryHighCS/SyncDeck-Reveal](https://github.com/PerryHighCS/SyncDeck-Reveal), commit `ed142cb` (merge of SyncDeck-Reveal#28). Files are the repo's committed build, `dist/syncdeck-reveal.js` and `dist/syncdeck-reveal.css`, copied unchanged. The bundle includes Reveal.js and reveal-iframe-sync with `IFRAME_SYNC_VERSION = '2.2.0'`. Real decks load the same build from `https://perryhighcs.github.io/SyncDeck-Reveal/dist/`.

`activities/syncdeck/playwright/student-real-runtime.spec.ts` serves these files to the student presentation iframe. Its boundary, replay and fragment-lock regressions therefore run against the published runtime, not only the hand-written fixture deck in `student-boundary-navigation.spec.ts`. Nothing outside Playwright loads them.

To refresh after a runtime release:
1. Copy `dist/syncdeck-reveal.js` and `dist/syncdeck-reveal.css` from the release commit into this folder.
2. Rename the folder if the protocol version changed.
3. Update the commit above.
4. Run `npm run test:e2e -- activities/syncdeck/playwright/student-real-runtime.spec.ts`.
