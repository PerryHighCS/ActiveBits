# Dependency Refresh 2026-12

Branch: `chore/devcontainer-tools-and-deps`

## Checklist

- [x] Confirm a clean tree, refresh `origin/main`, and create a non-main branch.
- [x] Devcontainer: add the Claude Code and Codex VS Code extensions and the `xclip`/`xsel`/`wl-clipboard` packages to both profiles.
- [x] Devcontainer: install both Playwright browsers (Chromium and WebKit) in post-create.
- [x] Inventory outdated packages across all workspaces.
- [x] Apply in-range updates to the root lockfile and the client, server and activities standalone lockfiles.
- [x] Add the missing `buzz/package-lock.json` standalone lockfile.
- [x] Audit all five lockfiles (`found 0 vulnerabilities` for each).
- [x] Bump Playwright to 1.65.2 in `package.json` and the CI container image so `verify:playwright-version-sync` passes.
- [x] Fix lint fallout from typescript-eslint 8.74 (`consistent-type-imports`).
- [x] `npm test`, `npm run build` and `npm run test:e2e` pass.
- [x] Decide on the major upgrades listed below: take jsdom, @types/jsdom and eslint-plugin-jsdoc; defer ioredis; TypeScript 7 blocked; Brython held.
- [x] Upgrade `jsdom` to ^31.0.1, `@types/jsdom` to ^30.0.0 and `eslint-plugin-jsdoc` to ^65.6.3 in all manifests and lockfiles; `npm test`, `npm run test:e2e` and all five audits pass.
- [ ] ioredis 6: review the changelog against the Valkey session store and pub/sub code before upgrading (separate change).

## Remaining major versions

| Package | Current | Latest | Notes |
| --- | --- | --- | --- |
| `typescript` | 6.0.3 | 7.0.2 | Blocked: `@typescript-eslint/parser` 8.74 requires `typescript <6.1.0`. |
| `ioredis` | 5.11.1 | 6.1.1 | Deferred: production Valkey client; needs its own review. |
| `jsdom` / `@types/jsdom` | 29.1.1 / 28.0.3 | 31.0.1 / 30.0.0 | Done. |
| `eslint-plugin-jsdoc` | 63.3.3 | 65.6.3 | Done; no new lint findings. |
| `brython` | 3.14.3 | 3.15.0 | Held: 3.15.0 broke the MobCode Python runner (see `security-notes.md`). |

## Notes

- Refresh each standalone lockfile from its own directory with `npm update --package-lock-only --workspaces=false --allow-remote=all`. npm 12 defaults to `allow-remote=none`, and the client lockfile records the bundled `@tailwindcss/oxide-wasm32-wasi` package by its registry.npmjs.org tarball URL, which npm treats as a remote fetch.
- `client/src` files rendered by activity tests are compiled by tsx outside the activities tsconfig, so with the classic JSX runtime. Those files must keep a value `import React` even when ESLint's `consistent-type-imports` reports it as type-only; `StudentPresence.tsx` carries a documented disable comment for this.
- npm 12 warns that `esbuild`'s postinstall script is blocked by default. The build and tests pass without it because esbuild ships platform binaries as optional packages.
