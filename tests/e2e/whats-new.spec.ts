import { expect, test } from '@playwright/test'
import { RELEASE_VERSION, WHATS_NEW_KEY, stubSignedInSession } from '../support/session'

/**
 * The one-per-release bulletin: a short "what's new" card after a version
 * change, dismissed for good on the next visit — unless the version moves
 * again. The session stub marks the current release as read so the rest of the
 * suite never meets this dialog; each test here un-reads it on purpose.
 */

const PREVIOUS_VERSION = '0.4.8'

test('the bulletin appears once, then stays away until the next version', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await stubSignedInSession(page, undefined, { seedRelease: false })

  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  const bulletin = page.getByRole('dialog', { name: 'What’s new' })
  await expect(bulletin).toBeVisible()
  await expect(bulletin).toContainText('Click the page, land in the field')
  await expect(bulletin).toContainText(RELEASE_VERSION)

  // Seeing it is not reading it: the receipt is written only when it closes.
  expect(await page.evaluate((key) => localStorage.getItem(key), WHATS_NEW_KEY)).toBeNull()

  await bulletin.getByRole('button', { name: 'Back to my CV' }).click()
  await expect(bulletin).toBeHidden()
  expect(await page.evaluate((key) => localStorage.getItem(key), WHATS_NEW_KEY)).toBe(
    RELEASE_VERSION,
  )

  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.locator('.stage')).toBeVisible()
  // Nothing to await for an absent dialog, so give the open delay a full beat.
  await page.waitForTimeout(1200)
  await expect(page.locator('.whats-new')).toHaveCount(0)
})

test('a new app version brings the bulletin back', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await stubSignedInSession(page)
  // Written after the helper's init script: last write wins.
  await page.addInitScript(
    ([key, version]) => window.localStorage.setItem(key, version),
    [WHATS_NEW_KEY, PREVIOUS_VERSION] as const,
  )

  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  const bulletin = page.getByRole('dialog', { name: 'What’s new' })
  await expect(bulletin).toBeVisible()

  // Escape closes it too, and still counts as read.
  await page.keyboard.press('Escape')
  await expect(bulletin).toBeHidden()
  expect(await page.evaluate((key) => localStorage.getItem(key), WHATS_NEW_KEY)).toBe(
    RELEASE_VERSION,
  )
})
