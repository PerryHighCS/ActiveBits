import type { Express, Request, Response } from 'express'
import { questionRoutePaths } from './questionRoutes.ts'
import type { BuzzQuestionType } from './questionTypes.ts'

/**
 * `GET /buzz`: catalog of the Buzz custom question types this server provides, each with
 * click-to-copy question text in Buzz's text-editor format.
 */

export const BUZZ_CATALOG_PATHS = ['/buzz', '/buzz/']

/**
 * Format Buzz text-editor question text: one `Type: C` / `Custom:` block per prompt,
 * numbered `1)`, `2)`… and separated by a blank line.
 */
export function formatBuzzQuestionSpec(customUrl: string, questions: readonly string[]): string {
  return questions
    .map((prompt, index) => `Type: C\nCustom: ${customUrl}\n${index + 1}) ${prompt.replace(/\s+/g, ' ').trim()}`)
    .join('\n\n')
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** Origin for copied URLs, from the request (proxy-aware when `trust proxy` is set). */
export function requestOrigin(req: Pick<Request, 'protocol' | 'get'>): string {
  const host = req.get('host') ?? 'localhost'
  const safeHost = /^[A-Za-z0-9.-]+(?::\d{1,5})?$/.test(host) ? host : 'localhost'
  const protocol = req.protocol === 'https' ? 'https' : 'http'
  return `${protocol}://${safeHost}`
}

const PAGE_STYLE = `
:root { color-scheme: light dark; --fg: #1f2933; --muted: #52606d; --bg: #ffffff; --card: #f8fafc; --border: #cbd2d9; --accent: #2457c5; }
@media (prefers-color-scheme: dark) { :root { --fg: #e4e7eb; --muted: #9aa5b1; --bg: #111827; --card: #1f2937; --border: #3e4c59; --accent: #7aa2f7; } }
body { margin: 0; background: var(--bg); color: var(--fg); font: 16px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
main { max-width: 860px; margin: 0 auto; padding: 24px 16px 48px; }
h1 { margin: 0 0 4px; font-size: 1.6rem; }
.lede { margin: 0 0 24px; color: var(--muted); }
.type { border: 1px solid var(--border); border-radius: 10px; padding: 16px; margin-bottom: 20px; background: var(--card); }
.type h2 { margin: 0 0 4px; font-size: 1.2rem; }
.type p { margin: 0 0 12px; }
.endpoint { font-size: 0.85rem; color: var(--muted); word-break: break-all; }
.preset { margin-top: 12px; }
.preset-head { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; }
.preset h3 { margin: 0; font-size: 1rem; }
.preset .note { margin: 4px 0 0; font-size: 0.9rem; color: var(--muted); }
pre { margin: 8px 0 0; padding: 12px; overflow-x: auto; white-space: pre-wrap; border: 1px solid var(--border); border-radius: 6px; background: var(--bg); font-size: 0.85rem; }
button { font: inherit; font-size: 0.9rem; padding: 4px 14px; border: 0; border-radius: 6px; background: var(--accent); color: #fff; cursor: pointer; }
button:focus-visible { outline: 3px solid #f0b429; outline-offset: 2px; }
.status { min-height: 1.5em; margin-top: 4px; font-size: 0.85rem; color: var(--muted); }
`

const COPY_SCRIPT = `
document.addEventListener('click', function (event) {
  var button = event.target instanceof Element ? event.target.closest('button[data-copy-target]') : null;
  if (!button) return;
  var source = document.getElementById(button.getAttribute('data-copy-target'));
  var status = document.getElementById(button.getAttribute('data-copy-status'));
  if (!source || !status) return;
  var text = source.textContent || '';
  function done(ok) { status.textContent = ok ? 'Copied. Paste it into the Buzz question text editor.' : 'Copy failed. Select the text and copy it manually.'; }
  function fallback() {
    var range = document.createRange(); range.selectNodeContents(source);
    var selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(range);
    var ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    done(ok);
  }
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
  else fallback();
});
`

export function renderCatalogPage(origin: string, questionTypes: readonly BuzzQuestionType[]): string {
  const cards = questionTypes.map((type) => {
    const customUrl = `${origin}${questionRoutePaths(type.id)[0] ?? ''}`
    const presets = type.presets.map((preset, index) => {
      const key = `${type.id}-${index}`
      const label = `${type.title}: ${preset.label}`
      return `
      <div class="preset">
        <div class="preset-head">
          <h3 id="title-${key}">${escapeHtml(preset.label)}</h3>
          <button type="button" data-copy-target="spec-${key}" data-copy-status="status-${key}" aria-describedby="title-${key}" aria-label="${escapeHtml(`Copy Buzz question text for ${label}`)}">Copy</button>
        </div>
        ${preset.description === undefined ? '' : `<p class="note">${escapeHtml(preset.description)}</p>`}
        <pre id="spec-${key}" aria-labelledby="title-${key}">${escapeHtml(formatBuzzQuestionSpec(customUrl, preset.questions))}</pre>
        <p class="status" id="status-${key}" role="status" aria-live="polite"></p>
      </div>`
    }).join('')
    return `
    <section class="type" aria-labelledby="type-${type.id}">
      <h2 id="type-${type.id}">${escapeHtml(type.title)}</h2>
      <p>${escapeHtml(type.description)}</p>
      <p class="endpoint">Custom URL: <code>${escapeHtml(customUrl)}</code></p>${presets}
    </section>`
  }).join('')

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Buzz custom questions | ActiveBits</title>
<style>${PAGE_STYLE}</style>
</head>
<body>
<main>
  <h1>Buzz custom questions</h1>
  <p class="lede">Copy a question below and paste it into the Agilix Buzz assessment question <strong>text editor</strong>. Put your own instructions after the number. Students' answers are stored in Buzz, not ActiveBits.</p>
  ${cards || '<p>No question types are available.</p>'}
</main>
<script>${COPY_SCRIPT}</script>
</body>
</html>
`
}

export function registerCatalogRoute(app: Express, questionTypes: readonly BuzzQuestionType[]): void {
  app.get(BUZZ_CATALOG_PATHS, (req: Request, res: Response) => {
    res.status(200).set({
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    })
    res.send(renderCatalogPage(requestOrigin(req), questionTypes))
  })
}
