import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import express from 'express'
import { BUZZ_QUESTION_TYPES } from '../questions/index.ts'
import { escapeHtml, formatBuzzQuestionSpec, registerCatalogRoute, renderCatalogPage, requestOrigin } from './catalog.ts'
import { listenForTest } from './testSupport.ts'

void test('formatBuzzQuestionSpec numbers questions and passages, adds Options lines and Custom lines (custom questions only), keeps text verbatim', () => {
  assert.equal(
    formatBuzzQuestionSpec('https://example.org/buzz/cq/screenshot', [
      { type: 'P', text: 'Intro', options: ['MaintainQuestionOrder'] },
      { type: 'C', text: '  First  prompt\n   wrapped  ' },
      { type: 'C', text: 'Second' },
      { type: 'F', text: 'Name: ____\na.' },
    ]),
    'Type: P\nOptions: MaintainQuestionOrder\n1) Intro\n\n'
      + 'Type: C\nCustom: https://example.org/buzz/cq/screenshot\n2) First  prompt\n   wrapped\n\n'
      + 'Type: C\nCustom: https://example.org/buzz/cq/screenshot\n3) Second\n\n'
      + 'Type: F\n4) Name: ____\na.',
  )
})

void test('requestOrigin decision table', () => {
  const cases: Array<[string, string | undefined, string]> = [
    ['https', 'activebits.example.org', 'https://activebits.example.org'],
    ['http', 'localhost:3000', 'http://localhost:3000'],
    ['https', 'evil.example"><script>', 'https://localhost'],
    ['gopher', 'host.example', 'http://host.example'],
    ['https', undefined, 'https://localhost'],
    ['http', '[::1]:3000', 'http://[::1]:3000'],
    ['https', '[2001:db8::1]', 'https://[2001:db8::1]'],
    ['http', '[::1]evil', 'http://localhost'],
    ['http', '[zz::1]', 'http://localhost'],
  ]
  for (const [protocol, host, expected] of cases) {
    assert.equal(requestOrigin({ protocol, get: (() => host) as never }), expected, `${protocol} ${host}`)
  }
})

void test('escapeHtml escapes markup characters', () => {
  assert.equal(escapeHtml(`<a href="x">'&'</a>`), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;')
})

void test('catalog page lists every registered type with accessible copy buttons and escaped text', () => {
  const html = renderCatalogPage('https://ab.example', [
    ...BUZZ_QUESTION_TYPES,
    { id: 'x', title: '<b>T</b>', description: 'd', presets: [{ label: 'L', items: [{ type: 'C', text: '<script>alert(1)</script>' }] }], build: () => ({ student: Buffer.alloc(0), teacher: Buffer.alloc(0) }) },
  ])
  assert.match(html, /<html lang="en">/)
  assert.match(html, /Custom: https:\/\/ab\.example\/buzz\/cq\/screenshot\n1\) Capture and upload/)
  assert.match(html, /aria-label="Copy Buzz question text for Screenshot response: AP CSP Personalized Project Reference \(full assessment\)"/)
  assert.match(html, /Options: MaintainQuestionOrder/)
  assert.match(html, /<a href="\/buzz\/templates\/ppr-assessment-template\.html" download="ppr-assessment-template\.html" aria-describedby="title-screenshot-1">Download the assessment template/)
  assert.ok(!html.includes('<script>alert(1)</script>'))
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'))
  assert.ok(!html.includes('<b>T</b>'))
  for (const match of html.matchAll(/data-copy-target="([^"]+)" data-copy-status="([^"]+)"/g)) {
    assert.ok(html.includes(`id="${match[1]}"`), `copy target ${match[1]}`)
    assert.ok(html.includes(`id="${match[2]}"`), `copy status ${match[2]}`)
  }
})

void test('GET /buzz serves the catalog using the request host', async (t: TestContext) => {
  const app = express()
  registerCatalogRoute(app, BUZZ_QUESTION_TYPES)
  const server = http.createServer(app)
  if (!(await listenForTest(t, server, '127.0.0.1'))) return
  t.after(() => new Promise<void>((resolve) => server.close(() => resolve())))
  const address = server.address()
  assert.ok(address !== null && typeof address === 'object')
  for (const path of ['/buzz', '/buzz/']) {
    const response: Response = await fetch(`http://127.0.0.1:${address.port}${path}`)
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('content-type'), 'text/html; charset=utf-8')
    assert.match(await response.text(), new RegExp(`Custom: http://127\\.0\\.0\\.1:${address.port}/buzz/cq/screenshot`))
  }
})

void test('GET /buzz/templates/<file> downloads registered templates only', async (t: TestContext) => {
  const app = express()
  registerCatalogRoute(app, BUZZ_QUESTION_TYPES)
  const server = http.createServer(app)
  if (!(await listenForTest(t, server, '127.0.0.1'))) return
  t.after(() => new Promise<void>((resolve) => server.close(() => resolve())))
  const address = server.address()
  assert.ok(address !== null && typeof address === 'object')
  const base = `http://127.0.0.1:${address.port}/buzz/templates/`
  const response: Response = await fetch(`${base}ppr-assessment-template.html`)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('content-type'), 'text/html; charset=utf-8')
  assert.equal(response.headers.get('content-disposition'), 'attachment; filename="ppr-assessment-template.html"')
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
  assert.match(response.headers.get('content-security-policy') ?? '', /\bsandbox\b/)
  assert.match(await response.text(), /<a:question \/>/)
  for (const missing of ['nope.html', '..%2Fpackage.json', 'ppr-assessment-template.htm']) {
    const other: Response = await fetch(`${base}${missing}`)
    assert.equal(other.status, 404, missing)
  }
})

void test('catalog renders labelled settings for type options and uses defaults in the initial URL', () => {
  const html = renderCatalogPage('https://ab.example', BUZZ_QUESTION_TYPES)
  assert.match(html, /<label for="option-screenshot-max">Images allowed<\/label>/)
  assert.match(html, /<input id="option-screenshot-max" type="number"[^>]* min="1" max="6" value="3" data-default="3" data-option-name="max" aria-describedby="option-screenshot-max-note">/)
  assert.match(html, /data-custom-url="https:\/\/ab\.example\/buzz\/cq\/screenshot"/)
  assert.ok(!html.includes('screenshot?max'), 'default options add no query')
})

void test('catalog buttons meet WCAG AA text contrast in light and dark themes', () => {
  const html = renderCatalogPage('https://ab.example', BUZZ_QUESTION_TYPES)
  const vars = (block: string): Record<string, string> => Object.fromEntries([...block.matchAll(/--(\w+): (#[0-9a-f]{6})/g)].map((m) => [m[1] ?? '', m[2] ?? '']))
  const light = vars(/:root \{[^}]*\}/.exec(html)?.[0] ?? '')
  const dark = vars(/prefers-color-scheme: dark\) \{ :root \{[^}]*\}/.exec(html)?.[0] ?? '')
  assert.match(html, /button \{[^}]*background: var\(--accent\); color: var\(--bg\);/)
  const luminance = (hex: string): number => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    }) as [number, number, number]
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const contrast = (a: string, b: string): number => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
    return (hi + 0.05) / (lo + 0.05)
  }
  for (const [theme, palette] of [['light', light], ['dark', dark]] as const) {
    assert.ok(contrast(palette.accent ?? '', palette.bg ?? '') >= 4.5, `${theme}: ${contrast(palette.accent ?? '', palette.bg ?? '').toFixed(2)}`)
  }
})
