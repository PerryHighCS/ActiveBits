import { expect, test, type Page } from '@playwright/test'

/**
 * Real-browser coverage for the Buzz screenshot custom question
 * (buzz/questions/screenshot, buzz/README.md).
 *
 * The page imitates Buzz's renderer (PROTOCOL §0a): the definition body runs inside a
 * `sandbox="allow-scripts"` srcdoc frame with an opaque origin, `$QUESTIONID$` replaced,
 * and a `window.CQ` whose `setAnswer` posts `CQ_setAnswer` to the parent.
 */

const QUESTION_ID = '12'

/** JSON safe to embed in an inline `<script>`: no `<`, `>`, `/` or line separators survive. */
function jsonForInlineScript(value: unknown): string {
  return JSON.stringify(value).replace(/[<>/\u2028\u2029]/g, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`)
}

function capturedAnswers(page: Page): Promise<string[]> {
  return page.evaluate(() => (window as unknown as { __answers: string[] }).__answers.slice())
}

async function fetchBody(page: Page, isTeacher: boolean, query = ''): Promise<string> {
  const response = await page.request.post(`/buzz/cq/screenshot${query}`, {
    headers: { 'Content-Type': 'text/xml' },
    data: `<info id="1" mode="Active" isteacher="${String(isTeacher)}"><submission><answer/></submission></info>`,
  })
  expect(response.status()).toBe(200)
  const xml = await response.text()
  return xml.slice(xml.indexOf('<![CDATA[') + 9, xml.indexOf(']]>')).split('$QUESTIONID$').join(QUESTION_ID)
}

async function mountQuestion(page: Page, options: { body: string; mode: string; answer?: string; pointsPossible?: number; frameWidth?: number; autoHeight?: boolean }): Promise<void> {
  const info = { mode: options.mode, submission: { answer: options.answer }, response: { pointspossible: options.pointsPossible ?? 4 } }
  const shim = `<script>window.CQ={getInfo:function(){return ${jsonForInlineScript(info)}},setAnswer:function(id,a){parent.postMessage({name:'CQ_setAnswer',uid:'agxCQ_${QUESTION_ID}',data:{id:id,answer:a}},'*')}};${options.autoHeight === true ? `setInterval(function(){parent.postMessage({name:'CQ_updateHeight',data:{height:document.body.offsetHeight}},'*')},100);` : ''}</script>`
  const srcdoc = `<!doctype html><html><head>${shim}</head><body><div id='${QUESTION_ID}'>${options.body}</div></body></html>`
  await page.setContent(`<!doctype html><body><iframe id="q" sandbox="allow-scripts" style="width:${options.frameWidth ?? 900}px;height:900px"></iframe></body>`)
  await page.evaluate((doc) => {
    const host = window as unknown as { __answers: string[]; __origins: string[] }
    host.__answers = []
    host.__origins = []
    window.addEventListener('message', (event: MessageEvent<{ name?: string; data?: { answer?: string; height?: number } }>) => {
      // Like Buzz: grow the frame to the reported body height (+5), never shrink it.
      if (event.data?.name === 'CQ_updateHeight' && typeof event.data.data?.height === 'number') {
        const frame = document.getElementById('q') as HTMLIFrameElement
        const next = event.data.data.height + 5
        if (next > frame.getBoundingClientRect().height) frame.style.height = `${next}px`
      }
      if (event.data?.name === 'CQ_setAnswer' && typeof event.data.data?.answer === 'string') {
        host.__answers.push(event.data.data.answer)
        host.__origins.push(event.origin)
      }
    })
    const frame = document.getElementById('q') as HTMLIFrameElement
    frame.srcdoc = doc
  }, srcdoc)
}

async function makePng(page: Page, width: number, height: number): Promise<Buffer> {
  const base64 = await page.evaluate(async ([w, h]) => {
    const canvas = new OffscreenCanvas(w, h)
    const context = canvas.getContext('2d')
    if (!context) throw new Error('no 2d context')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, w, h)
    context.fillStyle = '#1f2933'
    context.font = '32px monospace'
    for (let y = 40; y < h; y += 40) context.fillText(`for (int i = 0; i < ${y}; i++) { total += list.get(i); }`, 20, y)
    const blob = await canvas.convertToBlob({ type: 'image/png' })
    const bytes = new Uint8Array(await blob.arrayBuffer())
    let binary = ''
    for (const byte of bytes) binary += String.fromCharCode(byte)
    return btoa(binary)
  }, [width, height] as const)
  return Buffer.from(base64, 'base64')
}

test('student adds a screenshot in a sandboxed Buzz-style frame and it is saved downscaled without a score', async ({ page }) => {
  const body = await fetchBody(page, false)
  await mountQuestion(page, { body, mode: 'Active' })
  const frame = page.frameLocator('#q')
  await expect(frame.getByText('Add Image')).toBeVisible()
  // Without an assessment template the view takes its fixed height once the short wait for one ends
  // (it starts compact because Buzz never shrinks a frame).
  await expect(frame.locator('.abshot')).toHaveClass(/abshot-fixed-height/)
  // No drop zone; the answering view is a fixed 500px (Buzz sizes the frame once), print is not.
  const heights = await frame.locator('.abshot').evaluate((root) => ({
    root: root.getBoundingClientRect().height,
    controls: root.querySelector('.abshot-controls')?.getBoundingClientRect().height ?? 0,
  }))
  expect(heights.root).toBeCloseTo(500, 0)
  expect(heights.controls).toBeLessThan(200)
  // Padding inside the frame on screen, counted within the 500px.
  await expect(frame.locator('.abshot')).toHaveCSS('padding-top', '16px')
  await expect(frame.locator('.abshot')).toHaveCSS('padding-left', '16px')
  // With no images yet, the controls sit in the middle of the 500px view.
  const controlsMid = await frame.locator('.abshot-controls').evaluate((el) => { const r = el.getBoundingClientRect(); return r.top + r.height / 2 })
  expect(Math.abs(controlsMid - 250)).toBeLessThan(15)
  await expect(frame.locator('.abshot-controls')).toHaveCSS('border-top-style', 'none')
  // Centered and stacked: button, then file types/limit, then the count.
  const layout = await frame.locator('.abshot-controls').evaluate((controls) => {
    const box = (selector: string) => controls.querySelector(selector)?.getBoundingClientRect() ?? new DOMRect()
    const center = (rect: DOMRect) => rect.left + rect.width / 2
    const own = controls.getBoundingClientRect()
    return { pick: box('.abshot-pick'), help: box('.abshot-help'), count: box('.abshot-count'), mid: center(own), pickMid: center(box('.abshot-pick')), background: getComputedStyle(controls).backgroundColor }
  })
  expect(Math.abs(layout.pickMid - layout.mid)).toBeLessThan(2)
  expect(layout.help.top).toBeGreaterThanOrEqual(layout.pick.bottom)
  expect(layout.count.top).toBeGreaterThanOrEqual(layout.help.bottom)
  expect(layout.background).toBe('rgba(0, 0, 0, 0)')
  await expect(frame.locator('[data-abshot="grade"]')).toHaveCount(0)

  const png = await makePng(page, 2400, 900)
  await frame.locator('input[type="file"]').setInputFiles({ name: 'code.png', mimeType: 'image/png', buffer: png })
  const thumbnail = frame.getByRole('button', { name: 'View image 1 of 1 full size' })
  await expect(thumbnail).toBeVisible()
  // Controls move to the top and the thumbnail is centered in the space below them.
  const vertical = await frame.locator('.abshot').evaluate((root) => {
    const rect = (sel: string) => root.querySelector(sel)?.getBoundingClientRect() ?? new DOMRect()
    return { controlsBottom: rect('.abshot-controls').bottom, thumb: rect('.abshot-thumb'), rootBottom: root.getBoundingClientRect().bottom }
  })
  const above = vertical.thumb.top - vertical.controlsBottom
  const below = vertical.rootBottom - vertical.thumb.bottom
  expect(Math.abs(above - below)).toBeLessThan(60)
  expect(vertical.thumb.height).toBeLessThanOrEqual(170)
  await expect(frame.getByRole('status')).toHaveText('')

  // CQ_setAnswer reaches the host page asynchronously (postMessage), after the frame's UI updates.
  await expect.poll(async () => (await capturedAnswers(page)).length).toBe(1)
  const answers = await capturedAnswers(page)
  const saved = answers[0] ?? ''
  expect(saved.startsWith('ABSHOT1:')).toBe(true)
  const payload = JSON.parse(saved.slice('ABSHOT1:'.length)) as { images: Array<{ src: string; width: number; height: number }> }
  expect(payload.images).toHaveLength(1)
  expect(payload.images[0]).toMatchObject({ width: 1600, height: 600 })
  expect(payload.images[0]?.src).toMatch(/^data:image\/(?:png|webp|jpeg);base64,/)
  expect(saved.length).toBeLessThan(1_900_000)
  const origins = await page.evaluate(() => (window as unknown as { __origins: string[] }).__origins)
  expect(origins).toEqual(['null'])

  await frame.getByRole('button', { name: 'Remove image 1' }).click()
  await expect(frame.locator('.abshot-images img')).toHaveCount(0)
  await expect.poll(async () => (await capturedAnswers(page)).at(-1)).toBe('')
})

test('print keeps screen size (no blank tail), hides controls and keeps the teacher grade line', async ({ page }) => {
  const body = await fetchBody(page, true)
  const png = await makePng(page, 1200, 400)
  const answer = `2|ABSHOT1:${JSON.stringify({ v: 1, images: [{ src: `data:image/png;base64,${png.toString('base64')}`, width: 1200, height: 400 }] })}`
  await mountQuestion(page, { body, mode: 'Review', answer })
  const frame = page.frameLocator('#q')
  await expect(frame.getByRole('group', { name: 'Teacher grading' })).toBeVisible()
  const contentHeight = () => frame.locator('.abshot-images').evaluate((el) => el.getBoundingClientRect().height)
  const screenImagesHeight = await contentHeight()
  const screenImageWidth = await frame.getByRole('img', { name: 'Image 1 of 1' }).evaluate((img) => img.getBoundingClientRect().width)
  // Natural size (1200 px), never stretched, capped at the printable width (6.5in = 624 CSS px).
  expect(screenImageWidth).toBeCloseTo(624, 0)

  // Paper: Buzz keeps the frame's screen height but lays it out at the printable width.
  await page.emulateMedia({ media: 'print' })
  // No frame padding on paper: the page margins do that, and images keep the full printable width.
  await expect(page.frameLocator('#q').locator('.abshot')).toHaveCSS('padding-top', '0px')
  await page.locator('#q').evaluate((iframe) => { (iframe as HTMLIFrameElement).style.width = '690px' })
  await expect(frame.getByRole('button', { name: 'Save grade' })).toBeHidden()
  await expect(frame.getByText('Current grade: 2 / 4.')).toBeVisible()
  await expect(frame.getByRole('status')).toBeHidden()
  expect(Math.abs((await contentHeight()) - screenImagesHeight)).toBeLessThan(1)
  const printed = await frame.locator('.abshot').evaluate((root) => {
    const img = root.querySelector('.abshot-images img')
    const doc = document.documentElement
    return {
      gapAboveFirstImage: (img?.getBoundingClientRect().top ?? -1) - root.getBoundingClientRect().top,
      overflow: getComputedStyle(doc).overflow,
      horizontalOverflow: doc.scrollWidth - doc.clientWidth,
      imageBorder: img ? getComputedStyle(img).borderTopWidth : '',
      imageWidth: Math.round(img?.getBoundingClientRect().width ?? 0),
    }
  })
  expect(printed).toEqual({ gapAboveFirstImage: 0, overflow: 'hidden', horizontalOverflow: 0, imageBorder: '0px', imageWidth: 624 })
})
test('teacher sets a points grade from Review mode without changing the answer data', async ({ page }) => {
  const body = await fetchBody(page, true)
  const data = `ABSHOT1:${JSON.stringify({ v: 1, images: [] })}`
  await mountQuestion(page, { body, mode: 'Review', answer: data, pointsPossible: 4 })
  const frame = page.frameLocator('#q')
  await frame.getByLabel('Points').fill('3')
  await frame.getByRole('button', { name: 'Save grade' }).click()
  await expect(frame.getByText('Current grade: 3 / 4.')).toBeVisible()
  await expect.poll(() => capturedAnswers(page)).toEqual([`3|${data}`])
})

test('answering view shows thumbnails that open an anchored lightbox', async ({ page }) => {
  const body = await fetchBody(page, false)
  const png = await makePng(page, 1400, 500)
  const src = `data:image/png;base64,${png.toString('base64')}`
  const answer = `ABSHOT1:${JSON.stringify({ v: 1, images: [{ src, width: 1400, height: 500 }, { src, width: 1400, height: 500 }] })}`
  await mountQuestion(page, { body, mode: 'Active', answer })
  const frame = page.frameLocator('#q')

  const thumbnail = frame.getByRole('button', { name: 'View image 2 of 2 full size' })
  const thumbBox = await thumbnail.evaluate((el) => el.getBoundingClientRect().toJSON() as DOMRect)
  expect(thumbBox.height).toBeLessThan(200)

  // Remove control: a red circle with a trash-can icon inside the thumbnail's top-right corner.
  const remove = frame.getByRole('button', { name: 'Remove image 2' })
  await expect(remove.locator('svg[aria-hidden="true"] path')).toHaveCount(1)
  await expect(remove).toHaveCSS('border-radius', '50%')
  await expect(remove).toHaveCSS('background-color', 'rgb(198, 40, 40)')
  const removeBox = await remove.evaluate((el) => el.getBoundingClientRect().toJSON() as DOMRect)
  expect(removeBox.right).toBeLessThanOrEqual(thumbBox.right)
  expect(thumbBox.right - removeBox.right).toBeLessThan(10)
  expect(removeBox.top - thumbBox.top).toBeLessThan(10)

  // Thumbnails are centered while answering, left-aligned when printed.
  const rowOffsets = () => frame.locator('.abshot-images').evaluate((row) => {
    const box = row.getBoundingClientRect()
    const figures = [...row.querySelectorAll('.abshot-figure')].map((figure) => figure.getBoundingClientRect())
    return { left: Math.round(Math.min(...figures.map((f) => f.left)) - box.left), right: Math.round(box.right - Math.max(...figures.map((f) => f.right))) }
  })
  const centered = await rowOffsets()
  expect(Math.abs(centered.left - centered.right)).toBeLessThanOrEqual(1)
  expect(centered.left).toBeGreaterThan(100)
  await page.emulateMedia({ media: 'print' })
  expect((await rowOffsets()).left).toBe(0)
  await page.emulateMedia({ media: 'screen' })

  await thumbnail.click()
  const dialog = frame.getByRole('dialog', { name: 'Image 2 of 2' })
  await expect(dialog).toBeVisible()
  // The lightbox covers the whole 500px answering frame.
  const coverage = await dialog.evaluate((el) => {
    const rect = el.getBoundingClientRect()
    return { top: rect.top + window.scrollY, left: rect.left, width: rect.width, height: rect.height, frameWidth: document.documentElement.clientWidth }
  })
  expect(coverage.top).toBe(0)
  expect(coverage.left).toBe(0)
  expect(coverage.width).toBe(coverage.frameWidth)
  expect(coverage.height).toBe(500)
  // Full size inside a bounded, scrollable view.
  const shownWidth = await dialog.getByRole('img', { name: 'Image 2 of 2' }).evaluate((img) => img.getBoundingClientRect().width)
  expect(shownWidth).toBe(1400)
  const view = dialog.getByRole('region', { name: 'Full-size image (scrollable)' })
  expect(await view.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true)
  await view.focus()
  await page.keyboard.press('ArrowRight')
  await expect(frame.getByRole('dialog', { name: 'Image 2 of 2' })).toBeVisible()
  await expect.poll(() => view.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0)
  await dialog.getByRole('button', { name: 'Close' }).focus()
  const close = dialog.getByRole('button', { name: 'Close' })
  await expect(close).toBeFocused()
  // Close: a red circle × in the dialog's top-right corner.
  await expect(close).toHaveText('×')
  await expect(close).toHaveCSS('border-radius', '50%')
  await expect(close).toHaveCSS('background-color', 'rgb(198, 40, 40)')
  const [closeBox, dialogBox] = await Promise.all([close.boundingBox(), dialog.boundingBox()])
  expect(closeBox && dialogBox && dialogBox.x + dialogBox.width - (closeBox.x + closeBox.width)).toBeLessThan(12)
  expect(closeBox && dialogBox && closeBox.y - dialogBox.y).toBeLessThan(12)

  await page.keyboard.press('ArrowRight')
  await expect(frame.getByRole('dialog', { name: 'Image 1 of 2' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(frame.getByRole('dialog')).toBeHidden()
  await frame.getByRole('button', { name: 'View image 1 of 2 full size' }).click()
  await frame.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
  await expect(frame.getByRole('dialog')).toBeHidden()
  await expect(frame.getByRole('button', { name: 'View image 1 of 2 full size' })).toBeFocused()
  expect(await capturedAnswers(page)).toEqual([])
})

test('a ?max=1 question accepts one screenshot and then disables the picker', async ({ page }) => {
  const body = await fetchBody(page, false, '?max=1')
  await mountQuestion(page, { body, mode: 'Active' })
  const frame = page.frameLocator('#q')
  await expect(frame.getByText('One image.')).toBeVisible()
  const png = await makePng(page, 800, 300)
  const picker = frame.locator('input[type="file"]')
  await picker.setInputFiles([
    { name: 'a.png', mimeType: 'image/png', buffer: png },
    { name: 'b.png', mimeType: 'image/png', buffer: png },
  ])
  await expect(frame.getByRole('button', { name: 'View image 1 of 1 full size' })).toBeVisible()
  await expect(frame.getByRole('status')).toContainText('Only 1 image more fit')
  await expect(picker).toBeDisabled()
  await expect.poll(async () => (await capturedAnswers(page)).length).toBe(1)
})

test('dragging a file onto the question shows the outline and adds it on drop', async ({ page }) => {
  const body = await fetchBody(page, false)
  await mountQuestion(page, { body, mode: 'Active' })
  const frame = page.frameLocator('#q')
  const png = await makePng(page, 900, 300)
  const target = frame.locator('.abshot-images')
  const dataTransfer = await target.evaluateHandle((_el, base64) => {
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
    const transfer = new DataTransfer()
    transfer.items.add(new File([bytes], 'drag.png', { type: 'image/png' }))
    return transfer
  }, png.toString('base64'))
  await target.dispatchEvent('dragenter', { dataTransfer })
  await expect(frame.locator('.abshot')).toHaveClass(/abshot-dragover/)
  await expect(frame.locator('.abshot')).toHaveCSS('outline-style', 'dashed')
  await target.dispatchEvent('drop', { dataTransfer })
  await expect(frame.locator('.abshot')).not.toHaveClass(/abshot-dragover/)
  await expect(frame.getByRole('button', { name: 'View image 1 of 1 full size' })).toBeVisible()
  await expect.poll(async () => (await capturedAnswers(page)).length).toBe(1)
})

test('print never draws screenshots larger than on screen, even when the paper column is wider', async ({ page }) => {
  const body = await fetchBody(page, false)
  const png = await makePng(page, 1200, 900)
  const image = { src: `data:image/png;base64,${png.toString('base64')}`, width: 1200, height: 900 }
  const answer = `ABSHOT1:${JSON.stringify({ v: 1, images: [image, image] })}`
  // A Buzz column narrower than 6.5in on screen; Buzz sizes the frame from this layout.
  await mountQuestion(page, { body, mode: 'Review', answer, frameWidth: 500 })
  const frame = page.frameLocator('#q')
  const imagesHeight = () => frame.locator('.abshot-images').evaluate((el) => el.getBoundingClientRect().height)
  await expect(frame.locator('.abshot-images img').first()).toHaveCSS('--abshot-screen-width', /^\d+px$/)
  const screenHeight = await imagesHeight()

  await page.emulateMedia({ media: 'print' })
  await page.locator('#q').evaluate((iframe) => { (iframe as HTMLIFrameElement).style.width = '690px' })
  await expect.poll(async () => Math.round(await imagesHeight())).toBeLessThanOrEqual(Math.round(screenHeight))
  const widths = await frame.locator('.abshot-images img').evaluateAll((imgs) => imgs.map((img) => Math.round(img.getBoundingClientRect().width)))
  expect(Math.max(...widths)).toBeLessThanOrEqual(500)
})

test('opening a large image in the lightbox grows a Buzz-sized frame instead of clipping it', async ({ page }) => {
  const body = await fetchBody(page, false)
  const png = await makePng(page, 1400, 1000)
  const src = `data:image/png;base64,${png.toString('base64')}`
  const answer = `ABSHOT1:${JSON.stringify({ v: 1, images: [{ src, width: 1400, height: 1000 }] })}`
  await mountQuestion(page, { body, mode: 'Active', answer, autoHeight: true })
  await page.locator('#q').evaluate((iframe) => { (iframe as HTMLIFrameElement).style.height = '60px' })
  const frame = page.frameLocator('#q')
  await frame.getByRole('button', { name: 'View image 1 of 1 full size' }).click()
  const dialog = frame.getByRole('dialog', { name: 'Image 1 of 1' })
  await expect(dialog).toBeVisible()
  const dialogBottom = await dialog.evaluate((el) => el.getBoundingClientRect().bottom + window.scrollY)
  expect(dialogBottom).toBe(500)
  await expect.poll(() => page.locator('#q').evaluate((iframe) => iframe.getBoundingClientRect().height)).toBeGreaterThanOrEqual(dialogBottom)
  // Growth is bounded by the dialog, not by the image's full height (1000px).
  await page.waitForTimeout(400)
  expect(await page.locator('#q').evaluate((iframe) => iframe.getBoundingClientRect().height)).toBeLessThanOrEqual(dialogBottom + 30)
  await expect(dialog.getByRole('img', { name: 'Image 1 of 1' })).toHaveJSProperty('width', 1400)
})

test('printed content never exceeds the frame height, so it cannot print over the next question', async ({ page }) => {
  const body = await fetchBody(page, true)
  const png = await makePng(page, 600, 900)
  const image = { src: `data:image/png;base64,${png.toString('base64')}`, width: 600, height: 900 }
  const answer = `ABSHOT1:${JSON.stringify({ v: 1, images: [image, image, image] })}`
  await mountQuestion(page, { body, mode: 'Review', answer, frameWidth: 700 })
  // A frame shorter than the three images need, as if Buzz sized it before print layout grew them.
  await page.locator('#q').evaluate((iframe) => { (iframe as HTMLIFrameElement).style.height = '1200px' })
  const frame = page.frameLocator('#q')
  await expect(frame.locator('.abshot-images img')).toHaveCount(3)

  await page.emulateMedia({ media: 'print' })
  const measured = await frame.locator('.abshot').evaluate((root) => ({
    contentBottom: root.getBoundingClientRect().bottom + window.scrollY,
    frameHeight: document.documentElement.clientHeight,
    ratios: [...root.querySelectorAll('.abshot-images img')].map((img) => {
      const r = img.getBoundingClientRect()
      return Math.round((r.height / r.width) * 100) / 100
    }),
  }))
  expect(measured.frameHeight).toBe(1200)
  expect(measured.contentBottom).toBeLessThanOrEqual(measured.frameHeight)
  expect(measured.ratios).toEqual([1.5, 1.5, 1.5])
})
