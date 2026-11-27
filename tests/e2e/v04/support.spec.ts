import { expect, test } from '@playwright/test'
import { attachConsoleGuard } from '../../support/console-guard'

/**
 * v0.4 H — the in-site support page.
 *
 * The page must be reachable from the nav and the footer, must state that the
 * product is free and public, and must send nothing anywhere: the only
 * outbound link is Buy Me a Coffee, and the GitHub link stays absent while the
 * repository is private.
 */
test.describe('v0.4 H — /support', () => {
  test('opens from the header, states the licence and links to Buy Me a Coffee', async ({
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

    // The repository is public: the support page offers it as another way to
    // help, and the link resolves.
    const repo = page.locator('main').getByRole('link', { name: /source code on GitHub/i })
    await expect(repo).toHaveAttribute('href', 'https://github.com/ssgterrence/cv-builder')
    const response = await page.request.get('https://github.com/ssgterrence/cv-builder')
    expect(response.status()).toBe(200)
    // The MIT licence is still stated, as text.
    await expect(page.locator('.site-footer')).toContainText('MIT licensed')

    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://localcvbuilder.com/support',
    )
    await guard.assertClean('v0.4 /support')
  })
})
