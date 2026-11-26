import { expect, test, type Page } from '@playwright/test'
import { attachConsoleGuard } from '../support/console-guard'
import { stubSignedInSession } from '../support/session'

/**
 * A browser where IndexedDB refuses to open (locked-down private window, quota
 * pressure, a profile policy).
 *
 * Since T1 the answer is a blocking screen, not a usable-but-unsaved editor.
 * The workspace is per account, so an unreadable database may still hold
 * drafts; hydrating the sample document and autosaving would overwrite them.
 * The screen has to say that the drafts are still there and offer a reload.
 *
 * The block is applied at document start by rewriting `IDBFactory.prototype.open`
 * so it throws, which lands in the same `catch` in `src/lib/storage.ts` as a
 * real browser refusal. The bundle is untouched.
 */

async function blockIndexedDb(page: Page) {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = function blocked() {
      throw new DOMException('IndexedDB is blocked', 'InvalidStateError')
    }
  })
}

const SCREEN = '[data-testid="storage-unavailable"]'

test('blocked storage: the editor never mounts and the screen explains why', async ({ page }) => {
  test.setTimeout(120_000)
  const guard = await attachConsoleGuard(page)
  await blockIndexedDb(page)
  await stubSignedInSession(page)

  await page.goto('/app', { waitUntil: 'domcontentloaded' })

  const screen = page.locator(SCREEN)
  await expect(screen).toBeVisible({ timeout: 30_000 })
  await expect(screen).toContainText(/could not be opened/i)
  // The promise that matters: nothing was replaced by the sample document.
  await expect(screen).toContainText(/still in this browser/i)

  // The editor's own store must not have started: no name field, no preview.
  await expect(page.locator('#personal-name')).toHaveCount(0)
  await expect(page.locator('[aria-label="Resume preview"]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Reload and try again/i })).toBeVisible()

  await guard.assertClean('blocked storage')
})

test('blocked storage: the screen fits a 360px window', async ({ page }) => {
  test.setTimeout(120_000)
  const guard = await attachConsoleGuard(page)
  await page.setViewportSize({ width: 360, height: 720 })
  await blockIndexedDb(page)
  await stubSignedInSession(page)

  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  await expect(page.locator(SCREEN)).toBeVisible({ timeout: 30_000 })

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  )
  expect(overflow, 'the blocked-storage screen scrolls sideways').toBeLessThanOrEqual(1)

  await guard.assertClean('blocked storage at 360px')
})
