import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { attachConsoleGuard } from '../support/console-guard'
import { stubSignedInSession } from '../support/session'

/**
 * M1 ⑤ — `saveSnapshot()` is async, so every caller has to treat it as one.
 *
 * The interesting failure is not a rejected promise in a button handler; it is
 * a browser where IndexedDB refuses to open (locked-down private window, quota
 * pressure, a profile policy). In that state the editor must:
 *   - tell the person the draft is not being saved (`saveState === "error"`,
 *     shown by the top-bar save badge and by the explicit save toast),
 *   - stay fully usable: editing still updates the preview, and a JSON export
 *     still produces the edited document,
 *   - never leak an unhandled rejection or an uncaught error to the window.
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

const SAVE_BADGE = '.save-state.hide-md'

test('storage failure: the save badge turns to error and stays on error', async ({ page }) => {
  test.setTimeout(120_000)
  const guard = await attachConsoleGuard(page)
  await blockIndexedDb(page)
  await stubSignedInSession(page)

  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[aria-label="Resume preview"]')).toBeVisible()

  const badge = page.locator(SAVE_BADGE)
  await expect(badge).toHaveAttribute('data-state', 'error', { timeout: 20_000 })
  await expect(badge).toContainText(/Could not save/i)

  // Editing schedules the autosave again; it must fail visibly, not silently.
  await page.locator('#personal-name').fill('No Storage Candidate')
  await page.waitForTimeout(1200)
  await expect(badge).toHaveAttribute('data-state', 'error')

  // The unload path (`pagehide`) is fire-and-forget: dispatch it directly so a
  // missing failure branch would show up as an unhandled rejection below.
  await page.evaluate(() => {
    window.dispatchEvent(new Event('pagehide'))
  })
  await page.waitForTimeout(600)

  await guard.assertClean('save failure badge')
})

test('storage failure: the editor stays usable and an explicit save explains why', async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000)
  const guard = await attachConsoleGuard(page)
  await blockIndexedDb(page)
  await stubSignedInSession(page)

  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[aria-label="Resume preview"]')).toBeVisible()

  const dismiss = page.getByRole('button', { name: 'Dismiss local storage notice' })
  if (await dismiss.isVisible().catch(() => false)) await dismiss.click()

  // 1. Editing still works end to end.
  const nameInput = page.locator('#personal-name')
  await nameInput.fill('Offline Storage Candidate')
  await expect(nameInput).toHaveValue('Offline Storage Candidate')
  await expect(
    page.locator('[aria-label="Resume preview"]').getByText('Offline Storage Candidate').first(),
  ).toBeVisible()

  // 2. Explicit save (`⌘S` / the toolbar button) reports the failure.
  await page.getByRole('button', { name: 'Save draft now', exact: true }).first().click()
  await expect(
    page.getByText(/Draft could not be saved — browser storage may be full\./),
  ).toBeVisible()

  // 3. Export still produces the edited document — the escape hatch must work
  //    precisely when local storage does not.
  const downloadPromise = page.waitForEvent('download')
  await page.locator('.version-btn').click()
  await page.getByRole('button', { name: 'Export JSON', exact: true }).click()
  const download = await downloadPromise
  expect(await download.failure()).toBeNull()

  const target = testInfo.outputPath('no-storage-export.json')
  await download.saveAs(target)
  const exported = JSON.parse(await readFile(target, 'utf8')) as {
    personal?: { fullName?: string }
    sections?: unknown[]
  }
  expect(exported.personal?.fullName).toBe('Offline Storage Candidate')
  expect(Array.isArray(exported.sections)).toBe(true)

  await guard.assertClean('save failure export')
})

/**
 * The save badge is `.save-state.hide-md`, so below 1024px a phone used to show
 * nothing at all while IndexedDB refused every write — a silent data loss. This
 * test is the phone-sized version of the first one: the failure must be visible
 * (a real box, not just a node in the DOM) and must not push the layout wider
 * than the screen.
 */
test('storage failure: the error is visible at 360px and does not overflow', async ({ page }) => {
  test.setTimeout(120_000)
  const guard = await attachConsoleGuard(page)
  await page.setViewportSize({ width: 360, height: 640 })
  await blockIndexedDb(page)
  await stubSignedInSession(page)

  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  // At 360px the mobile view starts on the editor form, not the preview.
  await expect(page.locator('#personal-name')).toBeVisible({ timeout: 30_000 })

  // The desktop badge is display:none at this width; the mobile one is the only surface.
  const mobileBadge = page.locator('.save-state--mobile')
  await expect(mobileBadge).toBeVisible({ timeout: 20_000 })
  await expect(mobileBadge).toHaveAttribute('data-state', 'error')
  await expect(mobileBadge).toContainText('Not saved')
  await expect(page.locator('.save-state.hide-md')).toBeHidden()

  // Tapping it retries and explains the failure in a toast.
  await mobileBadge.click()
  await expect(
    page.getByText(/Draft could not be saved — browser storage may be full\./),
  ).toBeVisible()

  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }))
  expect(
    overflow.scrollWidth,
    `手機版橫向溢出：${overflow.scrollWidth} > ${overflow.innerWidth}`,
  ).toBeLessThanOrEqual(overflow.innerWidth + 1)

  await guard.assertClean('mobile save failure')
})

/**
 * The two tests above only mean something if the guard would actually catch a
 * promise nobody handled. This one leaks one on purpose and checks the
 * collector noticed — the same idea as the intentional inline script in the
 * CSP suite.
 */
test('self-check: the console guard reports a leaked rejection', async ({ page }) => {
  await attachConsoleGuard(page)
  await page.goto('/', { waitUntil: 'domcontentloaded' })

  await page.evaluate(() => {
    // A string reason, not an Error: WebKit's `stack` for an Error created
    // inside `evaluate` carries no message, so it could not be identified.
    void Promise.reject('guard-self-check-marker')
  })
  await page.waitForTimeout(300)

  const collected = await page.evaluate(
    () => (window as unknown as { __qaRejections?: string[] }).__qaRejections ?? [],
  )
  expect(collected.join('\n')).toContain('guard-self-check-marker')
})
