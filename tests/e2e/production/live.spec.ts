import { expect, test } from '@playwright/test'
import {
  draftCount,
  openDrafts,
  openEditor,
  PAGE_CAP,
  previewPageCount,
  previewPageLimit,
  PREVIEW,
  printPdf,
  recordApiCv,
  resumeFixture,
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
 *
 * The context is a clean guest browser profile — never the owner's profile.
 */

const LIVE = process.env.LIVE_VERIFY === '1' && Boolean(process.env.PLAYWRIGHT_BASE_URL)

test.skip(!LIVE, 'live check: set LIVE_VERIFY=1 with PLAYWRIGHT_BASE_URL')

/**
 * A fixture of `N` experience entries, imported over the open draft.
 *
 * The file is given the draft's own name, so the import dialog offers
 * "Replace “<draft>”" — the page-count assertions then measure one CV instead
 * of growing the workspace on every call.
 */
async function importExperience(page: import('@playwright/test').Page, experience: number) {
  const hits = recordApiCv(page)
  const draftName = ((await page.locator('.version-btn').innerText()) ?? '').trim()
  await page.getByRole('button', { name: 'Upload PDF' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await page.locator('#cv-file').setInputFiles({
    name: `${draftName}.json`,
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify(
        resumeFixture({
          fullName: `Live ${experience}-entry candidate`,
          experience,
          headline: 'Release engineer',
        }),
      ),
    ),
  })
  await expect(dialog.getByText(/already exists/)).toBeVisible({ timeout: 30_000 })
  await dialog.getByRole('button', { name: /^Replace “/ }).click()
  await expect(dialog).toBeHidden({ timeout: 30_000 })
  await expect(page.locator(PREVIEW)).toBeVisible()
  return hits
}

async function pageNumbers(page: import('@playwright/test').Page, testInfo: import('@playwright/test').TestInfo, name: string) {
  const preview = await previewPageCount(page)
  const limit = await previewPageLimit(page)
  const sheets = await page.locator('.stage .page-sheet').count()
  const pdf = await printPdf(page, testInfo, name)
  console.log(`[live] ${name} preview=${preview} sheets=${sheets} limit=${limit} pdf=${pdf.pages}`)
  return { preview, limit, sheets, pdf }
}

test.describe('live site — v0.4', () => {
  test('guest editor opens, shows v0.4.1, and keeps CVs without a cap', async ({ page }) => {
    test.setTimeout(180_000)
    const hits = recordApiCv(page)
    await page.goto('/app', { waitUntil: 'domcontentloaded' })
    await expect(page.locator(PREVIEW)).toBeVisible({ timeout: 90_000 })
    await expect(page.getByTestId('app-version')).toBeVisible()
    await expect(versionLabel(page)).toHaveText(/^v0\.4\.0$/)
    await expect(page.getByTestId('draft-count')).toContainText(/\d+ CVs?/)
    await expect(page.getByTestId('draft-count')).not.toContainText('/')

    const { count, limit } = await draftCount(page)
    expect(limit, 'the guest budget on the live site is unlimited').toBe(Number.POSITIVE_INFINITY)
    expect(count).toBeGreaterThanOrEqual(1)
    expect(hits, `cloud endpoints were called: ${hits.join(', ')}`).toEqual([])
  })

  test('the second guest CV is created, not refused', async ({ page }) => {
    test.setTimeout(180_000)
    await openEditor(page)
    const before = await draftCount(page)
    const dialog = await openDrafts(page)
    await dialog.getByRole('button', { name: /New blank/ }).click()

    const picker = templatePicker(page)
    await expect(picker, 'New blank was refused on the live site').toBeVisible()
    await picker.getByRole('radio', { name: 'Executive' }).click()
    await picker.getByTestId('draft-picker-confirm').click()
    await expect(picker).toBeHidden()

    const after = await draftCount(page)
    expect(after.count, 'the second guest CV was not added').toBe(before.count + 1)
    expect(after.limit).toBe(Number.POSITIVE_INFINITY)
  })

  test('one section previews and prints one page', async ({ page }, testInfo) => {
    test.setTimeout(240_000)
    await openEditor(page)
    const hits = await importExperience(page, 1)
    const { preview, limit, sheets, pdf } = await pageNumbers(page, testInfo, 'live-1.pdf')
    expect(preview, 'a one-entry CV should be one page').toBe(1)
    expect(sheets, 'one sheet per page').toBe(1)
    expect(limit, 'the agreed page budget').toBe(PAGE_CAP)
    expect(pdf.pages, `preview said ${preview}, print produced ${pdf.pages}`).toBe(preview)
    expect(hits, `cloud endpoints were called: ${hits.join(', ')}`).toEqual([])
  })

  test('twelve sections preview and print the same two pages', async ({ page }, testInfo) => {
    test.setTimeout(300_000)
    await openEditor(page)
    const hits = await importExperience(page, 12)
    const { preview, limit, sheets, pdf } = await pageNumbers(page, testInfo, 'live-12.pdf')
    expect(preview, 'the 12-entry CV should need two pages').toBe(2)
    expect(sheets, 'one sheet per page').toBe(preview)
    expect(limit).toBe(PAGE_CAP)
    expect(pdf.pages, `preview said ${preview}, print produced ${pdf.pages}`).toBe(preview)
    expect(pdf.text).toContain('Role 1 · Live 12-entry candidate')
    expect(pdf.text).toContain('Role 12 · Live 12-entry candidate')
    expect(hits, `cloud endpoints were called: ${hits.join(', ')}`).toEqual([])
  })

  test('thirty sections stop at three sheets and announce the overflow', async ({
    page,
  }, testInfo) => {
    test.setTimeout(360_000)
    await openEditor(page)
    const hits = await importExperience(page, 30)
    const { preview, limit, sheets, pdf } = await pageNumbers(page, testInfo, 'live-30.pdf')
    expect(sheets, 'the preview must stop rendering sheets at the budget').toBe(PAGE_CAP)
    expect(preview, 'the counter keeps counting past the budget').toBeGreaterThan(PAGE_CAP)
    expect(limit).toBe(PAGE_CAP)
    await expect(
      page.locator('.page-warning'),
      'overflow past three pages was not announced',
    ).toBeVisible()
    expect(pdf.pages, `preview said ${preview}, print produced ${pdf.pages}`).toBe(preview)
    expect(hits, `cloud endpoints were called: ${hits.join(', ')}`).toEqual([])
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
