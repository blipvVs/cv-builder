import { expect, test } from '@playwright/test'
import { fakeSession, seedReadRelease, stubSignedInSession, stubSignedOutSession } from '../../support/session'
import { createBlankFromDrafts, draftCount, openGuestEditor } from './helpers'

/**
 * v0.4 E/F — sign-out leaves for the landing page, and the signed-out drafts
 * offer is optional: closing it opens the account without moving anything.
 */

const ACCOUNT = fakeSession({ userId: 'v04-claim-user', email: 'v04@localcvbuilder.test' })

test.describe('v0.4 E — sign out', () => {
  test('signing out returns to the landing page, not the editor', async ({ page }) => {
    await stubSignedInSession(page)
    await page.route('**/api/auth/sign-out', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }),
    )

    await page.goto('/login?manage=1', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Your account/)

    // The next document load must see a real sign-out.
    await stubSignedOutSession(page)

    await page.getByRole('button', { name: 'Sign out' }).click()
    await page.waitForURL((url) => url.pathname === '/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.locator('.stage')).toHaveCount(0)
  })
})

test.describe('v0.4 F — the signed-out drafts offer', () => {
  test('"Not now" opens the account and leaves the guest drafts alone', async ({ page }) => {
    await openGuestEditor(page)
    await createBlankFromDrafts(page, 'Executive')
    expect(await draftCount(page)).toBe(2)

    // Sign in in the same tab: the account is another workspace, the guest
    // drafts are on offer once.
    await page.unroute('**/api/auth/get-session*')
    await stubSignedInSession(page, ACCOUNT)
    await page.goto('/app', { waitUntil: 'domcontentloaded' })

    const claim = page.getByRole('dialog')
    await expect(claim).toBeVisible({ timeout: 60_000 })
    await expect(claim).toContainText(/Drafts from before you signed in/)
    await expect(claim.getByRole('button', { name: /Not now/ })).toBeVisible()
    await claim.getByRole('button', { name: /Not now/ }).click()

    await expect(page.locator('.stage')).toBeVisible({ timeout: 60_000 })
    // The account workspace is the seeded one, not the two guest CVs: the
    // account holds its own samples and none of the guest drafts were copied.
    const accountDialog = page.getByRole('dialog')
    await page.locator('.version-btn').click()
    await expect(accountDialog).toBeVisible()
    await expect(accountDialog).toContainText('My Resume')
    await expect(accountDialog).not.toContainText('Untitled Resume')
    await page.keyboard.press('Escape')

    // The guest workspace is still intact when this browser signs out again.
    await page.unroute('**/api/auth/get-session*')
    await stubSignedOutSession(page)
    await page.goto('/app', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.stage')).toBeVisible({ timeout: 60_000 })
    await expect.poll(() => draftCount(page)).toBe(2)
    const guestDialog = page.getByRole('dialog')
    await page.locator('.version-btn').click()
    await expect(guestDialog).toContainText('Untitled Resume')
  })
})

test.describe('v0.4 E — signing out keeps the workspace by default', () => {
  test('without the remove checkbox the account CVs stay on this device', async ({ page }) => {
    const account = fakeSession({ userId: 'v04-keep-user', email: 'keep@localcvbuilder.test' })
    let signedIn = true
    await page.route('**/api/auth/get-session*', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(signedIn ? account : null),
      }),
    )
    await page.route('**/api/auth/sign-out*', (route) => {
      signedIn = false
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true }),
      })
    })
    await seedReadRelease(page)

    await page.goto('/app', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.stage')).toBeVisible({ timeout: 60_000 })
    const dismiss = page.getByRole('button', { name: 'Dismiss local storage notice' })
    if (await dismiss.isVisible().catch(() => false)) await dismiss.click()
    await page.locator('#personal-name').fill('Keep Me')
    await page.getByRole('button', { name: 'Save draft now' }).click()
    await expect(page.getByText('Draft saved locally.')).toBeVisible({ timeout: 15_000 })

    await page.goto('/login?manage=1', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('checkbox', { name: /remove my CVs from this device/i })).not.toBeChecked()
    await page.getByRole('button', { name: 'Sign out' }).click()
    await page.waitForURL((url) => url.pathname === '/')

    // Landing, not the guest editor, and the account database is untouched.
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const names = await page.evaluate(async () =>
      (await indexedDB.databases()).map((database) => database.name ?? ''),
    )
    expect(names).toContain('cvbuilder.cv.u.v04-keep-user')

    // Signing back in opens the same draft: nothing was removed.
    signedIn = true
    await page.goto('/app', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.stage')).toBeVisible({ timeout: 60_000 })
    await expect(page.locator('#personal-name')).toHaveValue('Keep Me', { timeout: 30_000 })
  })
})
