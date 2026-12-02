import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { buildScreenshotDefinitions } from '../index.ts'

/**
 * Runs the screenshot question's inlined body in jsdom with a stub `window.CQ`, the way
 * Buzz's srcdoc frame does. Real image encoding (canvas) is covered by stubs here.
 */

const definitions = buildScreenshotDefinitions()
const PNG_1PX = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

function bodyOf(definition: Buffer): string {
  const text = definition.toString('utf8')
  return text.slice(text.indexOf('<![CDATA[') + 9, text.indexOf(']]>'))
}

function answerOf(images: Array<{ src: string; width: number; height: number }>): string {
  return `ABSHOT1:${JSON.stringify({ v: 1, images })}`
}

interface QuestionRun {
  window: JSDOM['window']
  sent: string[]
  el: <T extends Element = HTMLElement>(name: string) => T | null
  root: HTMLElement
}

function runQuestion(options: {
  role?: 'student' | 'teacher'
  mode?: string
  answer?: unknown
  pointsPossible?: number
  withHooks?: boolean
  max?: number
  getInfoFails?: boolean
  setAnswerFails?: boolean
}): QuestionRun {
  const source = options.max === undefined ? definitions : buildScreenshotDefinitions({ max: options.max })
  const body = bodyOf(options.role === 'teacher' ? source.teacher : source.student).split('$QUESTIONID$').join('5')
  // The definition body ends with exactly one inline script; split it off by position.
  const scriptStart = body.indexOf('<script>')
  const scriptEnd = body.lastIndexOf('</script>')
  assert.ok(scriptStart !== -1 && scriptEnd > scriptStart, 'definition body must contain its script')
  const script = body.slice(scriptStart + '<script>'.length, scriptEnd)
  const markup = body.slice(0, scriptStart) + body.slice(scriptEnd + '</script>'.length)
  const dom = new JSDOM(`<!doctype html><body><div id="5">${markup}</div></body>`, {
    runScripts: 'outside-only',
  })
  const sent: string[] = []
  const win = dom.window as unknown as Record<string, unknown>
  win.CQ = {
    getInfo: () => {
      if (options.getInfoFails === true) throw new Error('[TEST] getInfo unavailable')
      return {
      mode: options.mode ?? 'Active',
      submission: { answer: options.answer },
      response: { pointspossible: options.pointsPossible ?? 4 },
      }
    },
    setAnswer: (_id: string, answer: string) => {
      if (options.setAnswerFails === true) throw new Error('[TEST] setAnswer rejected')
      sent.push(answer)
    },
  }
  if (options.withHooks === true) win.__abshotTestHooks = null
  dom.window.eval(script)
  const root = dom.window.document.getElementById('abshot-5')
  assert.ok(root)
  return {
    window: dom.window,
    sent,
    root,
    el: <T extends Element = HTMLElement>(name: string) => root.querySelector<T>(`[data-abshot="${name}"]`),
  }
}

void test('answer parse/serialize decision table', () => {
  const run = runQuestion({ withHooks: true })
  const hooks = (run.window as unknown as { __abshotTestHooks: {
    parseAnswer: (raw: unknown) => { score: number | null; data: string; images: unknown[]; unreadable: boolean }
    serializeAnswer: (images: unknown[], score: number | null) => string
  } }).__abshotTestHooks
  const image = { src: PNG_1PX, width: 1, height: 1 }
  const cases: Array<[unknown, number | null, number, boolean]> = [
    [undefined, null, 0, false],
    ['', null, 0, false],
    [answerOf([image]), null, 1, false],
    [`2.5|${answerOf([image, image])}`, 2.5, 2, false],
    ['3|', 3, 0, false],
    ['plain text answer', null, 0, true],
    ['ABSHOT1:{not json', null, 0, true],
    [answerOf([{ src: 'javascript:alert(1)', width: 1, height: 1 }]), null, 0, true],
    [answerOf([{ src: 'data:image/svg+xml;base64,PHN2Zz4=', width: 1, height: 1 }]), null, 0, true],
    [answerOf([image, { src: PNG_1PX, width: -1, height: 1 }]), null, 1, true],
  ]
  for (const [raw, score, imageCount, unreadable] of cases) {
    const parsed = hooks.parseAnswer(raw)
    assert.equal(parsed.score, score, String(raw).slice(0, 40))
    assert.equal(parsed.images.length, imageCount, String(raw).slice(0, 40))
    assert.equal(parsed.unreadable, unreadable, String(raw).slice(0, 40))
  }
  assert.equal(hooks.serializeAnswer([], null), '')
  assert.equal(hooks.serializeAnswer([image], null), answerOf([image]))
  assert.equal(hooks.serializeAnswer([image], 3), `3|${answerOf([image])}`)
  assert.ok(!/^\d/.test(hooks.serializeAnswer([image], null)), 'student data must never look like a score')
})

void test('active student view shows saved screenshots and removing one saves without a score', () => {
  const images = [{ src: PNG_1PX, width: 1, height: 1 }, { src: PNG_1PX, width: 2, height: 2 }]
  const run = runQuestion({ answer: answerOf(images) })
  assert.equal(run.root.querySelectorAll('.abshot-images img').length, 2)
  assert.equal(run.root.querySelectorAll('button.abshot-thumb').length, 2, 'answering shows thumbnail buttons')
  assert.equal(run.el('controls')?.hidden, false)
  assert.equal(run.el('grade'), null)
  assert.equal(run.el('count')?.textContent, '2 of 3 images added.')
  const remove = run.root.querySelector<HTMLButtonElement>('button[aria-label="Remove image 1"]')
  assert.ok(remove)
  remove.click()
  assert.deepEqual(run.sent, [answerOf([images[1] as { src: string; width: number; height: number }])])
  assert.equal(run.root.querySelectorAll('.abshot-images img').length, 1)
})

void test('choosing a screenshot downscales it and falls back to a smaller encoding when PNG is too big', async () => {
  const run = runQuestion({})
  const win = run.window as unknown as Record<string, unknown> & { HTMLCanvasElement: { prototype: Record<string, unknown> } }
  const drawn: Array<[number, number]> = []
  win.createImageBitmap = () => Promise.resolve({ width: 3200, height: 1000, close: () => undefined })
  win.HTMLCanvasElement.prototype.getContext = function getContext() {
    return { fillRect: () => undefined, drawImage: (_b: unknown, _x: number, _y: number, w: number, h: number) => { drawn.push([w, h]) }, fillStyle: '' }
  }
  win.HTMLCanvasElement.prototype.toDataURL = (type: string) => {
    if (type === 'image/png') return `data:image/png;base64,${'A'.repeat(700_000)}`
    if (type === 'image/webp') return `data:image/png;base64,${'A'.repeat(700_000)}`
    return `data:image/jpeg;base64,${'B'.repeat(1000)}`
  }
  const input = run.el<HTMLInputElement>('file')
  assert.ok(input)
  const file = new run.window.File(['x'], 'shot.png', { type: 'image/png' })
  const svg = new run.window.File(['<svg/>'], 'x.svg', { type: 'image/svg+xml' })
  Object.defineProperty(input, 'files', { configurable: true, value: [file, svg] })
  input.dispatchEvent(new run.window.Event('change', { bubbles: true }))
  for (let i = 0; i < 20 && run.sent.length === 0; i += 1) await new Promise((resolve) => setTimeout(resolve, 5))
  assert.deepEqual(drawn, [[1600, 500]])
  assert.equal(run.sent.length, 1)
  assert.equal(run.sent[0], answerOf([{ src: `data:image/jpeg;base64,${'B'.repeat(1000)}`, width: 1600, height: 500 }]))
  assert.match(run.el('status')?.textContent ?? '', /skipped/)
})

void test('review and print views are read-only for students, with an empty-state message', () => {
  for (const mode of ['Review', 'Print']) {
    const run = runQuestion({ mode })
    assert.equal(run.el('controls')?.hidden, true, mode)
    assert.equal(run.el('grade'), null, mode)
    assert.equal(run.root.querySelectorAll('.abshot-images button').length, 0, mode)
    assert.equal(run.el('images')?.classList.contains('abshot-thumbnails'), false, `${mode} shows full-size images`)
    assert.match(run.root.textContent ?? '', /No images were submitted/, mode)
  }
})

void test('teacher grade controls set and clear a points prefix without changing the data', () => {
  const data = answerOf([{ src: PNG_1PX, width: 1, height: 1 }])
  const run = runQuestion({ role: 'teacher', mode: 'Review', answer: data, pointsPossible: 4 })
  const panel = run.el('grade')
  assert.ok(panel)
  assert.equal(panel.hidden, false)
  assert.equal(run.el('grade-max')?.textContent, '/ 4')
  assert.match(run.el('grade-current')?.textContent ?? '', /Not graded yet/)
  const input = run.el<HTMLInputElement>('grade-points')
  const saveButton = run.el<HTMLButtonElement>('grade-save')
  const clearButton = run.el<HTMLButtonElement>('grade-clear')
  assert.ok(input && saveButton && clearButton)

  input.value = '5'
  saveButton.click()
  assert.deepEqual(run.sent, [], 'over the points possible is rejected')
  assert.match(run.el('status')?.textContent ?? '', /0 to 4/)

  input.value = '3.5'
  saveButton.click()
  assert.deepEqual(run.sent, [`3.5|${data}`])
  assert.match(run.el('grade-current')?.textContent ?? '', /Current grade: 3.5 \/ 4/)

  clearButton.click()
  assert.deepEqual(run.sent, [`3.5|${data}`, data])
})

void test('teacher can grade an answer this component cannot display, preserving it exactly', () => {
  const run = runQuestion({ role: 'teacher', mode: 'Review', answer: '1|legacy text answer' })
  assert.equal(run.el<HTMLInputElement>('grade-points')?.value, '1')
  assert.match(run.root.textContent ?? '', /could not be displayed/)
  const input = run.el<HTMLInputElement>('grade-points')
  assert.ok(input)
  input.value = '2'
  run.el<HTMLButtonElement>('grade-save')?.click()
  assert.deepEqual(run.sent, ['2|legacy text answer'])
})

void test('answering view opens a lightbox from a thumbnail, cycles screenshots and returns focus on close', () => {
  const images = [{ src: PNG_1PX, width: 1, height: 1 }, { src: `${PNG_1PX.slice(0, -2)}A=`, width: 2, height: 2 }]
  const run = runQuestion({ answer: answerOf(images) })
  const dialog = run.el<HTMLDialogElement>('lightbox')
  const title = run.el('lightbox-title')
  const image = run.el<HTMLImageElement>('lightbox-image')
  assert.ok(dialog && title && image)
  assert.equal(dialog.open, false)

  const second = run.root.querySelector<HTMLButtonElement>('button[aria-label="View image 2 of 2 full size"]')
  assert.ok(second)
  assert.equal(second.getAttribute('aria-haspopup'), 'dialog')
  second.click()
  assert.equal(dialog.open, true)
  assert.equal(title.textContent, 'Image 2 of 2')
  assert.equal(image.getAttribute('src'), images[1]?.src)
  assert.equal(run.el('lightbox-prev')?.hidden, false)

  run.el<HTMLButtonElement>('lightbox-next')?.click()
  assert.equal(title.textContent, 'Image 1 of 2', 'next wraps around')
  dialog.dispatchEvent(new run.window.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
  assert.equal(title.textContent, 'Image 2 of 2')

  run.el<HTMLButtonElement>('lightbox-close')?.click()
  if (!dialog.open) dialog.dispatchEvent(new run.window.Event('close'))
  assert.equal(dialog.open, false)
  assert.equal(run.window.document.activeElement, second, 'focus returns to the thumbnail')
  assert.deepEqual(run.sent, [], 'viewing never changes the answer')
})

void test('lightbox hides previous/next for a single screenshot', () => {
  const run = runQuestion({ answer: answerOf([{ src: PNG_1PX, width: 1, height: 1 }]) })
  run.root.querySelector<HTMLButtonElement>('button.abshot-thumb')?.click()
  assert.equal(run.el('lightbox-prev')?.hidden, true)
  assert.equal(run.el('lightbox-next')?.hidden, true)
})

const fileDrag = (win: JSDOM['window'], type: string, files: File[]): Event => {
  const event = new win.Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'dataTransfer', { value: { types: ['Files'], files, dropEffect: 'none' } })
  return event
}

void test('pasting does nothing, but dropping files anywhere on the question adds them', async () => {
  const run = runQuestion({})
  const win = run.window as unknown as Record<string, unknown> & { HTMLCanvasElement: { prototype: Record<string, unknown> } }
  let decoded = 0
  win.createImageBitmap = () => { decoded += 1; return Promise.resolve({ width: 10, height: 10, close: () => undefined }) }
  win.HTMLCanvasElement.prototype.getContext = () => ({ fillRect: () => undefined, drawImage: () => undefined, fillStyle: '' })
  win.HTMLCanvasElement.prototype.toDataURL = () => PNG_1PX
  const file = new run.window.File(['x'], 'shot.png', { type: 'image/png' })

  const paste = new run.window.Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(paste, 'clipboardData', { value: { files: [file] } })
  run.window.document.dispatchEvent(paste)
  await new Promise((resolve) => setTimeout(resolve, 20))
  assert.equal(decoded, 0, 'paste is ignored')
  assert.equal(paste.defaultPrevented, false, 'paste is left to the browser')

  const enter = fileDrag(run.window, 'dragenter', [file])
  run.el('images')?.dispatchEvent(enter)
  assert.equal(enter.defaultPrevented, true)
  assert.ok(run.root.classList.contains('abshot-dragover'), 'outline shows while dragging')
  const drop = fileDrag(run.window, 'drop', [file])
  run.window.document.body.dispatchEvent(drop)
  assert.equal(drop.defaultPrevented, true, 'the browser never opens the dropped file')
  assert.ok(!run.root.classList.contains('abshot-dragover'))
  for (let i = 0; i < 20 && run.sent.length === 0; i += 1) await new Promise((resolve) => setTimeout(resolve, 5))
  assert.equal(decoded, 1)
  assert.equal(run.sent.length, 1)
})

void test('review mode cancels file drops without adding them', async () => {
  const run = runQuestion({ mode: 'Review' })
  const file = new run.window.File(['x'], 'shot.png', { type: 'image/png' })
  const enter = fileDrag(run.window, 'dragenter', [file])
  run.window.document.body.dispatchEvent(enter)
  assert.ok(!run.root.classList.contains('abshot-dragover'))
  const drop = fileDrag(run.window, 'drop', [file])
  run.window.document.body.dispatchEvent(drop)
  assert.equal(drop.defaultPrevented, true)
  await new Promise((resolve) => setTimeout(resolve, 20))
  assert.deepEqual(run.sent, [])
})

void test('a one-screenshot question disables adding once it has one, but still shows more saved ones', () => {
  const one = runQuestion({ max: 1, answer: answerOf([{ src: PNG_1PX, width: 1, height: 1 }]) })
  assert.equal(one.el<HTMLInputElement>('file')?.disabled, true)
  assert.equal(one.el('count')?.textContent, '1 of 1 image added.')
  assert.match(one.el('controls')?.textContent ?? '', /One image\./)

  const lowered = runQuestion({ max: 1, answer: answerOf([{ src: PNG_1PX, width: 1, height: 1 }, { src: PNG_1PX, width: 2, height: 2 }]) })
  assert.equal(lowered.root.querySelectorAll('.abshot-images img').length, 2, 'lowering max never hides submitted screenshots')
  assert.equal(lowered.el<HTMLInputElement>('file')?.disabled, true)
})

void test('when getInfo fails nothing is editable or gradable and the connection error stays', () => {
  for (const role of ['student', 'teacher'] as const) {
    const run = runQuestion({ role, getInfoFails: true })
    assert.equal(run.el('controls')?.hidden, true, role)
    assert.equal(run.root.querySelectorAll('button.abshot-thumb, .abshot-remove').length, 0, role)
    if (role === 'teacher') assert.equal(run.el('grade')?.hidden, true)
    assert.match(run.el('status')?.textContent ?? '', /could not connect to Buzz/, role)
  }
})

void test('a save Buzz rejects keeps the previous screenshots and the error message', async () => {
  const saved = [{ src: PNG_1PX, width: 1, height: 1 }]
  const run = runQuestion({ answer: answerOf(saved), setAnswerFails: true })
  const win = run.window as unknown as Record<string, unknown> & { HTMLCanvasElement: { prototype: Record<string, unknown> } }
  win.createImageBitmap = () => Promise.resolve({ width: 10, height: 10, close: () => undefined })
  win.HTMLCanvasElement.prototype.getContext = () => ({ fillRect: () => undefined, drawImage: () => undefined, fillStyle: '' })
  win.HTMLCanvasElement.prototype.toDataURL = () => PNG_1PX
  const input = run.el<HTMLInputElement>('file')
  assert.ok(input)
  Object.defineProperty(input, 'files', { configurable: true, value: [new run.window.File(['x'], 'a.png', { type: 'image/png' })] })
  input.dispatchEvent(new run.window.Event('change', { bubbles: true }))
  for (let i = 0; i < 20 && !/did not accept/.test(run.el('status')?.textContent ?? ''); i += 1) await new Promise((resolve) => setTimeout(resolve, 5))
  assert.match(run.el('status')?.textContent ?? '', /did not accept/)
  assert.equal(run.root.querySelectorAll('.abshot-images img').length, 1, 'previous screenshots are kept')
})

void test('a new image never pushes the whole answer past the budget, even when saved images used a lower max', async () => {
  // Saved under max=1: one image using almost the whole 1.9M-character answer budget.
  const big = { src: `data:image/png;base64,${'A'.repeat(1_880_000)}`, width: 1600, height: 1000 }
  const run = runQuestion({ max: 3, answer: answerOf([big]) })
  const win = run.window as unknown as Record<string, unknown> & { HTMLCanvasElement: { prototype: Record<string, unknown> } }
  let decoded = 0
  win.createImageBitmap = () => { decoded += 1; return Promise.resolve({ width: 10, height: 10, close: () => undefined }) }
  win.HTMLCanvasElement.prototype.getContext = () => ({ fillRect: () => undefined, drawImage: () => undefined, fillStyle: '' })
  win.HTMLCanvasElement.prototype.toDataURL = () => PNG_1PX
  const input = run.el<HTMLInputElement>('file')
  assert.ok(input)
  Object.defineProperty(input, 'files', { configurable: true, value: [new run.window.File(['x'], 'a.png', { type: 'image/png' })] })
  input.dispatchEvent(new run.window.Event('change', { bubbles: true }))
  for (let i = 0; i < 20 && !/no room left/.test(run.el('status')?.textContent ?? ''); i += 1) await new Promise((resolve) => setTimeout(resolve, 5))
  assert.match(run.el('status')?.textContent ?? '', /no room left/)
  assert.equal(decoded, 0, 'the image is refused before encoding')
  assert.deepEqual(run.sent, [])
  assert.equal(run.root.querySelectorAll('.abshot-images img').length, 1)
})

void test('a new image is encoded within the room actually left in the answer', async () => {
  const saved = { src: `data:image/png;base64,${'A'.repeat(1_500_000)}`, width: 1600, height: 1000 }
  const run = runQuestion({ max: 3, answer: answerOf([saved]) })
  const win = run.window as unknown as Record<string, unknown> & { HTMLCanvasElement: { prototype: Record<string, unknown> } }
  win.createImageBitmap = () => Promise.resolve({ width: 1000, height: 500, close: () => undefined })
  win.HTMLCanvasElement.prototype.getContext = () => ({ fillRect: () => undefined, drawImage: () => undefined, fillStyle: '' })
  // PNG (500K) fits the per-image share (~633K) but not the ~400K left; JPEG (300K) fits.
  win.HTMLCanvasElement.prototype.toDataURL = (type: string) => type === 'image/png'
    ? `data:image/png;base64,${'P'.repeat(500_000)}`
    : type === 'image/jpeg' ? `data:image/jpeg;base64,${'J'.repeat(300_000)}` : `data:image/png;base64,${'P'.repeat(500_000)}`
  const input = run.el<HTMLInputElement>('file')
  assert.ok(input)
  Object.defineProperty(input, 'files', { configurable: true, value: [new run.window.File(['x'], 'a.png', { type: 'image/png' })] })
  input.dispatchEvent(new run.window.Event('change', { bubbles: true }))
  for (let i = 0; i < 40 && run.sent.length === 0; i += 1) await new Promise((resolve) => setTimeout(resolve, 5))
  assert.equal(run.sent.length, 1)
  assert.ok((run.sent[0] ?? '').length <= 1_900_000)
  assert.match(run.sent[0] ?? '', /data:image\/jpeg;base64,J/)
})

void test('a partly unreadable answer says so in every mode instead of silently showing a subset', () => {
  const answer = answerOf([{ src: PNG_1PX, width: 1, height: 1 }, { src: 'data:image/svg+xml;base64,PHN2Zz4=', width: 1, height: 1 }])
  for (const [role, mode] of [['student', 'Active'], ['student', 'Review'], ['teacher', 'Review'], ['student', 'Print']] as const) {
    const run = runQuestion({ role, mode, answer })
    assert.equal(run.root.querySelectorAll('.abshot-images img').length, 1, `${role} ${mode}`)
    assert.match(run.el('images')?.textContent ?? '', /Some images in this answer could not be displayed/, `${role} ${mode}`)
  }
  const whole = runQuestion({ mode: 'Review', answer: answerOf([{ src: PNG_1PX, width: 1, height: 1 }]) })
  assert.ok(!(whole.el('images')?.textContent ?? '').includes('could not be displayed'))
})

void test('while an image is processing, remove and grade actions are disabled so nothing is lost', async () => {
  const data = answerOf([{ src: PNG_1PX, width: 1, height: 1 }])
  const run = runQuestion({ role: 'teacher', mode: 'Active', answer: `2|${data}` })
  const win = run.window as unknown as Record<string, unknown> & { HTMLCanvasElement: { prototype: Record<string, unknown> } }
  let release: (value: unknown) => void = () => undefined
  win.createImageBitmap = () => new Promise((resolve) => { release = () => resolve({ width: 10, height: 10, close: () => undefined }) })
  win.HTMLCanvasElement.prototype.getContext = () => ({ fillRect: () => undefined, drawImage: () => undefined, fillStyle: '' })
  win.HTMLCanvasElement.prototype.toDataURL = () => PNG_1PX
  const input = run.el<HTMLInputElement>('file')
  assert.ok(input)
  Object.defineProperty(input, 'files', { configurable: true, value: [new run.window.File(['x'], 'a.png', { type: 'image/png' })] })
  input.dispatchEvent(new run.window.Event('change', { bubbles: true }))
  await new Promise((resolve) => setTimeout(resolve, 5))
  assert.equal(run.root.querySelector<HTMLButtonElement>('.abshot-remove')?.disabled, true, 'remove is disabled while processing')
  assert.equal(run.el<HTMLButtonElement>('grade-save')?.disabled, true, 'save grade is disabled while processing')
  assert.equal(run.el<HTMLButtonElement>('grade-clear')?.disabled, true, 'clear grade is disabled while processing')
  release(undefined)
  for (let i = 0; i < 20 && run.sent.length === 0; i += 1) await new Promise((resolve) => setTimeout(resolve, 5))
  assert.equal(run.root.querySelector<HTMLButtonElement>('.abshot-remove')?.disabled, false)
  assert.equal(run.el<HTMLButtonElement>('grade-save')?.disabled, false)
})
