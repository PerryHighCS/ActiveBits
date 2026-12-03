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
- [ ] Decide on the major upgrades listed below.

## Remaining major versions

| Package | Current | Latest | Notes |
| --- | --- | --- | --- |
| `typescript` | 6.0.3 | 7.0.2 | All workspaces. |
| `ioredis` | 5.11.1 | 6.1.1 | Server Valkey client. |
| `jsdom` / `@types/jsdom` | 29.1.1 / 28.0.3 | 31.0.1 / 30.0.0 | Activities and buzz tests. |
| `eslint-plugin-jsdoc` | 63.3.3 | 65.6.3 | Lint config for client, server, activities. |
| `brython` | 3.14.3 | 3.15.0 | Held: 3.15.0 broke the MobCode Python runner (see `security-notes.md`). |

## Notes

- Refresh each standalone lockfile from its own directory with `npm update --package-lock-only --workspaces=false --allow-remote=all`. npm 12 defaults to `allow-remote=none`, and the client lockfile records the bundled `@tailwindcss/oxide-wasm32-wasi` package by its registry.npmjs.org tarball URL, which npm treats as a remote fetch.
- `client/src` files rendered by activity tests are compiled by tsx outside the activities tsconfig, so with the classic JSX runtime. Those files must keep a value `import React` even when ESLint's `consistent-type-imports` reports it as type-only; `StudentPresence.tsx` carries a documented disable comment for this.
- npm 12 warns that `esbuild`'s postinstall script is blocked by default. The build and tests pass without it because esbuild ships platform binaries as optional packages.
