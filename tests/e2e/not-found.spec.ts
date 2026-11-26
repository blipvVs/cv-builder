import { expect, test } from '@playwright/test'
import { attachConsoleGuard } from '../support/console-guard'
import { stubSignedInSession } from '../support/session'

/**
 * M1 ⑫ — unknown paths must not render the landing page.
 *
 * `/` used to be the fallback in `src/Root.tsx`, so every typo rendered a
 * normal-looking home page. These checks pin the visible half: a NotFound page
 * with its own title and two working ways out. The HTTP status is still 200 —
 * a real 404 needs a Pages Function catch-all, which is an M4 deployment item
 * and deliberately out of scope here.
 */

const UNKNOWN = '/this-page-does-not-exist'

test('not found: an unknown path renders the 404 page, not the landing page', async ({ page }) => {
  const guard = await attachConsoleGuard(page)

  const response = await page.goto(UNKNOWN, { waitUntil: 'domcontentloaded' })
  // The static host has no catch-all yet; only the rendered page is asserted.
  expect(response?.status()).toBe(200)

  const notFound = page.getByTestId('not-found')
  await expect(notFound).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found')
  await expect(page).toHaveTitle(/page not found/i)

  // An unknown address must not claim the landing page as its canonical.
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0)
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow')

  // The landing hero must be gone — this is the bug, not just a title change.
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(/A CV that never/)

  // Two real ways out, both in the document.
  await expect(notFound.locator('a[href="/"]').first()).toBeVisible()
  await expect(notFound.locator('a[href="/app"]').first()).toBeVisible()

  await guard.assertClean('not found page')
})

test('not found: the editor link opens the editor', async ({ page }) => {
  const guard = await attachConsoleGuard(page)
  await stubSignedInSession(page)

  await page.goto(UNKNOWN, { waitUntil: 'domcontentloaded' })
  await page.getByTestId('not-found').getByRole('link', { name: /Open the editor/i }).click()

  await expect(page).toHaveURL(/\/app$/)
  await expect(page.locator('[aria-label="Resume preview"]')).toBeVisible()
  await expect(page.locator('#personal-name')).toBeVisible()

  await guard.assertClean('not found → editor')
})

test('not found: a trailing slash is also unknown', async ({ page }) => {
  const guard = await attachConsoleGuard(page)

  await page.goto('/no-such-section/', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('not-found')).toBeVisible()

  await guard.assertClean('not found trailing slash')
})

test('routes still work: hard refresh on /app and the known pages', async ({ page }) => {
  const guard = await attachConsoleGuard(page)
  await stubSignedInSession(page)

  // The case that would break if the router were "fix"ed carelessly.
  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[aria-label="Resume preview"]')).toBeVisible()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.locator('[aria-label="Resume preview"]')).toBeVisible()
  await expect(page.getByTestId('not-found')).toHaveCount(0)

  await page.goto('/privacy/', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Privacy Policy/)
  await expect(page.getByTestId('not-found')).toHaveCount(0)

  await page.goto('/contact', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Contact$/)

  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { level: 1 })).toContainText('A CV that never')
  await expect(page.getByTestId('not-found')).toHaveCount(0)

  await guard.assertClean('routes unchanged')
})
