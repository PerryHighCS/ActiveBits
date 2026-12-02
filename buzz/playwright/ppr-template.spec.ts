import { expect, test, type Page } from '@playwright/test'

/**
 * Real-browser coverage for the PPR assessment template (buzz/questions/screenshot/pprTemplate.html)
 * and the screenshot question's print handoff (data-contracts "Buzz screenshot print handoff").
 *
 * The page imitates a Buzz assessment rendered with the template: each `<a:question />` slot
 * holds a `sandbox="allow-scripts"` srcdoc frame running the real question definition.
 */

/** JSON safe to embed in an inline `<script>`: no `<`, `>`, `/` or line separators survive. */
function jsonForInlineScript(value: unknown): string {
  return JSON.stringify(value).replace(/[<>/\u2028\u2029]/g, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`)
}

async function fetchBody(page: Page, isTeacher: boolean, questionId: string): Promise<string> {
  const response = await page.request.post('/buzz/cq/screenshot', {
    headers: { 'Content-Type': 'text/xml' },
    data: `<info id="1" mode="Review" isteacher="${String(isTeacher)}"><submission><answer/></submission></info>`,
  })
  expect(response.status()).toBe(200)
  const xml = await response.text()
  return xml.slice(xml.indexOf('<![CDATA[') + 9, xml.indexOf(']]>')).split('$QUESTIONID$').join(questionId)
}

async function makePngDataUrl(page: Page, width: number, height: number): Promise<string> {
  return page.evaluate(async ([w, h]) => {
    const canvas = new OffscreenCanvas(w, h)
    const context = canvas.getContext('2d')
    if (!context) throw new Error('no 2d context')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, w, h)
    context.fillStyle = '#1f2933'
    context.font = '14px monospace'
    for (let y = 20; y < h; y += 20) context.fillText(`total += list.get(${y});`, 10, y)
    const blob = await canvas.convertToBlob({ type: 'image/png' })
    const bytes = new Uint8Array(await blob.arrayBuffer())
    let binary = ''
    for (const byte of bytes) binary += String.fromCharCode(byte)
    return `data:image/png;base64,${btoa(binary)}`
  }, [width, height] as const)
}

interface SlotQuestion {
  mode: string
  answer: string
  isTeacher?: boolean
}

async function mountTemplate(page: Page, questions: SlotQuestion[]): Promise<void> {
  const response = await page.request.get('/buzz/templates/ppr-assessment-template.html')
  expect(response.status()).toBe(200)
  let template = await response.text()
  let seen = 0
  let slot = 0
  // Like Buzz: each question is a titled block that print keeps on one page. The first slot is
  // the preset's Name question, which Buzz renders natively (no frame); the screenshot
  // questions follow in frames numbered from 0.
  template = template.replace(/<a:question \/>/g, () => {
    seen += 1
    if (seen === 1) return '<div class="buzz-question buzz-name" style="break-inside:avoid"><div class="buzz-title">Name</div><div class="mat-mdc-form-field" style="display:inline-block;width:180px"><div class="mdc-text-field mdc-text-field--filled mdc-text-field--disabled" style="background:#f0f0f0;width:180px"><input class="mat-mdc-input-element" aria-label="Name" value="Ada Lovelace" disabled style="width:150px;color:rgba(0,0,0,0.38);-webkit-text-fill-color:rgba(0,0,0,0.38)"></div></div><div class="question-score">Points: <input aria-label="Points" size="3"> / 0</div></div>'
    const index = slot++
    return `<div class="buzz-question" style="break-inside:avoid"><div class="buzz-title">Q${index + 1}</div><div class="question-score">Points: <input aria-label="Points" size="3"> / 4</div><iframe class="q" data-slot="${index}" sandbox="allow-scripts" style="width:700px;height:900px;border:0"></iframe></div>`
  })
  expect(slot).toBe(questions.length)
  await page.setContent(`<!doctype html><html><body>${template}</body></html>`)
  // Record the questions' ready announcements (registered before any frame loads).
  await page.evaluate(() => {
    const ready: number[] = []
    ;(window as unknown as { __ready: number[] }).__ready = ready
    window.addEventListener('message', (event: MessageEvent<{ type?: string }>) => { if (event.data?.type === 'abshot-print-ready') ready.push(Date.now()) })
  })
  for (const [index, question] of questions.entries()) {
    const id = String(index + 1)
    const body = await fetchBody(page, question.isTeacher === true, id)
    const info = { mode: question.mode, submission: { answer: question.answer }, response: { pointspossible: 4 } }
    const shim = `<script>window.CQ={getInfo:function(){return ${jsonForInlineScript(info)}},setAnswer:function(){}};</script>`
    const srcdoc = `<!doctype html><html><head>${shim}</head><body><div id='${id}'>${body}</div></body></html>`
    await page.evaluate(([slotIndex, doc]) => {
      const frame = document.querySelector<HTMLIFrameElement>(`iframe[data-slot="${slotIndex}"]`)
      if (!frame) throw new Error('missing slot')
      frame.srcdoc = doc
    }, [String(index), srcdoc] as const)
  }
}

const answerOf = (images: Array<{ src: string; width: number; height: number }>, score = ''): string =>
  `${score}ABSHOT1:${JSON.stringify({ v: 1, images })}`

test('in print the template hides prompts and frames and prints each screenshot at full size', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 900 })
  await page.goto('about:blank')
  const tall = await makePngDataUrl(page, 600, 700)
  const wide = await makePngDataUrl(page, 1400, 300)
  await mountTemplate(page, [
    { mode: 'Review', answer: answerOf([{ src: tall, width: 600, height: 700 }, { src: wide, width: 1400, height: 300 }], '3|'), isTeacher: true },
    { mode: 'Review', answer: '' },
    { mode: 'Active', answer: answerOf([{ src: tall, width: 600, height: 700 }]) },
    { mode: 'Review', answer: 'not a screenshot answer' },
  ])

  // Read-only questions with a readable answer hand over their images; Active and unreadable ones keep printing their frame.
  await expect.poll(() => page.locator('iframe.ppr-replaced').count()).toBe(2)
  const replaced = await page.locator('iframe.q').evaluateAll((frames) => frames.map((frame) => frame.classList.contains('ppr-replaced')))
  expect(replaced).toEqual([true, true, false, false])

  // On screen nothing changes: prompts and frames show, the print copies do not.
  await expect(page.locator('.ppr-prompt').first()).toBeVisible()
  await expect(page.locator('iframe.q').first()).toBeVisible()
  await expect(page.locator('.ppr-print-copy').first()).toBeHidden()
  // Screen padding keeps the instructions and question titles off Buzz's page edge.
  await expect(page.locator('.ppr-prompt').first()).toHaveCSS('padding-left', '16px')
  await expect(page.locator('.ppr-item').first()).toHaveCSS('padding-left', '16px')

  await expect(page.locator('.question-score').first()).toBeVisible()

  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.ppr-prompt').first()).toBeHidden()
  // The Name question prints first; Buzz's points boxes stay off the printout.
  await expect(page.getByRole('textbox', { name: 'Name' })).toBeVisible()
  await expect(page.locator('.ppr-item').first()).toContainText('Name')
  // Buzz's disabled Material input prints in full contrast (black on no background).
  const name = page.getByRole('textbox', { name: 'Name' })
  await expect(name).toHaveCSS('color', 'rgb(0, 0, 0)')
  await expect(name).toHaveCSS('-webkit-text-fill-color', 'rgb(0, 0, 0)')
  await expect(name).toHaveCSS('opacity', '1')
  await expect(page.locator('.ppr-name .mdc-text-field')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(page.locator('.question-score')).toHaveCount(5)
  for (const score of await page.locator('.question-score').all()) await expect(score).toBeHidden()
  await expect(page.locator('.ppr-item').first()).toHaveCSS('padding-left', '0px')
  await expect(page.locator('iframe.q').nth(0)).toBeHidden()
  await expect(page.locator('iframe.q').nth(2)).toBeVisible()
  const first = page.locator('.ppr-print-copy').nth(0)
  await expect(first).toBeVisible()
  const sizes = await first.locator('img').evaluateAll((images) => images.map((img) => {
    const rect = img.getBoundingClientRect()
    return { width: Math.round(rect.width), height: Math.round(rect.height), breakInside: getComputedStyle(img).breakInside, alt: img.getAttribute('alt') }
  }))
  // Natural size when it fits; only scaled down to the column width (or one page, 9in), never shrunk otherwise.
  expect(sizes[0]).toMatchObject({ width: 600, height: 700, breakInside: 'avoid', alt: 'Image 1 of 2' })
  const columnWidth = await first.evaluate((el) => el.getBoundingClientRect().width)
  expect(sizes[1]?.width).toBe(Math.round(Math.min(1400, columnWidth)))
  expect(sizes[1]?.height).toBe(Math.round(300 * Math.min(1400, columnWidth) / 1400))
  // Images are shown from blob: URLs built from the validated bytes, never from the message string.
  const sources = await first.locator('img').evaluateAll((images) => images.map((img) => img.getAttribute('src') ?? ''))
  expect(sources.every((src) => src.startsWith('blob:'))).toBe(true)
  // The title stays with the first image, but the question block may now break between images
  // instead of jumping to a fresh page; a question that kept its frame keeps Buzz's rule.
  await expect(first).toHaveCSS('break-before', 'avoid')
  const blockBreaks = await page.locator('.buzz-question').evaluateAll((blocks) => blocks.map((block) => getComputedStyle(block).breakInside))
  expect(blockBreaks).toEqual(['avoid', 'auto', 'auto', 'avoid', 'avoid'])
  const slotBreak = await page.locator('.ppr-item').first().evaluate((item) => getComputedStyle(item).breakInside)
  expect(slotBreak).toBe('auto')
  await expect(page.locator('.ppr-print-copy').nth(1)).toHaveText('No images were submitted.')
})

test('the template ignores replies that are not from a question frame or carry unsafe images', async ({ page }) => {
  await page.goto('about:blank')
  const png = await makePngDataUrl(page, 100, 100)
  await mountTemplate(page, [
    { mode: 'Active', answer: '' },
    { mode: 'Active', answer: '' },
    { mode: 'Active', answer: '' },
    { mode: 'Active', answer: '' },
  ])
  // A reply from the page itself (not a question frame) is ignored.
  await page.evaluate((src) => window.postMessage({ type: 'abshot-print-images', v: 1, images: [{ src, width: 100, height: 100 }] }, '*'), png)
  // A question frame whose reply holds any image the template cannot show (SVG, a script URL, or a
  // data URL whose Base64 does not decode) keeps printing its own frame: no partial or empty copy.
  const replyFrom = (images: string) => page.evaluate((list) => {
    const frame = document.querySelector<HTMLIFrameElement>('iframe[data-slot="0"]')
    if (!frame) throw new Error('missing slot')
    frame.srcdoc = `<!doctype html><script>parent.postMessage({type:'abshot-print-images',v:1,images:${list}},'*')</script>`
  }, images)
  // The template marks the frame after handling each reply, so every check waits for that reply.
  const slot0 = page.locator('iframe[data-slot="0"]')
  const handled = async (count: number, outcome: 'copied' | 'rejected') => {
    await expect(slot0).toHaveAttribute('data-ppr-handoff-count', String(count))
    await expect(slot0).toHaveAttribute('data-ppr-handoff', outcome)
  }
  await replyFrom(`[{src:'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',width:1,height:1},{src:'javascript:alert(1)',width:1,height:1}]`)
  await handled(1, 'rejected')
  await expect(page.locator('iframe.ppr-replaced')).toHaveCount(0)
  await expect(page.locator('.ppr-print-copy')).toHaveCount(0)

  // A good reply first, then a mixed one whose second image does not decode from Base64: the copy is dropped.
  await replyFrom(JSON.stringify([{ src: png, width: 100, height: 100 }]))
  await handled(2, 'copied')
  await expect(page.locator('iframe.ppr-replaced')).toHaveCount(1)
  await replyFrom(JSON.stringify([{ src: png, width: 100, height: 100 }, { src: 'data:image/png;base64,A', width: 1, height: 1 }]))
  await handled(3, 'rejected')
  await expect(page.locator('iframe.ppr-replaced')).toHaveCount(0)
  await expect(page.locator('.ppr-print-copy')).toHaveCount(0)

  // Valid Base64 whose bytes are not an image ("hello") fails to decode as an image: same fallback.
  await replyFrom(JSON.stringify([{ src: png, width: 100, height: 100 }]))
  await handled(4, 'copied')
  await replyFrom(JSON.stringify([{ src: 'data:image/png;base64,aGVsbG8=', width: 1, height: 1 }]))
  await handled(5, 'rejected')
  await expect(page.locator('iframe.ppr-replaced')).toHaveCount(0)
  await expect(page.locator('.ppr-print-copy')).toHaveCount(0)
})

test('a reloaded question frame drops its old copy and hands over again', async ({ page }) => {
  await page.goto('about:blank')
  const png = await makePngDataUrl(page, 200, 100)
  const questions = [
    { mode: 'Review', answer: answerOf([{ src: png, width: 200, height: 100 }], '3|'), isTeacher: true },
    { mode: 'Review', answer: '' },
    { mode: 'Review', answer: '' },
    { mode: 'Review', answer: '' },
  ]
  await mountTemplate(page, questions)
  const slot0 = page.locator('iframe[data-slot="0"]')
  await expect(page.locator('iframe[data-slot="0"] + .ppr-print-copy')).toHaveCount(1)
  const before = Number(await slot0.getAttribute('data-ppr-handoff-count'))
  // Reload the first frame with the same document: it starts over and announces itself again.
  await page.evaluate(() => {
    const frame = document.querySelector<HTMLIFrameElement>('iframe[data-slot="0"]')
    if (!frame) throw new Error('missing slot')
    const doc = frame.srcdoc
    frame.srcdoc = ''
    frame.srcdoc = doc
  })
  // The new load was asked again and handed over a fresh copy (one copy per frame).
  await expect.poll(async () => Number(await slot0.getAttribute('data-ppr-handoff-count'))).toBeGreaterThan(before)
  await expect(slot0).toHaveAttribute('data-ppr-handoff', 'copied')
  await expect(page.locator('iframe[data-slot="0"] + .ppr-print-copy')).toHaveCount(1)
  await expect(page.locator('.ppr-print-copy')).toHaveCount(4)
})

test('every question announces itself when it loads, so the template can greet late ones too', async ({ page }) => {
  await page.goto('about:blank')
  const png = await makePngDataUrl(page, 200, 100)
  await mountTemplate(page, [
    { mode: 'Review', answer: answerOf([{ src: png, width: 200, height: 100 }], '3|'), isTeacher: true },
    { mode: 'Review', answer: answerOf([{ src: png, width: 200, height: 100 }]) },
    { mode: 'Active', answer: '' },
    { mode: 'Review', answer: '' },
  ])
  await expect.poll(() => page.evaluate(() => (window as unknown as { __ready: number[] }).__ready.length)).toBe(4)
  // The three read-only questions hand over; the answering one keeps its frame.
  await expect(page.locator('iframe.ppr-replaced')).toHaveCount(3)
  await expect(page.locator('iframe[data-slot="2"]')).not.toHaveClass(/ppr-replaced/)
})

test('read-only views get a print button that prints once every question has handed over', async ({ page }) => {
  await page.goto('about:blank')
  const png = await makePngDataUrl(page, 200, 100)
  await mountTemplate(page, [
    { mode: 'Review', answer: answerOf([{ src: png, width: 200, height: 100 }]), isTeacher: true },
    { mode: 'Review', answer: '' },
    { mode: 'Review', answer: 'not a screenshot answer' },
    { mode: 'Review', answer: answerOf([{ src: png, width: 200, height: 100 }]) },
  ])
  // Every readable question has handed over once before the click.
  await expect(page.locator('iframe.ppr-replaced')).toHaveCount(3)
  // Record each print with the handoff state at that moment, instead of opening the dialog.
  await page.evaluate(() => {
    const prints: Array<{ outcomes: string[]; counts: number[] }> = []
    ;(window as unknown as { __prints: typeof prints }).__prints = prints
    window.print = () => {
      const frames = Array.from(document.querySelectorAll('iframe.q'))
      prints.push({
        outcomes: frames.map((frame) => frame.getAttribute('data-ppr-handoff') ?? ''),
        counts: frames.map((frame) => Number(frame.getAttribute('data-ppr-handoff-count') ?? 0)),
      })
    }
  })
  const countsBefore = await page.locator('iframe.q').evaluateAll((frames) => frames.map((frame) => Number(frame.getAttribute('data-ppr-handoff-count') ?? 0)))
  const button = page.getByRole('button', { name: 'Print PPR' })
  await expect(button).toBeVisible()
  await button.click()
  // An unreadable answer is never handed over (its frame prints its own note), so the button
  // prints after its 3-second wait at the latest, with every readable question copied.
  const prints = () => page.evaluate(() => (window as unknown as { __prints: Array<{ outcomes: string[]; counts: number[] }> }).__prints)
  await expect.poll(prints, { timeout: 6000 }).toHaveLength(1)
  const [printed] = await prints()
  expect(printed?.outcomes).toEqual(['copied', 'copied', '', 'copied'])
  // Questions that already had a copy were asked again and handed over after the click.
  for (const slot of [0, 1, 3]) expect(printed?.counts[slot]).toBeGreaterThan(countsBefore[slot] ?? 0)
  await expect(button).toBeEnabled()
  await expect(page.getByRole('status')).toHaveText('')
  // The button itself never prints.
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.ppr-toolbar')).toBeHidden()
})

/**
 * A stand-in question that speaks the handoff protocol but replies only when the test calls
 * `__reply()` (with no images, so the copy needs no decoding), so a test controls the order.
 */
const STUB_QUESTION = `<!doctype html><html><body><script>
  window.__requests = 0;
  window.addEventListener('message', function (event) {
    if (event.source === window.parent && event.data && event.data.type === 'abshot-print-request') window.__requests += 1;
  });
  window.__reply = function () { window.parent.postMessage({ type: 'abshot-print-images', v: 1, images: [] }, '*'); };
  window.parent.postMessage({ type: 'abshot-print-ready', v: 1 }, '*');
</script></body></html>`

test('a question that reloads while printing waits must hand over again from its new load', async ({ page }) => {
  await page.goto('about:blank')
  await mountTemplate(page, [
    { mode: 'Review', answer: '' },
    { mode: 'Review', answer: '' },
    { mode: 'Review', answer: '' },
    { mode: 'Review', answer: '' },
  ])
  await expect(page.locator('iframe.ppr-replaced')).toHaveCount(4)
  const slot = (index: number) => page.locator(`iframe[data-slot="${index}"]`)
  const loadStub = (index: number) => slot(index).evaluate((frame, doc) => { (frame as HTMLIFrameElement).srcdoc = doc }, STUB_QUESTION)
  const stub = async (index: number) => {
    const frame = await (await slot(index).elementHandle())?.contentFrame()
    if (!frame) throw new Error(`no frame in slot ${index}`)
    return frame
  }
  const requests = async (index: number) => (await stub(index)).evaluate(() => (window as unknown as { __requests: number }).__requests)
  const reply = async (index: number) => (await stub(index)).evaluate(() => { (window as unknown as { __reply: () => void }).__reply() })
  const count = async (index: number) => Number(await slot(index).getAttribute('data-ppr-handoff-count') ?? 0)

  // Slots 0 and 3 become stubs; each hands over once so the print button has a baseline.
  for (const index of [0, 3]) {
    await loadStub(index)
    await expect.poll(() => requests(index)).toBeGreaterThan(0)
    await reply(index)
    await expect(slot(index)).toHaveAttribute('data-ppr-handoff', 'copied')
  }
  await page.evaluate(() => {
    const prints: string[][] = []
    ;(window as unknown as { __prints: string[][] }).__prints = prints
    window.print = () => { prints.push(Array.from(document.querySelectorAll('iframe.q'), (frame) => frame.getAttribute('data-ppr-handoff') ?? '')) }
  })
  const printed = () => page.evaluate(() => (window as unknown as { __prints: string[][] }).__prints)

  const asked = [await requests(0), await requests(3)] as const
  await page.getByRole('button', { name: 'Print PPR' }).click()
  // Slot 0 answers the print request, then reloads before slot 3 has answered.
  await expect.poll(() => requests(0)).toBeGreaterThan(asked[0])
  const before = await count(0)
  await reply(0)
  await expect.poll(() => count(0)).toBeGreaterThan(before)
  await loadStub(0)
  await expect(slot(0)).not.toHaveAttribute('data-ppr-handoff', /.*/)
  // Slot 3 answers: every count has passed the click, but slot 0's new load has not handed over.
  await expect.poll(() => requests(3)).toBeGreaterThan(asked[1])
  const slot3Before = await count(3)
  await reply(3)
  await expect.poll(() => count(3)).toBeGreaterThan(slot3Before)
  expect(await printed()).toEqual([])
  // The new load hands over; now the page prints, with every question copied.
  await expect.poll(() => requests(0)).toBeGreaterThan(0)
  await reply(0)
  await expect.poll(printed).toEqual([['copied', 'copied', 'copied', 'copied']])
})

test('while students answer the template shows no print button', async ({ page }) => {
  await page.goto('about:blank')
  await mountTemplate(page, [
    { mode: 'Active', answer: '' },
    { mode: 'Active', answer: '' },
    { mode: 'Active', answer: '' },
    { mode: 'Active', answer: '' },
  ])
  await expect.poll(() => page.evaluate(() => (window as unknown as { __ready: number[] }).__ready.length)).toBe(4)
  for (const slot of [0, 1, 2, 3]) {
    await expect(page.frameLocator(`iframe[data-slot="${slot}"]`).locator('.abshot')).toHaveClass(/abshot-hosted/)
  }
  await expect(page.locator('.ppr-toolbar')).toBeHidden()
})

test('inside the template an answering question stays compact and opens a full-window lightbox on the page', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 800 })
  await page.goto('about:blank')
  const tall = await makePngDataUrl(page, 600, 1200)
  const small = await makePngDataUrl(page, 200, 100)
  await mountTemplate(page, [
    { mode: 'Active', answer: answerOf([{ src: tall, width: 600, height: 1200 }, { src: small, width: 200, height: 100 }]) },
    { mode: 'Active', answer: '' },
    { mode: 'Review', answer: '' },
    { mode: 'Review', answer: '' },
  ])
  const frame = page.frameLocator('iframe[data-slot="0"]')
  const root = frame.locator('.abshot')
  await expect(root).toHaveClass(/abshot-hosted/)
  // Well past the wait for a template: still compact, never the standalone 500px.
  await page.waitForTimeout(2000)
  await expect(root).not.toHaveClass(/abshot-fixed-height/)
  expect(await root.evaluate((el) => el.getBoundingClientRect().height)).toBeLessThan(450)
  await expect(page.frameLocator('iframe[data-slot="1"]').locator('.abshot')).not.toHaveClass(/abshot-fixed-height/)

  await frame.getByRole('button', { name: 'View image 2 of 2 full size' }).click()
  const dialog = page.getByRole('dialog', { name: 'Image 2 of 2' })
  await expect(dialog).toBeVisible()
  // The in-frame lightbox stays closed; the page one fills the window.
  await expect(frame.locator('dialog.abshot-lightbox')).not.toHaveAttribute('open', '')
  const box = await dialog.evaluate((el) => el.getBoundingClientRect())
  expect(box.width).toBeGreaterThan(900)
  expect(box.height).toBeGreaterThan(700)
  await expect(page.getByRole('button', { name: 'Close' })).toBeFocused()

  await page.getByRole('button', { name: 'Previous image' }).click()
  await expect(page.getByRole('heading', { name: 'Image 1 of 2' })).toBeVisible()
  // Full size: the 600x1200 image is not scaled down; the view scrolls instead.
  const image = page.locator('dialog.ppr-lightbox img')
  // The new blob image loads asynchronously; wait for it to decode before measuring.
  await expect.poll(() => image.evaluate(async (img: HTMLImageElement) => {
    await img.decode().catch(() => undefined)
    return Math.round(img.getBoundingClientRect().height)
  })).toBe(1200)
  expect(await image.getAttribute('src')).toMatch(/^blob:/)
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('heading', { name: 'Image 2 of 2' })).toBeVisible()

  // A second open request while the lightbox is open replaces it without blanking it.
  await frame.locator('body').evaluate((_body, src) => {
    parent.postMessage({ type: 'abshot-lightbox-open', v: 1, index: 0, images: [{ src, width: 200, height: 100 }] }, '*')
  }, small)
  await expect(page.getByRole('heading', { name: 'Image 1 of 1' })).toBeVisible()
  await expect.poll(() => image.evaluate(async (img: HTMLImageElement) => {
    await img.decode().catch(() => undefined)
    return img.getAttribute('src') !== null && img.naturalWidth === 200
  })).toBe(true)
  await expect(page.locator('dialog.ppr-lightbox')).toHaveAttribute('open', '')

  await page.keyboard.press('Escape')
  await expect(page.locator('dialog.ppr-lightbox')).toBeHidden()
  // Focus returns to the thumbnail that is showing.
  await expect(frame.getByRole('button', { name: 'View image 1 of 2 full size' })).toBeFocused()
})
