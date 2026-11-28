import { expect, test } from '@playwright/test'
import { attachConsoleGuard } from '../../support/console-guard'
import { importFixture, resumeFixture } from '../v03/helpers'
import { PREVIEW, draftCount, openDrafts, openGuestEditor } from './helpers'

/**
 * v0.4.4 — "Clear all data" beside "Download backup file".
 *
 * The point of the button is a real wipe: every draft, every autosaved change
 * and every previous snapshot, in the signed-out workspace as well. The page
 * must then land on the sample CV a first visit gets, and a reload must not
 * bring the cleared content back.
 */
test.describe('v0.4.4 — clear all data', () => {
  test('clears every guest draft and stays cleared after a reload', async ({ page }) => {
    test.setTimeout(180_000)
    const guard = await attachConsoleGuard(page)
    await openGuestEditor(page)
    expect(await draftCount(page)).toBe(1)

    await importFixture(page, resumeFixture({ fullName: 'Doomed Person' }), 'doomed.json')
    await expect.poll(async () => draftCount(page)).toBe(2)
    await expect(page.locator(PREVIEW)).toContainText('Doomed Person')

    const dialog = await openDrafts(page)
    const backup = dialog.getByTestId('backup-download')
    const reset = dialog.getByTestId('reset-all-data')
    await expect(backup).toBeVisible()
    await expect(reset).toBeVisible()
    await expect(reset).toContainText('Clear all data')

    // The request was "beside Download backup file": same row, same height.
    const backupBox = await backup.boundingBox()
    const resetBox = await reset.boundingBox()
    expect(backupBox).not.toBeNull()
    expect(resetBox).not.toBeNull()
    expect(Math.abs(backupBox!.y - resetBox!.y)).toBeLessThan(4)

    // Cancel is a real cancel: nothing is deleted before the second click.
    await reset.click()
    const confirm = page.getByRole('dialog', { name: 'Clear all data?' })
    await expect(confirm).toBeVisible()
    await expect(confirm).toContainText('cannot be undone')
    await confirm.getByRole('button', { name: 'Cancel' }).click()
    await expect(confirm).toBeHidden()
    await expect(page.locator('.version-row')).toHaveCount(2)

    await reset.click()
    await expect(confirm).toBeVisible()
    await confirm.getByTestId('reset-all-data-confirm').click()

    await expect(page.getByText('All CV data cleared in this browser.')).toBeVisible()
    await expect(dialog).toBeHidden()
    await expect.poll(async () => draftCount(page)).toBe(1)
    await expect(page.locator(PREVIEW)).toContainText('Elena Marchetti')
    await expect(page.locator(PREVIEW)).not.toContainText('Doomed Person')

    // The clear has to reach IndexedDB, not just the store: reload and look.
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.locator(PREVIEW)).toBeVisible({ timeout: 60_000 })
    await expect(page.locator(PREVIEW)).toContainText('Elena Marchetti')
    await expect(page.locator(PREVIEW)).not.toContainText('Doomed Person')
    expect(await draftCount(page)).toBe(1)

    await guard.assertClean('v0.4.4 clear all data')
  })

  test('the drafts footer still fits a 390px screen', async ({ page }) => {
    test.setTimeout(120_000)
    await openGuestEditor(page)
    const dialog = await openDrafts(page)
    // Resize with the dialog already open: the row has to reflow, not overflow.
    await page.setViewportSize({ width: 390, height: 844 })

    const reset = dialog.getByTestId('reset-all-data')
    // The dialog scales in; a box measured mid-animation sits a pixel or two
    // outside the viewport, which is not an overflow.
    await dialog.evaluate((node) =>
      Promise.all(node.getAnimations({ subtree: true }).map((animation) => animation.finished)),
    )
    await expect(reset).toBeVisible()
    const box = await reset.boundingBox()
    expect(box).not.toBeNull()
    expect(box!.x).toBeGreaterThanOrEqual(0)
    expect(box!.x + box!.width).toBeLessThanOrEqual(390)

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
  })
})
