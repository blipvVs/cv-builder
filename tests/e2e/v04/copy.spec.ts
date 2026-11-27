import { expect, test } from '@playwright/test'
import { attachConsoleGuard } from '../../support/console-guard'

/**
 * v0.4 #1 — the public copy: free, open source, no paid plan.
 *
 * These assertions are the product promise, not decoration. They fail if a
 * comparison table, a price link, a beta label or a paywall word comes back,
 * and they pin the honest phrasing ("as many CVs as this browser can store")
 * instead of an absolute "unlimited".
 */

test.describe('v0.4 copy — landing', () => {
  test('no comparison, price link or beta wording', async ({ page }) => {
    const guard = await attachConsoleGuard(page)
    await page.goto('/', { waitUntil: 'load' })

    await expect(page.locator('a[href*="pricing"], a[href*="novoresume"], a[href*="canva"]')).toHaveCount(0)
    await expect(page.locator('body')).not.toContainText(/pricing/i)
    await expect(page.locator('body')).not.toContainText(/public beta/i)
    await expect(page.locator('body')).not.toContainText(/paywall/i)

    await expect(page.locator('.site-pill')).toHaveText('Free · Open source · No account needed')
    await expect(page.locator('.landing-lead')).toContainText(
      'Keep as many CVs as this browser can hold',
    )
    await expect(page.locator('.landing-lead')).toContainText('no paid plan')
    await guard.assertClean('v0.4 landing copy')
  })

  test('FAQ lists the repository, the landing band sits between ATS and privacy, and the link is live', async ({
    page,
    request,
  }) => {
    // The repo is public: the link must be real, not just an href.
    const repo = await request.get('https://github.com/ssgterrence/cv-builder')
    expect(repo.status()).toBe(200)

    await page.goto('/', { waitUntil: 'load' })
    await page.locator('#faq').scrollIntoViewIfNeeded()

    await expect(page.getByText('Does it cost anything?')).toBeVisible()
    await page.getByText('Does it cost anything?').click()
    await expect(page.getByText(/there is no paid tier and no subscription/i)).toBeVisible()
    await expect(page.getByText('How is the project funded?')).toBeVisible()

    // The open-source question and its answer now exist.
    await expect(page.getByText('Is the code open source?')).toBeVisible()
    await page.getByText('Is the code open source?').click()
    await expect(page.getByText(/under the MIT licence/i).first()).toBeVisible()

    // One band, in the documented position: after #ats and before #privacy.
    const band = page.locator('#open-source')
    await expect(band).toHaveCount(1)
    const order = await page.evaluate(() => {
      const ids = [...document.querySelectorAll('section[id]')].map((node) => node.id)
      return ids
    })
    const atsIndex = order.indexOf('ats')
    const openIndex = order.indexOf('open-source')
    const privacyIndex = order.indexOf('privacy')
    expect(atsIndex).toBeGreaterThanOrEqual(0)
    expect(openIndex).toBe(atsIndex + 1)
    expect(privacyIndex).toBe(openIndex + 1)

    // Header, footer and the band all point at the repository, once each.
    await expect(page.locator('.site-nav').getByRole('link', { name: /source code on GitHub/i })).toHaveAttribute(
      'href',
      'https://github.com/ssgterrence/cv-builder',
    )
    await expect(
      page.locator('.site-footer').getByRole('link', { name: /GitHub/i }).first(),
    ).toHaveAttribute('href', 'https://github.com/ssgterrence/cv-builder')
    await expect(
      band.getByRole('link', { name: /source code on GitHub/i }),
    ).toHaveAttribute('href', 'https://github.com/ssgterrence/cv-builder')
  })

  test('the header does not overflow once the GitHub link is present', async ({ page }) => {
    for (const width of [1440, 1280, 1024, 900, 820]) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto('/', { waitUntil: 'load' })
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      )
      expect(overflow, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(1)
    }
  })

  test('footer states free / no paid plan, the MIT licence and the tip note', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' })
    const footer = page.locator('.site-footer')
    await expect(footer).toContainText('Free · No paid plan')
    await expect(footer).toContainText('Open source · MIT licensed')
    await expect(footer).toContainText('Tips are optional and unlock nothing.')
    await expect(footer.getByRole('link', { name: 'Support' })).toHaveAttribute('href', '/support')
  })
})

test.describe('v0.4 copy — support page', () => {  test('is readable in all five languages', async ({ page }) => {
    const headings: Array<[string, string]> = [
      ['en', 'Keep cv-builder free'],
      ['ja', 'cv-builder を無料のままに'],
      ['ko', 'cv-builder를 무료로 유지하기'],
      ['zh-TW', '讓 cv-builder 繼續免費'],
      ['zh-CN', '让 cv-builder 继续免费'],
    ]
    for (const [locale, heading] of headings) {
      await page.addInitScript((value) => {
        window.localStorage.setItem('cvbuilder.locale.v1', value)
      }, locale)
      await page.goto('/support', { waitUntil: 'load' })
      await expect(page.getByRole('heading', { level: 1 }), locale).toHaveText(heading)
      await expect(page.getByTestId('support-coffee'), locale).toHaveAttribute(
        'href',
        'https://www.buymeacoffee.com/localcvbuilder',
      )
    }
  })

  test('asks for an optional tip without a paid offering or a wall', async ({ page }) => {
    const guard = await attachConsoleGuard(page)
    await page.goto('/support', { waitUntil: 'load' })

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Keep cv-builder free')
    const main = page.locator('main')
    await expect(main).toContainText('no paid tier')
    await expect(main).toContainText('It is optional')
    await expect(main).toContainText('No paid tier')
    await expect(main).toContainText('Thank you.')
    await expect(main).not.toContainText(/paywall/i)
    await expect(main).not.toContainText(/Donations/i)
    await expect(main).not.toContainText(/Free stays free/i)

    const coffee = page.getByTestId('support-coffee')
    await expect(coffee).toHaveAttribute('href', 'https://www.buymeacoffee.com/localcvbuilder')
    await guard.assertClean('v0.4 support copy')
  })
})

test.describe('v0.4 copy — legal pages', () => {
  test('privacy says no account, no CV cap and no paid plan', async ({ page }) => {
    await page.goto('/privacy', { waitUntil: 'load' })
    const main = page.locator('main')
    await expect(main).toContainText(
      'keeps as many CVs as this browser can store',
    )
    await expect(main).not.toContainText(/room for five/i)
    await expect(main).not.toContainText(/one CV\. A free sign-in/i)
    await expect(main).toHaveText(/has no paid plan/i)
    await expect(main).toContainText('Buy Me a Coffee')
    await expect(main).toContainText('Effective 26 November 2026')
  })

  test('terms describe the MIT licence and voluntary contributions', async ({ page }) => {
    await page.goto('/terms', { waitUntil: 'load' })
    const main = page.locator('main')
    await expect(main).toContainText('published under the MIT licence')
    await expect(main).toContainText('Price and contributions')
    await expect(main).toContainText('voluntary contributions')
    await expect(main).not.toContainText(/up to five/i)
    await expect(main).not.toContainText(/public beta/i)
  })
})
