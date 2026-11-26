import { expect, test } from '@playwright/test'
import { fakeSession, stubSignedInSession } from '../../support/session'
import {
  databaseNames,
  draftsInDatabase,
  openDrafts,
  openEditor,
  saveDraft,
} from './helpers'

/**
 * Requirement 5 — signing in as B must not show A's CVs.
 *
 * The two accounts share one browser and one page on purpose: two contexts
 * would each have their own storage and prove nothing. Before T1 both accounts
 * opened `cvbuilder.cv`, so B saw A's resume; the assertion is that the two
 * workspaces are different databases and neither leaks into the other.
 *
 * Already fixed in the merged T1–T4 work — this test now guards it on every PR
 * and after the deploy that finally ships it.
 */

const A = fakeSession({ userId: 'iso-user-a', email: 'a@localcvbuilder.test', name: 'Owner A' })
const B = fakeSession({ userId: 'iso-user-b', email: 'b@localcvbuilder.test', name: 'Owner B' })
const A_DB = 'cvbuilder.cv.u.iso-user-a'
const B_DB = 'cvbuilder.cv.u.iso-user-b'
const A_NAME = 'Alpha Owner CV'

test('A signs out, B signs in: B sees an empty workspace', async ({ page }) => {
  test.setTimeout(180_000)
  await stubSignedInSession(page, A)
  await openEditor(page)
  await page.locator('#personal-name').fill(A_NAME)
  await saveDraft(page)
  expect(await draftsInDatabase(page, A_DB)).toBeGreaterThan(0)

  // Switch the account on the same page, exactly like a person signing in again.
  await page.unroute('**/api/auth/get-session*')
  await stubSignedInSession(page, B)
  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[aria-label="Resume preview"]')).toBeVisible({ timeout: 60_000 })

  expect(await databaseNames(page), 'B never got its own workspace').toContain(B_DB)
  expect(await draftsInDatabase(page, B_DB)).toBeGreaterThan(0)

  await expect(
    page.getByText(A_NAME),
    'B is looking at A’s resume',
  ).toHaveCount(0)

  const dialog = await openDrafts(page)
  await expect(dialog.getByText(A_NAME), 'A’s draft is listed in B’s drafts').toHaveCount(0)
  await page.keyboard.press('Escape')

  // Switching back must not have lost A's work either: isolation, not deletion.
  await page.unroute('**/api/auth/get-session*')
  await stubSignedInSession(page, A)
  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[aria-label="Resume preview"]')).toBeVisible({ timeout: 60_000 })
  await expect(page.locator('#personal-name')).toHaveValue(A_NAME)
})

test('the two workspaces are separate databases, not one shared store', async ({ page }) => {
  await stubSignedInSession(page, A)
  await openEditor(page)
  await page.locator('#personal-name').fill(A_NAME)
  await saveDraft(page)
  const withA = await databaseNames(page)

  await page.unroute('**/api/auth/get-session*')
  await stubSignedInSession(page, B)
  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[aria-label="Resume preview"]')).toBeVisible({ timeout: 60_000 })
  const withB = await databaseNames(page)

  expect(withA).toContain(A_DB)
  expect(withB).toContain(B_DB)
  expect(
    withB,
    'the pre-T1 shared database is still in use — every account reads it',
  ).not.toContain('cvbuilder.cv')
  expect(await draftsInDatabase(page, A_DB), 'A’s drafts were moved or deleted').toBeGreaterThan(0)
})
