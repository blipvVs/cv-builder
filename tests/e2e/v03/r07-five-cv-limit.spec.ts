import { expect, test, type Page } from '@playwright/test'
import { fakeSession, stubSignedInSession } from '../../support/session'
import {
  DRAFT_CAP,
  draftsDialog,
  draftCount,
  limitHint,
  openDrafts,
  openEditor,
  pendingV03,
  resumeFixture,
} from './helpers'

/**
 * Requirement 7 — five CVs per signed-in account, enforced on every way in.
 *
 * The owner's number is 5 (guest: 1). A cap that only guards the "New blank"
 * button is not a cap: creating, duplicating, sampling and importing must all
 * stop at five, and the dialog must say `5 / 5` rather than silently doing
 * nothing.
 */

const ACCOUNT = fakeSession({ userId: 'cap-user-v03', email: 'cap@localcvbuilder.test' })

async function fillToCap(page: Page) {
  let { count } = await draftCount(page)
  while (count < DRAFT_CAP) {
    const dialog = await openDrafts(page)
    await dialog.getByRole('button', { name: /Duplicate / }).first().click()
    await expect.poll(async () => (await draftCount(page)).count).toBe(count + 1)
    count += 1
  }
  if (await draftsDialog(page).isVisible().catch(() => false)) await page.keyboard.press('Escape')
}

/** A refusal must be visible and must not change the count. */
async function expectRefused(page: Page, before: number, what: string) {
  const hint = await limitHint(page)
    .isVisible()
    .catch(() => false)
  const dialogText = await draftsDialog(page)
    .textContent()
    .catch(() => '')
  const saysLimit = /limit|full|reached|5/i.test(dialogText ?? '')
  expect(hint || saysLimit, `${what}: the sixth CV was neither added nor refused`).toBe(true)
  const after = await draftCount(page)
  expect(after.count, `${what} created a sixth CV`).toBe(before)
  expect(after.limit, `${what}: the account budget`).toBe(DRAFT_CAP)
}

test.describe('requirement 7 — five drafts, every path', () => {
  test.beforeEach(async ({ page }) => {
    await stubSignedInSession(page, ACCOUNT)
    await openEditor(page)
  })

  test('the counter says 5 / 5 at the cap', async ({ page }) => {
    pendingV03('#7')
    await fillToCap(page)
    const { count, limit } = await draftCount(page)
    expect(count).toBe(DRAFT_CAP)
    expect(limit).toBe(DRAFT_CAP)
    await expect(page.locator('[data-testid="draft-count"]')).toContainText(`${DRAFT_CAP} / ${DRAFT_CAP}`)
  })

  test('duplicate is refused at the cap', async ({ page }) => {
    pendingV03('#7')
    await fillToCap(page)
    const before = (await draftCount(page)).count
    const dialog = await openDrafts(page)
    await dialog.getByRole('button', { name: /Duplicate / }).first().click()
    await expectRefused(page, before, 'duplicate')
  })

  test('New blank is refused at the cap', async ({ page }) => {
    pendingV03('#7')
    await fillToCap(page)
    const before = (await draftCount(page)).count
    const dialog = await openDrafts(page)
    await dialog.getByRole('button', { name: /New blank/ }).click()
    await expectRefused(page, before, 'new blank')
  })

  test('Sample is refused at the cap', async ({ page }) => {
    pendingV03('#7')
    await fillToCap(page)
    const before = (await draftCount(page)).count
    const dialog = await openDrafts(page)
    await dialog.getByRole('button', { name: /^Sample$/ }).click()
    await expectRefused(page, before, 'sample')
  })

  test('importing a sixth CV is refused at the cap', async ({ page }) => {
    pendingV03('#7')
    await fillToCap(page)
    const before = (await draftCount(page)).count

    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Upload PDF' }).click()
    // The import dialog is on top; reach its controls there instead of the
    // top bar, whose button the overlay correctly covers.
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await page.locator('#cv-file').setInputFiles({
      name: 'sixth.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(resumeFixture({ fullName: 'Sixth Candidate' }))),
    })
    await dialog
      .getByRole('button', { name: /Open draft & continue|Import & save draft/ })
      .click()
      .catch(() => {})
    await expectRefused(page, before, 'import')
  })
})
