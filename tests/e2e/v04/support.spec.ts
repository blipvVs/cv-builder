import { expect, test } from '@playwright/test'
import { attachConsoleGuard } from '../../support/console-guard'

/**
 * v0.4 H — the in-site support page.
 *
 * The page must be reachable from the nav and the footer, must state that the
 * product is free and public, and must send nothing anywhere: the outbound
 * links are Buy Me a Coffee and the GitHub repository with its licence.
 */
test.describe('v0.4 H — /support', () => {
  test('opens from the header, makes no licence claim and links to Buy Me a Coffee', async ({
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

    // The repository is not advertised: no GitHub link and no licence claim,
    // on the page or in the footer. See src/lib/site.ts.
    await expect(page.locator('a[href*="github.com"]')).toHaveCount(0)
    await expect(page.locator('body')).not.toContainText(/source code on GitHub/i)
    await expect(page.locator('body')).not.toContainText(/open source|MIT licen[cs]ed/i)

    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://localcvbuilder.com/support',
    )
    await guard.assertClean('v0.4 /support')
  })
})
