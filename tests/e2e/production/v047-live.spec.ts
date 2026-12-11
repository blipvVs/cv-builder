import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { seedReadRelease } from '../../support/session'

/**
 * v0.4.7 live checks — the two things the owner saw after v0.4.6 shipped:
 *
 *   1. the version chip still said v0.4.1 (`package.json` had not been bumped);
 *   2. "Clear all data" still promised an empty CV, while it actually restores
 *      the sample drawn as placeholders.
 *
 * The expected version is read from `package.json` so a future bump does not
 * need this file edited; the copy is asserted from the rendered dialog.
 */

const PKG = JSON.parse(
  readFileSync(new URL('../../../package.json', import.meta.url), 'utf8'),
) as { version: string }

const EXPECTED = `v${PKG.version}`

const LIVE = process.env.LIVE_VERIFY === '1' && Boolean(process.env.PLAYWRIGHT_BASE_URL)

test.skip(!LIVE, 'live check: set LIVE_VERIFY=1 with PLAYWRIGHT_BASE_URL')

// A fresh guest context opens the one-per-release bulletin 600ms in and it
// covers these controls; seed the version as read (src/lib/whatsNew.ts).
test.beforeEach(async ({ page }) => {
  await seedReadRelease(page)
})

test.describe('live v0.4.7 — one version, and a reset that says what it does', () => {
  test('the editor chip shows the version from package.json', async ({ page }) => {
    await page.goto('/app', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.stage')).toBeVisible({ timeout: 60_000 })
    await expect(page.getByTestId('app-version').first()).toHaveText(EXPECTED)
  })

  test('the marketing footer shows the same version', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    const footer = page.locator('.site-footer')
    await expect(footer).toBeVisible({ timeout: 60_000 })
    await expect(footer.getByTestId('app-version')).toHaveText(EXPECTED)
  })

  test('the reset dialog says the sample comes back as placeholder text', async ({ page }) => {
    await page.goto('/app', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.stage')).toBeVisible({ timeout: 60_000 })

    await page.locator('.version-btn').click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible({ timeout: 30_000 })
    await dialog.getByTestId('reset-all-data').click()

    const confirm = page.getByRole('dialog', { name: 'Clear all data?' })
    await expect(confirm).toBeVisible({ timeout: 30_000 })
    const body = await confirm.textContent()
    expect(body, body ?? '').toContain('the default sample comes back')
    expect(body, body ?? '').toContain('placeholder text')
    expect(body, 'the old empty-CV promise must be gone').not.toMatch(/empty CV/i)
  })
})
