import { expect, test } from '@playwright/test'

/** Real-browser coverage for the `/buzz` catalog's click-to-copy question text (buzz/server/catalog.ts). */

test('catalog copies Buzz question text for the PPR preset to the clipboard', async ({ page, baseURL }) => {
  // Capture writes with a stub: clipboard permissions differ per browser (WebKit has no
  // grantable clipboard-write), and this checks the page's own copy path in every engine.
  await page.addInitScript(() => {
    const copied: string[] = []
    ;(window as unknown as { __copied: string[] }).__copied = copied
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: (text: string) => { copied.push(text); return Promise.resolve() } },
    })
  })
  await page.goto('/buzz')
  await expect(page.getByRole('heading', { level: 1, name: 'Buzz custom questions' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: 'Screenshot response' })).toBeVisible()

  await page.getByRole('button', { name: 'Copy Buzz question text for Screenshot response: AP CSP Personalized Project Reference (full assessment)' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Copied' })).toBeVisible()

  const copiedTexts = await page.evaluate(() => (window as unknown as { __copied: string[] }).__copied)
  expect(copiedTexts).toHaveLength(1)
  const copied = copiedTexts[0] ?? ''
  expect(copied).toBe(await page.locator('pre', { hasText: 'Options: MaintainQuestionOrder' }).textContent())
  const blocks = copied.split('\n\nType: ').map((block, index) => (index === 0 ? block : `Type: ${block}`))
  expect(blocks.map((block) => block.split('\n')[0])).toEqual(['Type: F', 'Type: C', 'Type: C', 'Type: C', 'Type: C'])
  const customLines = copied.split('\n').filter((line) => line.startsWith('Custom: '))
  expect(customLines).toEqual(Array(4).fill(`Custom: ${baseURL ?? ''}/buzz/cq/screenshot`))
  // Name: 40 underscores size Buzz's answer box; `a.` is its empty answer line.
  expect(blocks[0]).toBe(`Type: F\n1) Name: ${'_'.repeat(40)}\na.`)
  expect(blocks.slice(1).map((block) => block.split('\n').at(-1))).toEqual(['2) Procedure (i)', '3) Procedure (ii)', '4) List (i)', '5) List (ii)'])

  // The preset's assessment template downloads as an HTML file with one slot per question.
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: /Download the assessment template/ }).click(),
  ])
  expect(download.suggestedFilename()).toBe('ppr-assessment-template.html')
})

test('catalog settings rewrite the Custom URL in every preset and ignore out-of-range values', async ({ page, baseURL }) => {
  await page.goto('/buzz')
  const base = `${baseURL ?? ''}/buzz/cq/screenshot`
  const setting = page.getByLabel('Images allowed')
  await expect(setting).toHaveValue('3')
  const specs = page.locator('section', { has: page.getByRole('heading', { name: 'Screenshot response' }) }).locator('pre')
  await expect(specs.first()).toContainText(`Custom: ${base}\n`)

  await setting.fill('1')
  for (const spec of await specs.all()) {
    const text = (await spec.textContent()) ?? ''
    const urls = text.split('\n').filter((line) => line.startsWith('Custom: '))
    expect(urls.length).toBeGreaterThan(0)
    for (const line of urls) expect(line).toBe(`Custom: ${base}?max=1`)
  }
  await expect(page.locator('code[data-custom-url-text]')).toHaveText(`${base}?max=1`)
  await expect(setting).toHaveAttribute('aria-invalid', 'false')

  await setting.fill('9')
  await expect(setting).toHaveAttribute('aria-invalid', 'true')
  await expect(page.locator('code[data-custom-url-text]')).toHaveText(base)
})
