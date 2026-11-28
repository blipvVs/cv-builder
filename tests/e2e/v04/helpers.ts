import { expect, type Page } from '@playwright/test'
import { stubSignedOutSession } from '../../support/session'

/**
 * v0.4 acceptance helpers: the signed-out editor, the unlimited counter, and
 * the blank-CV flow through the drafts dialog.
 */

export const PREVIEW = '.stage'

export async function openGuestEditor(page: Page) {
  await stubSignedOutSession(page)
  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  await expect(page.locator(PREVIEW)).toBeVisible({ timeout: 60_000 })
  const dismiss = page.getByRole('button', { name: 'Dismiss local storage notice' })
  if (await dismiss.isVisible().catch(() => false)) {
    // WebKit occasionally hit-tests the banner as <html> while its entrance
    // transform settles; a forced click still dismisses it and changes nothing
    // this suite asserts on.
    await dismiss
      .click({ timeout: 3_000 })
      .catch(() => dismiss.click({ force: true }).catch(() => {}))
  }
}

export function draftsDialog(page: Page) {
  return page.getByRole('dialog')
}

export async function openDrafts(page: Page) {
  await page.locator('.version-btn').click()
  const dialog = draftsDialog(page)
  await expect(dialog).toBeVisible()
  return dialog
}

/** The counter is `N CVs`: there is no denominator any more. */
export async function draftCount(page: Page): Promise<number> {
  const label = page.locator('[data-testid="draft-count"]')
  await expect(label).toBeVisible()
  const text = ((await label.textContent()) ?? '').trim()
  const match = text.match(/^(\d+)\s+(CVs?|CV|履歷|简历|件の CV|건의 CV)$/)
  if (!match) throw new Error(`draft-count is not "N CVs": ${JSON.stringify(text)}`)
  return Number(match[1])
}

/**
 * Adds the demo CV as a draft the way a person does: Drafts & resumes → Sample.
 *
 * v0.4.6 already seeds the demo as the first page, so this adds a second copy;
 * a test that needs a demo person/employer independent of the seed uses it.
 */
export async function addSampleDraft(page: Page) {
  const dialog = await openDrafts(page)
  await dialog.getByRole('button', { name: 'Sample', exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(page.locator(PREVIEW)).toContainText('Elena Marchetti')
}

/** Opens the template picker from the drafts dialog and creates a blank CV. */
export async function createBlankFromDrafts(page: Page, template = 'Executive') {
  const dialog = await openDrafts(page)
  await dialog.getByRole('button', { name: /New blank/ }).click()
  const picker = page.locator('[data-testid="draft-picker"]')
  await expect(picker).toBeVisible()
  await picker.getByRole('radio', { name: template }).click()
  await picker.getByTestId('draft-picker-confirm').click()
  await expect(picker).toBeHidden()
}
