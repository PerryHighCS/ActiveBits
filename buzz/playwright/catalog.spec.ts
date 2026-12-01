import { expect, test } from '@playwright/test'

/** Real-browser coverage for the `/buzz` catalog's click-to-copy question text (buzz/server/catalog.ts). */

test('catalog copies Buzz question text for the PPR preset to the clipboard', async ({ page, context, baseURL }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/buzz')
  await expect(page.getByRole('heading', { level: 1, name: 'Buzz custom questions' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: 'Screenshot response' })).toBeVisible()

  await page.getByRole('button', { name: 'Copy Buzz question text for Screenshot response: AP CSP Personalized Project Reference (4 questions)' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Copied' })).toBeVisible()

  const copied = await page.evaluate(() => navigator.clipboard.readText())
  const blocks = copied.split('\n\n')
  expect(blocks).toHaveLength(4)
  for (const [index, block] of blocks.entries()) {
    const lines = block.split('\n')
    expect(lines[0]).toBe('Type: C')
    expect(lines[1]).toBe(`Custom: ${baseURL ?? ''}/buzz/cq/screenshot`)
    expect(lines[2]).toMatch(new RegExp(`^${index + 1}\\) `))
  }
})
