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

  await page.getByRole('button', { name: 'Copy Buzz question text for Screenshot response: AP CSP Personalized Project Reference (4 questions)' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Copied' })).toBeVisible()

  const copiedTexts = await page.evaluate(() => (window as unknown as { __copied: string[] }).__copied)
  expect(copiedTexts).toHaveLength(1)
  const copied = copiedTexts[0] ?? ''
  expect(copied).toBe(await page.locator('pre', { hasText: '4) List (ii)' }).textContent())
  const blocks = copied.split('\n\n')
  expect(blocks).toHaveLength(4)
  for (const [index, block] of blocks.entries()) {
    const lines = block.split('\n')
    expect(lines[0]).toBe('Type: C')
    expect(lines[1]).toBe(`Custom: ${baseURL ?? ''}/buzz/cq/screenshot`)
    expect(lines[2]).toMatch(new RegExp(`^${index + 1}\\) `))
  }
})
