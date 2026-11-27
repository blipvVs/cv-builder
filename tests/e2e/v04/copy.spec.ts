import { expect, test } from '@playwright/test'
import { attachConsoleGuard } from '../../support/console-guard'

/**
 * v0.4 #1 — the public copy: free, no paid plan, no open-source claim.
 *
 * These assertions are the product promise, not decoration. They fail if a
 * comparison table, a price link, a beta label or a paywall word comes back,
 * and they pin the honest phrasing ("as many CVs as this browser can store")
 * instead of an absolute "unlimited".
 *
 * v0.4.1: the owner asked for the repository and every open-source statement to
 * leave the site. The repository went back to private, so a GitHub link would
 * be a 404 and an MIT claim would be untrue — both are asserted gone.
 */

test.describe('v0.4 copy — landing', () => {
  test('no comparison, price link or beta wording', async ({ page }) => {
    const guard = await attachConsoleGuard(page)
    await page.goto('/', { waitUntil: 'load' })

    await expect(page.locator('a[href*="pricing"], a[href*="novoresume"], a[href*="canva"]')).toHaveCount(0)
    await expect(page.locator('body')).not.toContainText(/pricing/i)
    await expect(page.locator('body')).not.toContainText(/public beta/i)
    await expect(page.locator('body')).not.toContainText(/paywall/i)

    await expect(page.locator('.site-pill')).toHaveText('Free · No account needed')
    await expect(page.locator('.landing-lead')).toContainText(
      'Keep as many CVs as this browser can hold',
    )
    await expect(page.locator('.landing-lead')).toContainText('no paid plan')
    await guard.assertClean('v0.4 landing copy')
  })

  test('FAQ has no open-source entry, no landing band and no repository link', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' })
    await page.locator('#faq').scrollIntoViewIfNeeded()

    await expect(page.getByText('Does it cost anything?')).toBeVisible()
    await page.getByText('Does it cost anything?').click()
    await expect(page.getByText(/there is no paid tier and no subscription/i)).toBeVisible()
    await expect(page.getByText('How is the project funded?')).toBeVisible()

    // v0.4.1 removed the question and its answer outright.
    await expect(page.getByText('Is the code open source?')).toHaveCount(0)
    await expect(page.locator('body')).not.toContainText(/MIT licen[cs]e/i)
    await expect(page.locator('#open-source')).toHaveCount(0)

    // No GitHub link anywhere: header, footer, band or body copy.
    await expect(page.locator('a[href*="github.com/ssgterrence"]')).toHaveCount(0)
    await expect(page.locator('.site-header').locator('a[href*="github.com"]')).toHaveCount(0)
    await expect(page.locator('.site-footer').locator('a[href*="github.com"]')).toHaveCount(0)

    // The rest of the page order is untouched: ATS, then privacy.
    const order = await page.evaluate(() =>
      [...document.querySelectorAll('section[id]')].map((node) => node.id),
    )
    expect(order.indexOf('privacy')).toBe(order.indexOf('ats') + 1)
  })

  test('the header does not overflow at common widths', async ({ page }) => {
    for (const width of [1440, 1280, 1024, 900, 820]) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto('/', { waitUntil: 'load' })
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      )
      expect(overflow, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(1)
    }
  })

  test('footer states free / no paid plan and the tip note, with no licence claim', async ({
    page,
  }) => {
    await page.goto('/', { waitUntil: 'load' })
    const footer = page.locator('.site-footer')
    await expect(footer).toContainText('Free · No paid plan')
    await expect(footer).toContainText('Tips are optional and unlock nothing.')
    await expect(footer).not.toContainText(/open source|MIT licen[cs]ed/i)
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
    await expect(main).toContainText('Effective 27 November 2026')
  })

  test('terms keep voluntary contributions and no longer claim an open licence', async ({
    page,
  }) => {
    await page.goto('/terms', { waitUntil: 'load' })
    const main = page.locator('main')
    await expect(main).not.toContainText(/MIT licen[cs]e/i)
    await expect(main).toContainText('owned by their respective authors')
    await expect(main).toContainText('Price and contributions')
    await expect(main).toContainText('voluntary contributions')
    await expect(main).not.toContainText(/up to five/i)
    await expect(main).not.toContainText(/public beta/i)
  })
})
