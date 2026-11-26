import { expect, test } from '@playwright/test'
import {
  draftCount,
  openDrafts,
  openEditor,
  previewPageCount,
  PREVIEW,
  printPdf,
  recordApiCv,
  templatePicker,
  versionLabel,
} from '../v03/helpers'

/**
 * Live verification against the deployed site.
 *
 * Runs only when pointed at a remote build:
 *
 *   LIVE_VERIFY=1 PLAYWRIGHT_BASE_URL=https://localcvbuilder.com \
 *     npx playwright test tests/e2e/production --project=chromium
 *
 * The three numbers are the evidence: the preview/PDF page count, the guest
 * draft count reachable from the UI, and the number of `/api/cv*` requests.
 * A/B account isolation needs two real Google accounts and is NOT verifiable
 * here; it stays in `tests/e2e/v03/r05-account-isolation.spec.ts` with stubbed
 * sessions and is reported unverified for production.
 */

const LIVE = process.env.LIVE_VERIFY === '1' && Boolean(process.env.PLAYWRIGHT_BASE_URL)

test.skip(!LIVE, 'live check: set LIVE_VERIFY=1 with PLAYWRIGHT_BASE_URL')

test.describe('live site — v0.3', () => {
  test('guest editor opens, shows v0.3.0, and holds one CV', async ({ page }) => {
    test.setTimeout(180_000)
    const hits = recordApiCv(page)
    await page.goto('/app', { waitUntil: 'domcontentloaded' })
    await expect(page.locator(PREVIEW)).toBeVisible({ timeout: 90_000 })
    await expect(page.getByTestId('app-version')).toBeVisible()
    await expect(versionLabel(page)).toHaveText(/^v0\.3\.0$/)
    await expect(page.getByTestId('draft-count')).toContainText('1 / 1')

    const { count, limit } = await draftCount(page)
    expect(limit, 'the guest budget on the live site').toBe(1)
    expect(count).toBeLessThanOrEqual(1)
    expect(hits, `cloud endpoints were called: ${hits.join(', ')}`).toEqual([])
  })

  test('the second guest CV is refused with a sign-in hint', async ({ page }) => {
    test.setTimeout(180_000)
    await openEditor(page)
    const before = await draftCount(page)
    const dialog = await openDrafts(page)
    await dialog.getByRole('button', { name: /New blank/ }).click()

    await expect(
      page.getByText(/Sign in to keep a second CV/i).first(),
      'the cap was hit with no explanation',
    ).toBeVisible()
    await expect(templatePicker(page)).toHaveCount(0)
    const after = await draftCount(page)
    expect(after.count, 'a second guest CV slipped through').toBe(before.count)
    expect(after.limit).toBe(1)
  })

  test('the preview page count equals the printed page count', async ({ page }, testInfo) => {
    test.setTimeout(240_000)
    await openEditor(page)
    const preview = await previewPageCount(page)
    const pdf = await printPdf(page, testInfo, 'live-sample.pdf')
    console.log(`[live] preview=${preview} pdf=${pdf.pages}`)
    expect(pdf.pages, `preview said ${preview}, print produced ${pdf.pages}`).toBe(preview)
    expect(pdf.text.length, 'the PDF has no text layer').toBeGreaterThan(100)
  })

  test('the account page makes no /api/cv request', async ({ page }) => {
    test.setTimeout(120_000)
    const hits = recordApiCv(page)
    await page.goto('/login?manage=1', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 60_000 })
    await page.waitForTimeout(2000)
    expect(hits, `cloud endpoints were called: ${hits.join(', ')}`).toEqual([])
  })
})
