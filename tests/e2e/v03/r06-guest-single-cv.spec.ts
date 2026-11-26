import { expect, test } from '@playwright/test'
import { fakeSession, stubSignedInSession, stubSignedOutSession } from '../../support/session'
import {
  draftCount,
  draftsDialog,
  limitHint,
  openDrafts,
  pendingV03,
  PREVIEW,
  GUEST_CAP,
  DRAFT_CAP,
} from './helpers'

/**
 * Requirement 6 — everyone can open the editor; without an account you get one CV.
 *
 * Decided: `/app` has no sign-in wall. A visitor edits one CV in the `guest`
 * workspace; the second one is the point where the editor asks for an account.
 * Signing in unlocks the 5-draft account workspace.
 */

const ACCOUNT = fakeSession({ userId: 'guest-then-user', email: 'guest@localcvbuilder.test' })

test.describe('requirement 6 — guest editing, account binding', () => {
  test('a signed-out visitor lands in the editor with exactly one draft', async ({ page }) => {
    pendingV03('#6')
    await stubSignedOutSession(page)
    await page.goto('/app', { waitUntil: 'domcontentloaded' })

    await expect(page.locator(PREVIEW), '/app still has a sign-in wall').toBeVisible({
      timeout: 60_000,
    })
    const { count, limit } = await draftCount(page)
    expect(limit, 'the guest budget').toBe(GUEST_CAP)
    expect(count).toBeLessThanOrEqual(GUEST_CAP)
  })

  test('the second guest CV is refused with a sign-in hint', async ({ page }) => {
    pendingV03('#6')
    await stubSignedOutSession(page)
    await page.goto('/app', { waitUntil: 'domcontentloaded' })
    await expect(page.locator(PREVIEW)).toBeVisible({ timeout: 60_000 })

    const before = await draftCount(page)
    const dialog = await openDrafts(page)
    const duplicate = dialog.getByRole('button', { name: /Duplicate / }).first()
    if (await duplicate.isVisible().catch(() => false)) {
      await duplicate.click()
    } else {
      await dialog.getByRole('button', { name: /New blank/ }).click()
    }

    await expect(limitHint(page), 'the cap was hit with no explanation').toBeVisible()
    await expect(limitHint(page)).toContainText(/sign in|log in|登入|ログイン|로그인/i)
    const after = await draftCount(page)
    expect(after.count, 'a second guest CV slipped through').toBe(before.count)
  })

  test('signing in unlocks more than one CV and switching between them', async ({ page }) => {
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
    expect(start.limit, 'the signed-in budget').toBe(DRAFT_CAP)

    const dialog = await openDrafts(page)
    await dialog.getByRole('button', { name: /Duplicate / }).first().click()
    await expect.poll(async () => (await draftCount(page)).count).toBe(start.count + 1)

    // Two drafts are listed and the other one can be opened: the row itself is
    // the button (the separate "Open now" action no longer exists).
    // `draftCount` closes the dialog after reading, so open it again.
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
