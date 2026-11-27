import { expect, test } from '@playwright/test'
import { attachConsoleGuard } from '../../support/console-guard'
import { stubSignedInSession } from '../../support/session'
import { importFixture, resumeFixture } from '../v03/helpers'
import { draftCount, openGuestEditor } from './helpers'

/**
 * v0.4 G — the two boundaries that replaced the five-CV cap.
 *
 *   1. Imports keep adding: a second and a third file each become their own
 *      draft in the signed-out workspace (v0.3 refused the second one).
 *   2. The only real limit is IndexedDB quota. When a write throws
 *      `QuotaExceededError` the editor explains it with three ways out —
 *      download a backup, open the drafts list, try again — and the retry
 *      really does write again instead of only clearing the banner.
 */

test.describe('v0.4 G — imports and the quota boundary', () => {
  test('importing a second and third CV adds drafts, not a refusal', async ({ page }) => {
    test.setTimeout(180_000)
    const guard = await attachConsoleGuard(page)
    await openGuestEditor(page)
    expect(await draftCount(page)).toBe(1)

    await importFixture(page, resumeFixture({ fullName: 'Second Import' }), 'second.json')
    await expect.poll(async () => draftCount(page)).toBe(2)

    await importFixture(page, resumeFixture({ fullName: 'Third Import' }), 'third.json')
    await expect.poll(async () => draftCount(page)).toBe(3)

    // No cap message survived anywhere in the dialog.
    await page.locator('.version-btn').click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    // Drafts are named after the imported file, not the person.
    await expect(dialog).toContainText('third.json')
    await expect(dialog).toContainText('second.json')
    await expect(page.locator('.version-row')).toHaveCount(3)
    await expect(page.getByText(/reached its|stop at|5 of 5/i)).toHaveCount(0)

    await guard.assertClean('v0.4 imports without a cap')
  })

  test('a quota failure shows the storage-full banner and the retry writes again', async ({
    page,
  }) => {
    test.setTimeout(180_000)
    const guard = await attachConsoleGuard(page)

    // Every write throws the browser's own quota error, and each attempt is
    // counted so the retry button can be proven to reach IndexedDB again.
    await page.addInitScript(() => {
      ;(window as unknown as { __qaWrites: { attempts: number } }).__qaWrites = { attempts: 0 }
      IDBObjectStore.prototype.put = function blockedPut() {
        ;(window as unknown as { __qaWrites: { attempts: number } }).__qaWrites.attempts += 1
        throw new DOMException('Quota exceeded', 'QuotaExceededError')
      }
    })
    await stubSignedInSession(page)

    await page.goto('/app', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.stage')).toBeVisible({ timeout: 60_000 })
    const dismiss = page.getByRole('button', { name: 'Dismiss local storage notice' })
    if (await dismiss.isVisible().catch(() => false)) await dismiss.click()

    const banner = page.getByTestId('storage-full')
    await expect(banner).toBeVisible({ timeout: 30_000 })
    await expect(banner).toContainText('This browser is out of space')

    const download = banner.getByRole('button', { name: /Download everything first/i })
    const openDrafts = banner.getByRole('button', { name: /Open drafts/i })
    const retry = banner.getByRole('button', { name: /Try saving again/i })
    await expect(download).toBeVisible()
    await expect(openDrafts).toBeVisible()
    await expect(retry).toBeVisible()

    // The download path has to be reachable and say what it did.
    await download.click()
    await expect(page.getByText(/Backup downloaded|Could not download a backup file/i)).toBeVisible({
      timeout: 15_000,
    })

    // "Open drafts" is the way to make room.
    await openDrafts.click()
    await expect(page.getByRole('dialog', { name: 'Drafts & resumes' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()

    // Retry reaches storage again (and still fails here, because the fake
    // browser never accepts a write).
    const before = await page.evaluate(
      () => (window as unknown as { __qaWrites: { attempts: number } }).__qaWrites.attempts,
    )
    await retry.click()
    await expect
      .poll(async () =>
        page.evaluate(
          () => (window as unknown as { __qaWrites: { attempts: number } }).__qaWrites.attempts,
        ),
      )
      .toBeGreaterThan(before)
    await expect(page.getByText(/Draft could not be saved/i)).toBeVisible({ timeout: 15_000 })
    await expect(banner).toBeVisible()

    // The banner is dismissible and does not block the editor.
    await banner.getByRole('button', { name: /Dismiss/i }).click()
    await expect(banner).toBeHidden()
    await expect(page.locator('#personal-name')).toBeVisible()

    await guard.assertClean('v0.4 quota banner')
  })
})
