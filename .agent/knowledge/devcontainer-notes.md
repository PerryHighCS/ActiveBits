# Devcontainer Notes

Track durable local-development and devcontainer behavior that future contributors should reuse.

## Entry Template

- Date:
- Change:
- Risk:
- Evidence:
- Follow-up action:
- Owner:

## Entries

- Date: 2026-12-03
- Change: `.devcontainer/post-create.sh` now installs both Playwright browser projects the e2e config uses, `npx playwright install --with-deps chromium webkit`, instead of WebKit only. `ACTIVEBITS_SKIP_PLAYWRIGHT_WEBKIT_INSTALL=1` still skips the step and now skips both browsers.
- Risk: First devcontainer creation downloads one more browser. Installing through the project's own Playwright keeps browser builds matched to the locked `@playwright/test` version; a devcontainer feature would pin a separate version and drift on each Playwright bump.
- Evidence: `.devcontainer/post-create.sh`; `bash -n .devcontainer/post-create.sh`; `npm run test:e2e` (137 passed, 27 skipped) after installing both browsers for Playwright 1.65.2.
- Follow-up action: None.
- Owner: Claude

- Date: 2026-12-03
- Change: Both devcontainer profiles now install the Claude Code (`anthropic.claude-code`) and Codex (`openai.chatgpt`) VS Code extensions through `customizations.vscode.extensions`, and the clipboard tools `xclip`, `xsel` and `wl-clipboard` through `ghcr.io/devcontainers-extra/features/apt-packages:1`. The privileged lockfile pins the apt-packages feature digest.
- Risk: The clipboard tools need a host display connection (`DISPLAY` or `WAYLAND_DISPLAY`) to reach the host clipboard; a plain devcontainer has neither, so tools that look for them can find the binaries but may still fail to copy. Termux:API is Android-only and is not applicable here.
- Evidence: `.devcontainer/devcontainer.json`; `.devcontainer/privileged/devcontainer.json`; `.devcontainer/privileged/devcontainer-lock.json`; marketplace lookup of both extension ids (verified publishers).
- Follow-up action: None.
- Owner: Claude

- Date: 2026-06-06
- Change: `.devcontainer/post-create.sh` now runs `npx playwright install --with-deps webkit` after workspace npm install so default and privileged devcontainers can run the CI WebKit browser-smoke project locally. Set `ACTIVEBITS_SKIP_PLAYWRIGHT_WEBKIT_INSTALL=1` to skip the browser/dependency download in constrained rebuilds.
- Risk: First devcontainer creation does more apt/browser setup work and downloads the WebKit browser cache, but this keeps local browser-smoke parity with the CI Playwright container.
- Evidence: `.devcontainer/post-create.sh`; `bash -n .devcontainer/post-create.sh`.
- Follow-up action: If the e2e matrix grows to more browser engines, add them through the same Playwright-managed installer instead of hand-maintaining distro package lists.
- Owner: Codex

- Date: 2026-05-12
- Change: `.devcontainer/setup-dev.sh` now installs `bubblewrap` when `bwrap` is missing, using the same privileged `apt-get` fallback pattern already used for other devcontainer tool gaps.
- Risk: The setup script may perform one extra `apt-get update` on images that omit `bwrap`, but bootstrap now restores the sandbox dependency expected by privileged agent workflows.
- Evidence: `.devcontainer/setup-dev.sh`; `bash -n .devcontainer/setup-dev.sh`
- Follow-up action: If more bootstrap packages depend on the same fallback behavior, consider consolidating the repeated `apt-get update && apt-get install` pattern into a small helper.
- Owner: GitHub Copilot

- Date: 2026-04-17
- Change: GitHub CLI setup in `.devcontainer/setup-dev.sh` downloads the APT keyring to a temporary file first, then installs it with `install -m 0644` instead of using `curl | tee`; temp-file creation failures are handled explicitly so `set -e` does not abort the rest of setup.
- Risk: The install path is slightly more verbose, but failed key downloads and failed temp-file creation are now reported at the relevant step instead of being masked or aborting unrelated setup work.
- Evidence: `.devcontainer/setup-dev.sh`; `bash -n .devcontainer/setup-dev.sh`; stubbed dry-runs of successful `gh` setup, failed keyring download, and failed `mktemp` paths.
- Follow-up action: Prefer temp-file plus privileged `install` for future devcontainer setup writes that need accurate command-failure handling without relying on global `pipefail`; handle temp-file creation explicitly under `set -e`.
- Owner: Codex

- Date: 2026-03-21
- Change: Hardened privileged bootstrap sudo behavior: `.devcontainer/post-start-bootstrap.sh` now grants `(ALL) NOPASSWD: ALL` only when explicitly enabled via `ACTIVEBITS_ENABLE_BROAD_SUDO=1` or marker file `.devcontainer/privileged/enable-broad-sudo.local`. Without opt-in, no broad sudo rule is created, and any stale broad rule is removed. When enabling, the script now writes to a root-owned `0440` temporary drop-in under `/etc/sudoers.d`, validates with `visudo -cf`, and only then moves it into place.
- Risk: Nested sandbox tooling that genuinely requires arbitrary-user launches may fail until opt-in is set; this is an intentional secure default.
- Evidence: `.devcontainer/post-start-bootstrap.sh`
- Follow-up action: If a durable minimal command allowlist for sandbox tooling is identified, replace broad sudo opt-in with that command allowlist.
- Owner: Codex

- Date: 2026-03-21
- Change: Moved host-sensitive bootstrap out of `postCreateCommand`. `.devcontainer/post-create.sh` no longer edits sudoers or changes `.git` ownership. New `.devcontainer/post-start-bootstrap.sh` now handles `.git` ownership alignment for both profiles, and only applies `(ALL) NOPASSWD: ALL` when the privileged profile passes `--privileged` to post-start bootstrap.
- Risk: Post-start runs after attach, so first-start UX can show temporary ownership friction until post-start finishes; logic remains idempotent and retries on each start.
- Evidence: `.devcontainer/post-create.sh`; `.devcontainer/post-start-bootstrap.sh`; `.devcontainer/devcontainer.json`; `.devcontainer/privileged/devcontainer.json`
- Follow-up action: Keep pre-attach `postCreateCommand` focused on workspace-safe setup only; route privileged or host-specific remediation through post-start scripts.
- Owner: Codex

- Date: 2026-03-20
- Change: Keep `postCreateCommand` lightweight; use only for workspace-path-specific setup. ActiveBits now uses `.devcontainer/post-create.sh` only for `safe.directory` registration plus workspace dependency install, while `.devcontainer/setup-dev.sh` remains a `postStartCommand` concern. Note: `safe.directory` is registered via `git config --global` (persistent across all workspaces) but targets this specific workspace path.
- Risk: Broader bootstrap in `postCreateCommand` can hard-fail container creation on host-specific shell or service-readiness issues, even when the same work is already retried more safely after container start.
- Evidence: `.devcontainer/devcontainer.json`; `.devcontainer/privileged/devcontainer.json`; `.devcontainer/post-create.sh`; `.devcontainer/setup-dev.sh`
- Follow-up action: Keep future privileged, service-readiness, or host-sensitive bootstrap logic out of `postCreateCommand` unless it is strictly required before first attach.
- Owner: Codex

- Date: 2026-11-16
- Change: Both devcontainer profiles now pin the Node feature to `26.13.1`, matching `.nvmrc`, instead of requesting the whole Node major. `setup-dev.sh` continues to read the npm pin from `packageManager` and uses `12.2.2` only as its fallback.
- Why it matters: A container built with an older Node patch can remain below the repository's engine floor until rebuilt. The feature pin makes newly built containers deterministic; an existing container still needs a rebuild to receive the new runtime.
- Evidence: `.devcontainer/devcontainer.json`; `.devcontainer/privileged/devcontainer.json`; `.devcontainer/setup-dev.sh`; `.nvmrc`; `package.json`.
- Owner: Codex
