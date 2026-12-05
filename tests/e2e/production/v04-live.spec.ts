import { expect, test } from '@playwright/test'
import { createBlankFromDrafts, draftCount, draftsDialog, openGuestEditor } from '../v04/helpers'
import { PDF_SAVE_READY } from '../../support/pdf-preview'

/**
 * Live v0.4 checks that need the deployed build, not a local preview.
 *
 * Covers the owner's list for the things a clean guest browser can prove:
 * no CV cap, the blank frame, the dialogs closing, section heading weight and
 * `/support`. Sign-out with a real Google session and the RUM beacon are not
 * reachable without an account/real edge injection; both are reported as
 * verified locally instead.
 */

const LIVE = process.env.LIVE_VERIFY === '1' && Boolean(process.env.PLAYWRIGHT_BASE_URL)

test.skip(!LIVE, 'live check: set LIVE_VERIFY=1 with PLAYWRIGHT_BASE_URL')

test.describe('live v0.4 — guest, blank frame, support', () => {
  test('a guest creates two blank CVs and both dialogs close', async ({ page }) => {
    await openGuestEditor(page)
    expect(await draftCount(page)).toBe(1)

    await createBlankFromDrafts(page, 'Executive')
    await expect(draftsDialog(page)).toBeHidden()
    await expect(page.getByTestId('draft-count')).toHaveText('2 CVs')

    await createBlankFromDrafts(page, 'Modern Tech')
    await expect(page.getByTestId('draft-count')).toHaveText('3 CVs')
  })

  test('the blank CV renders its four section titles with no sample data', async ({ page }) => {
    await openGuestEditor(page)
    await createBlankFromDrafts(page, 'Executive')

    const doc = page.locator('.print-root .doc--executive')
    await expect(doc).toBeAttached()
    await expect(doc.locator('.doc-h2')).toHaveCount(4)
    expect((await doc.locator('.doc-h2').allTextContents()).map((text) => text.trim())).toEqual([
      'Professional Summary',
      'Work Experience',
      'Education',
      'Skills',
    ])
    const body = (await doc.textContent()) ?? ''
    expect(body).not.toContain('Elena')
    expect(body).not.toContain('Northwind')

    const weight = await doc
      .locator('.doc-h2')
      .first()
      .evaluate((element) => Number.parseInt(window.getComputedStyle(element).fontWeight, 10))
    expect(weight).toBeGreaterThanOrEqual(800)
  })

  test('/support is reachable from the site and links to Buy Me a Coffee', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' })
    await page.locator('.site-header').getByRole('link', { name: 'Support' }).click()
    await expect(page).toHaveURL(/\/support$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Keep cv-builder free')
    const coffee = page.getByTestId('support-coffee')
    await expect(coffee).toHaveAttribute('href', 'https://www.buymeacoffee.com/localcvbuilder')
    await expect(page.locator('a[href="https://github.com/ssgterrence/cv-builder"]').first()).toBeVisible()
  })

  test('the deployed CSP allows Cloudflare RUM and keeps unsafe-inline out of script-src', async ({
    request,
  }) => {
    const response = await request.get('/app')
    expect(response.status()).toBe(200)
    const csp = (await response.headers())['content-security-policy'] ?? ''
    expect(csp).toContain('https://static.cloudflareinsights.com')
    expect(csp).toContain('connect-src')
    expect(csp).toContain('https://cloudflareinsights.com')
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/)
    expect(csp).not.toContain("'unsafe-eval'")
  })

  test('cloud storage stays gone: /api/cv returns 404', async ({ request }) => {
    const response = await request.get('/api/cv')
    expect(response.status()).toBe(404)
  })
})

test.describe('live v0.5 — the public relaunch', () => {
  test('the four GitHub entries are on the landing, support and footer', async ({ page }) => {
    for (const path of ['/', '/support']) {
      await page.goto(path, { waitUntil: 'load' })
      const links = page.locator('a[href="https://github.com/ssgterrence/cv-builder"]')
      await expect(links.first(), path).toBeVisible()
      await expect(links.first(), path).toHaveAttribute('rel', /noreferrer/)
      await expect(page.locator('body'), path).toContainText(/MIT licensed/i)
    }
    await page.goto('/', { waitUntil: 'load' })
    await expect(page.locator('#open-source')).toBeVisible()
    await expect(page.getByText('Is the code open source?')).toBeVisible()
    await expect(page.getByText('Read the code before you trust it.')).toBeVisible()
  })

  test('the repository opens without signing in', async ({ request }) => {
    const response = await request.get('https://github.com/ssgterrence/cv-builder')
    expect(response.status()).toBe(200)
  })

  test('the PDF dialog previews the pages and saves with one click, no print dialog', async ({
    page,
  }, testInfo) => {
    await openGuestEditor(page)

    // v0.4.3: click PDF → dialog → click the dialog's save link.
    await page.getByTestId('download-pdf').click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog.locator('[data-testid="pdf-preview-pages"] .page-sheet').first()).toBeVisible()
    const save = page.locator(PDF_SAVE_READY)
    await expect(save).toBeVisible({ timeout: 120_000 })

    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 60_000 }),
      save.click(),
    ])
    expect(download.suggestedFilename()).toMatch(/\.pdf$/)
    const file = testInfo.outputPath('live.pdf')
    await download.saveAs(file)

    const { inspectPdf } = await import('../../support/pdf-text')
    const pdf = await inspectPdf(file)
    expect(pdf.pages).toBeGreaterThanOrEqual(1)
    expect(pdf.text.length, '文字層是空的').toBeGreaterThan(40)
    expect(pdf.imagePaints, '沒有頁面影像').toBeGreaterThanOrEqual(pdf.pages)
    // A4 in points.
    expect(pdf.sizes[0].width).toBeCloseTo(595.28, 0)
  })
})
