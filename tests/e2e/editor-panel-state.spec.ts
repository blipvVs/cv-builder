import { expect, test } from '@playwright/test'
import { stubSignedInSession } from '../support/session'

/**
 * Bug 1 regression guard on the path a phone actually takes: the Edit/Preview
 * switch hides the editor with CSS, which resets its scrollTop. Expanded and
 * collapsed sections, and the scroll offset, must all come back unchanged.
 */
test('Edit/Preview round trips keep every section state and the scroll offset', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await stubSignedInSession(page)
  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.editor-panel')).toBeVisible()
  const dismiss = page.getByRole('button', { name: 'Dismiss local storage notice' })
  if (await dismiss.isVisible().catch(() => false)) await dismiss.click()

  // Three cards, mixed open/closed: open the first and third, keep the second
  // closed, so a blanket "everything resets to its default" cannot pass.
  const toggles = page.locator('.section-card .section-head button[aria-expanded]')
  const wanted = [true, false, true]
  for (let index = 0; index < wanted.length; index += 1) {
    const toggle = toggles.nth(index)
    if (((await toggle.getAttribute('aria-expanded')) === 'true') !== wanted[index]) {
      await toggle.click()
    }
    await expect(toggle).toHaveAttribute('aria-expanded', String(wanted[index]))
  }

  const editorBody = page.locator('.editor-panel__body')
  await editorBody.evaluate((node) => {
    node.scrollTop = 420
  })
  await expect.poll(() => editorBody.evaluate((node) => node.scrollTop)).toBeGreaterThan(0)
  const before = await editorBody.evaluate((node) => node.scrollTop)

  for (let round = 0; round < 3; round += 1) {
    await page.getByRole('button', { name: 'Preview', exact: true }).click()
    await expect(page.locator('.editor-panel')).toBeHidden()
    await page.getByRole('button', { name: 'Edit', exact: true }).click()
    await expect(page.locator('.editor-panel')).toBeVisible()

    for (let index = 0; index < wanted.length; index += 1) {
      await expect(toggles.nth(index)).toHaveAttribute('aria-expanded', String(wanted[index]))
    }
    await expect.poll(() => editorBody.evaluate((node) => node.scrollTop)).toBe(before)
  }
})
