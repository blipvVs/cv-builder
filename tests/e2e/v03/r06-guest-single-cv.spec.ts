import { expect, test } from '@playwright/test'
import { fakeSession, stubSignedInSession, stubSignedOutSession } from '../../support/session'
import { draftCount, draftsDialog, openDrafts, pendingV03, PREVIEW, GUEST_CAP } from './helpers'

/**
 * Requirement 6 — everyone can open the editor; without an account you keep as
 * many CVs as the browser can hold.
 *
 * v0.3 stopped a signed-out visitor at one CV and asked for an account. v0.4
 * removed that cap: the guest workspace is a workspace, not a trial. What still
 * matters here is the hand-over — a visitor who signs in is offered the guest
 * drafts (move, save a copy, or leave them) and the account keeps its own
 * workspace either way.
 */

const ACCOUNT = fakeSession({ userId: 'guest-then-user', email: 'guest@localcvbuilder.test' })

test.describe('requirement 6 — guest editing, account binding', () => {
  test('a signed-out visitor lands in the editor with a CV and no cap', async ({ page }) => {
    pendingV03('#6')
    await stubSignedOutSession(page)
    await page.goto('/app', { waitUntil: 'domcontentloaded' })

    await expect(page.locator(PREVIEW), '/app still has a sign-in wall').toBeVisible({
      timeout: 60_000,
    })
    const { count, limit } = await draftCount(page)
    expect(limit, 'the guest budget is unlimited in v0.4').toBe(GUEST_CAP)
    expect(limit).toBe(Number.POSITIVE_INFINITY)
    expect(count).toBeGreaterThanOrEqual(1)
  })

  test('a second and third guest CV are created, not refused', async ({ page }) => {
    pendingV03('#6')
    await stubSignedOutSession(page)
    await page.goto('/app', { waitUntil: 'domcontentloaded' })
    await expect(page.locator(PREVIEW)).toBeVisible({ timeout: 60_000 })

    const before = (await draftCount(page)).count
    for (let index = 1; index <= 2; index += 1) {
      const dialog = await openDrafts(page)
      await dialog.getByRole('button', { name: /Duplicate / }).first().click()
      await expect.poll(async () => (await draftCount(page)).count).toBe(before + index)
      await page.keyboard.press('Escape')
    }

    // Nothing anywhere explains a limit, because there is none.
    await expect(page.locator('[data-testid="draft-limit-hint"]')).toHaveCount(0)
    await expect(page.getByText(/1 CV|5 CV limit|reached its/i)).toHaveCount(0)
  })

  test('signing in offers the guest drafts and keeps switching between CVs', async ({ page }) => {
    pendingV03('#6')
    await stubSignedOutSession(page)
    await page.goto('/app', { waitUntil: 'domcontentloaded' })
    await expect(page.locator(PREVIEW)).toBeVisible({ timeout: 60_000 })

    await page.unroute('**/api/auth/get-session*')
    await stubSignedInSession(page, ACCOUNT)
    await page.goto('/app', { waitUntil: 'domcontentloaded' })

    // The draft made while signed out is offered before the account opens; the
    // editor stays unmounted until the person decides. Bring it in, as a person
    // signing in to keep working would.
    const claim = page.getByRole('dialog')
    await expect(claim, 'the signed-out drafts were not offered at sign-in').toBeVisible({
      timeout: 60_000,
    })
    await expect(claim).toContainText(/Drafts from before you signed in/)
    await claim.getByRole('button', { name: /Move them into/ }).click()
    await expect(page.locator(PREVIEW)).toBeVisible({ timeout: 60_000 })

    const start = await draftCount(page)
    expect(start.limit, 'the signed-in budget').toBe(Number.POSITIVE_INFINITY)

    const dialog = await openDrafts(page)
    await dialog.getByRole('button', { name: /Duplicate / }).first().click()
    await expect.poll(async () => (await draftCount(page)).count).toBe(start.count + 1)

    // Two drafts are listed and the other one can be opened: the row itself is
    // the button (the separate "Open now" action no longer exists).
    await openDrafts(page)
    const otherRow = draftsDialog(page)
      .locator('.version-row__main:not([aria-current="true"])')
      .first()
    await expect(otherRow).toBeVisible()
    await otherRow.click()
    await expect(draftsDialog(page)).toBeHidden()
    await expect(page.locator(PREVIEW)).toBeVisible()
  })
})
