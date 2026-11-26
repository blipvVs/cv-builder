import { expect, test } from '@playwright/test'
import { FAKE_SESSION, stubSignedInSession } from '../../support/session'
import {
  databaseNames,
  draftsInDatabase,
  localKeys,
  openEditor,
  saveDraft,
} from './helpers'

/**
 * Requirement 4 — deleting the account must delete the CVs in this browser.
 *
 * This is the promise on the privacy page, so it is asserted against real
 * storage with `page.evaluate`, not against a toast: after the account is gone,
 * the account's IndexedDB database must not exist, its local hint must be gone,
 * and no untouched draft may be left behind.
 *
 * Already fixed in the merged T1–T4 work, so this test is not gated on v0.3 UI.
 * It fails on the production build that predates T1 — which is why the deploy
 * stays blocked until the owner's build ships.
 */

const ACCOUNT = 'del-user-v03'
const SESSION = {
  ...FAKE_SESSION,
  session: { ...FAKE_SESSION.session, userId: ACCOUNT, id: `stub-session-${ACCOUNT}` },
  user: { ...FAKE_SESSION.user, id: ACCOUNT, email: 'delete-me@localcvbuilder.test' },
}
const ACCOUNT_DB = `cvbuilder.cv.u.${ACCOUNT}`

test('deleting the account removes this browser’s copy of the CV', async ({ page }) => {
  test.setTimeout(180_000)
  await stubSignedInSession(page, SESSION)
  await page.route('**/api/auth/delete-user*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ status: true }),
    }),
  )

  await openEditor(page)
  await page.locator('#personal-name').fill('Delete Me')
  await saveDraft(page)

  expect(await databaseNames(page), 'the account workspace was never created').toContain(ACCOUNT_DB)
  expect(await draftsInDatabase(page, ACCOUNT_DB)).toBeGreaterThan(0)

  await page.goto('/login?manage=1', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

  page.once('dialog', (dialog) => void dialog.accept())
  const deleteButton = page.getByRole('button', { name: 'Delete account' })
  await expect(deleteButton).toBeVisible()
  await deleteButton.click()

  await expect(page).toHaveURL(/\/$/, { timeout: 30_000 })

  await expect
    .poll(async () => databaseNames(page), { timeout: 30_000 })
    .not.toContain(ACCOUNT_DB)

  const keys = await localKeys(page)
  expect(
    keys.filter((key) => key.includes(ACCOUNT)),
    'a local hint for the deleted account survived',
  ).toEqual([])

  // Nothing of that account is left in browser storage (the database is gone,
  // so this reads 0 without recreating it).
  expect(await draftsInDatabase(page, ACCOUNT_DB)).toBe(0)
})
