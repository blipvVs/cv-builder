import { expect, test } from '@playwright/test'
import { attachConsoleGuard } from '../../support/console-guard'

/**
 * v0.4 H — the in-site support page.
 *
 * The page must be reachable from the nav and the footer, must state that the
 * product is free, and must send nothing anywhere: the only outbound link is
 * Buy Me a Coffee. v0.4.1 removed the repository from the site entirely, so the
 * page must not point at GitHub or describe the code as open source.
 */
test.describe('v0.4 H — /support', () => {
  test('opens from the header and links to Buy Me a Coffee only', async ({
    page,
  }) => {
    const guard = await attachConsoleGuard(page)
    await page.goto('/', { waitUntil: 'load' })

    await page.locator('.site-header').getByRole('link', { name: 'Support' }).click()
    await expect(page).toHaveURL(/\/support$/)

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Keep cv-builder free')
    await expect(page.locator('main')).toContainText('has no paid tier and does not sell data')
    await expect(page.locator('main')).toContainText(
      'No CV content, account detail or email address is passed',
    )

    const coffee = page.getByTestId('support-coffee')
    await expect(coffee).toHaveAttribute('href', 'https://www.buymeacoffee.com/localcvbuilder')
    await expect(coffee).toHaveAttribute('target', '_blank')
    await expect(coffee).toHaveAttribute('rel', /noreferrer/)

    // v0.4.1: no repository entry, no open-source claim anywhere on the page.
    await expect(page.locator('main').locator('a[href*="github.com"]')).toHaveCount(0)
    await expect(page.locator('main')).not.toContainText(/open source|MIT licen[cs]e|star the repository/i)
    await expect(page.locator('.site-footer')).not.toContainText(/open source|MIT licen[cs]ed/i)
    await expect(page.locator('a[href*="github.com/ssgterrence"]')).toHaveCount(0)

    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://localcvbuilder.com/support',
    )
    await guard.assertClean('v0.4 /support')
  })
})
