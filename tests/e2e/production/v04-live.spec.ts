import { expect, test } from '@playwright/test'
import { createBlankFromDrafts, draftCount, draftsDialog, openGuestEditor } from '../v04/helpers'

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
    // v0.4.1: the repository is private and the site no longer advertises it.
    await expect(page.locator('a[href*="github.com/ssgterrence"]')).toHaveCount(0)
    await expect(page.locator('body')).not.toContainText(/open source|MIT licensed/i)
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
