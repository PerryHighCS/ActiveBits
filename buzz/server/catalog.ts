import type { Express, Request, Response } from 'express'
import { questionRoutePaths } from './questionRoutes.ts'
import { defaultQuestionOptions, formatQuestionOptionsQuery, type BuzzPresetItem, type BuzzQuestionType } from './questionTypes.ts'

/**
 * `GET /buzz`: catalog of the Buzz custom question types this server provides, each with
 * click-to-copy question text in Buzz's text-editor format.
 */

export const BUZZ_CATALOG_PATHS = ['/buzz', '/buzz/']

/** Where a preset's assessment template is downloaded from. */
export function templatePath(fileName: string): string {
  return `/buzz/templates/${fileName}`
}

/**
 * Format items in Buzz's text-editor format: per item `Type:`, an optional `Options:` line,
 * `Custom: <url>` for custom questions, then `N) text` (verbatim), separated by blank lines.
 */
export function formatBuzzQuestionSpec(customUrl: string, items: readonly BuzzPresetItem[]): string {
  return items
    .map((item, index) => [
      `Type: ${item.type}`,
      ...((item.options ?? []).length > 0 ? [`Options: ${(item.options ?? []).join(', ')}`] : []),
      ...(item.type === 'C' ? [`Custom: ${customUrl}`] : []),
      `${index + 1}) ${item.text.trim()}`,
    ].join('\n'))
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
  const safeHost = /^(?:[A-Za-z0-9.-]+|\[[0-9A-Fa-f:.]+\])(?::\d{1,5})?$/.test(host) ? host : 'localhost'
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
/* Text uses the page background colour: white on the dark-blue light-mode accent, near-black on the light-blue dark-mode accent (both above 4.5:1). */
button { font: inherit; font-size: 0.9rem; padding: 4px 14px; border: 0; border-radius: 6px; background: var(--accent); color: var(--bg); cursor: pointer; }
button:focus-visible { outline: 3px solid #f0b429; outline-offset: 2px; }
.settings { margin: 0 0 12px; padding: 8px 12px; border: 1px solid var(--border); border-radius: 6px; }
.settings legend { font-weight: 600; font-size: 0.9rem; }
.setting { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.setting input { width: 5em; font: inherit; }
.setting .note { margin: 0; font-size: 0.85rem; color: var(--muted); }
.template { margin: 8px 0 0; font-size: 0.9rem; }
.template a { color: var(--accent); }
.status { min-height: 1.5em; margin-top: 4px; font-size: 0.85rem; color: var(--muted); }
`

const OPTIONS_SCRIPT = `
function applyOptions(section) {
  var params = new URLSearchParams();
  section.querySelectorAll('input[data-option-name]').forEach(function (input) {
    var min = Number(input.min), max = Number(input.max), fallback = Number(input.getAttribute('data-default'));
    var value = Number(input.value);
    var valid = input.value.trim() !== '' && Number.isInteger(value) && value >= min && value <= max;
    input.setAttribute('aria-invalid', String(!valid));
    if (valid && value !== fallback) params.set(input.getAttribute('data-option-name'), String(value));
  });
  var query = params.toString();
  var url = section.getAttribute('data-custom-url') + (query ? '?' + query : '');
  section.querySelectorAll('[data-custom-url-text]').forEach(function (el) { el.textContent = url; });
  section.querySelectorAll('pre[data-spec]').forEach(function (pre) {
    pre.textContent = (pre.textContent || '').replace(/^Custom: .*$/gm, 'Custom: ' + url);
  });
}
document.addEventListener('input', function (event) {
  var input = event.target instanceof Element ? event.target.closest('input[data-option-name]') : null;
  var section = input ? input.closest('section[data-custom-url]') : null;
  if (section) applyOptions(section);
});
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
    const baseUrl = `${origin}${questionRoutePaths(type.id)[0] ?? ''}`
    const customUrl = `${baseUrl}${formatQuestionOptionsQuery(type, defaultQuestionOptions(type))}`
    const settings = (type.options ?? []).length === 0 ? '' : `
      <fieldset class="settings">
        <legend>Settings</legend>${(type.options ?? []).map((option) => {
          const inputId = `option-${type.id}-${option.name}`
          const noteId = `${inputId}-note`
          const range = `${option.min}–${option.max}, default ${option.default}`
          return `
        <div class="setting">
          <label for="${inputId}">${escapeHtml(option.label)}</label>
          <input id="${inputId}" type="number" inputmode="numeric" step="1" min="${option.min}" max="${option.max}" value="${option.default}" data-default="${option.default}" data-option-name="${escapeHtml(option.name)}" aria-describedby="${noteId}">
          <p class="note" id="${noteId}">${escapeHtml(`${option.description ?? ''} ${range}. Added to the Custom URL as ?${option.name}=N.`.trim())}</p>
        </div>`
        }).join('')}
      </fieldset>`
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
        ${preset.template === undefined ? '' : `<p class="template"><a href="${escapeHtml(templatePath(preset.template.fileName))}" download="${escapeHtml(preset.template.fileName)}" aria-describedby="title-${key}">Download the assessment template (${escapeHtml(preset.template.fileName)})</a></p>`}
        <pre id="spec-${key}" data-spec aria-labelledby="title-${key}">${escapeHtml(formatBuzzQuestionSpec(customUrl, preset.items))}</pre>
        <p class="status" id="status-${key}" role="status" aria-live="polite"></p>
      </div>`
    }).join('')
    return `
    <section class="type" aria-labelledby="type-${type.id}" data-custom-url="${escapeHtml(baseUrl)}">
      <h2 id="type-${type.id}">${escapeHtml(type.title)}</h2>
      <p>${escapeHtml(type.description)}</p>${settings}
      <p class="endpoint">Custom URL: <code data-custom-url-text>${escapeHtml(customUrl)}</code></p>${presets}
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
<script>${OPTIONS_SCRIPT}${COPY_SCRIPT}</script>
</body>
</html>
`
}

export function registerCatalogRoute(app: Express, questionTypes: readonly BuzzQuestionType[]): void {
  // Templates are static and come from the registry, never from the request path.
  for (const type of questionTypes) {
    for (const preset of type.presets) {
      const template = preset.template
      if (!template) continue
      app.get(templatePath(template.fileName), (_req: Request, res: Response) => {
        res.status(200).set({
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Disposition': `attachment; filename="${template.fileName}"`,
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy': "default-src 'none'; sandbox",
        })
        res.send(template.html)
      })
    }
  }

  app.get(BUZZ_CATALOG_PATHS, (req: Request, res: Response) => {
    res.status(200).set({
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    })
    res.send(renderCatalogPage(requestOrigin(req), questionTypes))
  })
}
