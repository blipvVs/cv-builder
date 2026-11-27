import { expect, test, type Page } from '@playwright/test'
import { fakeSession, stubSignedInSession } from '../../support/session'
import {
  draftCount,
  draftsDialog,
  importFixture,
  openDrafts,
  openEditor,
  pendingV03,
  resumeFixture,
  DRAFT_CAP,
} from './helpers'

/**
 * Requirement 7 — unlimited drafts, on every way in.
 *
 * v0.3 capped an account at five CVs and refused the sixth with a named
 * reason. v0.4 removed the cap: duplicate, New blank, Sample and import all
 * keep adding, and the counter is `N CVs` with no denominator. The only
 * boundary left is IndexedDB quota (see `storage-failure.spec.ts` and
 * `tests/e2e/v04/limits.spec.ts`).
 *
 * This file used to be `r07-five-cv-limit.spec.ts`'s refusal suite; the name is
 * kept so the ten-requirement run still has an entry for #7.
 */

const ACCOUNT = fakeSession({ userId: 'cap-user-v03', email: 'cap@localcvbuilder.test' })

/** Grow the workspace to at least `target` drafts by duplicating the open one. */
async function growTo(page: Page, target: number) {
  let { count } = await draftCount(page)
  while (count < target) {
    const dialog = await openDrafts(page)
    await dialog.getByRole('button', { name: /Duplicate / }).first().click()
    await expect.poll(async () => (await draftCount(page)).count).toBe(count + 1)
    count += 1
  }
  if (await draftsDialog(page).isVisible().catch(() => false)) await page.keyboard.press('Escape')
}

test.describe('requirement 7 — no draft cap', () => {
  test.beforeEach(async ({ page }) => {
    await stubSignedInSession(page, ACCOUNT)
    await openEditor(page)
  })

  test('the counter never shows a denominator', async ({ page }) => {
    pendingV03('#7')
    const { count, limit } = await draftCount(page)
    expect(limit).toBe(DRAFT_CAP)
    expect(limit).toBe(Number.POSITIVE_INFINITY)
    expect(count).toBeGreaterThanOrEqual(1)
    await expect(page.locator('[data-testid="draft-count"]')).toContainText(new RegExp(`${count} CVs?`))
    await expect(page.locator('[data-testid="draft-count"]')).not.toContainText('/')
  })

  test('duplicate keeps adding past five', async ({ page }) => {
    pendingV03('#7')
    await growTo(page, 6)
    expect((await draftCount(page)).count).toBe(6)

    const dialog = await openDrafts(page)
    await expect(page.locator('.version-row')).toHaveCount(6)
    await dialog.getByRole('button', { name: /Duplicate / }).first().click()
    await expect.poll(async () => (await draftCount(page)).count).toBe(7)
    // Duplicating closes the dialog; reopen it to read the list.
    await openDrafts(page)
    await expect(page.locator('.version-row')).toHaveCount(7)
  })

  test('New blank adds a sixth and a seventh', async ({ page }) => {
    pendingV03('#7')
    await growTo(page, 5)

    for (let index = 1; index <= 2; index += 1) {
      const dialog = await openDrafts(page)
      await dialog.getByRole('button', { name: /New blank/ }).click()
      const picker = page.locator('[data-testid="draft-picker"]')
      await expect(picker).toBeVisible()
      await picker.getByRole('radio', { name: 'Executive' }).click()
      await picker.getByTestId('draft-picker-confirm').click()
      await expect(picker).toBeHidden()
      await expect.poll(async () => (await draftCount(page)).count).toBe(5 + index)
    }

    // No refusal anywhere: the count grew and the drafts dialog lists them all.
    await openDrafts(page)
    await expect(page.locator('.version-row')).toHaveCount(7)
    await expect(page.getByText(/5 of 5|reached its|stop at 5/i)).toHaveCount(0)
  })

  test('Sample adds a draft instead of being refused', async ({ page }) => {
    pendingV03('#7')
    await growTo(page, 5)

    const dialog = await openDrafts(page)
    const sample = dialog.getByRole('button', { name: /^Sample$/ })
    await expect(sample).toBeEnabled()
    await sample.click()

    await expect.poll(async () => (await draftCount(page)).count).toBe(6)
  })

  test('importing a sixth CV is added, not blocked', async ({ page }) => {
    pendingV03('#7')
    await growTo(page, 5)
    await page.keyboard.press('Escape')

    await importFixture(page, resumeFixture({ fullName: 'Sixth Candidate' }))

    await expect.poll(async () => (await draftCount(page)).count).toBe(6)
    await openDrafts(page)
    // The draft is named after the imported file, not the person.
    await expect(page.locator('.version-row', { hasText: 'qa-v03-fixture' })).toHaveCount(1)
    await expect(page.locator('.version-row')).toHaveCount(6)
    await expect(page.getByText(/not saved: this workspace already holds/i)).toHaveCount(0)
  })
})
