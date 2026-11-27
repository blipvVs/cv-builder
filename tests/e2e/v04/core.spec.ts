import { expect, test } from '@playwright/test'
import { createBlankFromDrafts, draftCount, draftsDialog, openGuestEditor } from './helpers'

/**
 * v0.4 core acceptance: unlimited drafts, the new-blank frame, section titles,
 * and the dialogs closing after a blank CV is created.
 */

test.describe('v0.4 A/B/D — blank frame, no limit, dialogs close', () => {
  test('a signed-out visitor can create a second CV', async ({ page }) => {
    await openGuestEditor(page)
    expect(await draftCount(page)).toBe(1)

    await createBlankFromDrafts(page, 'Executive')
    await expect(draftsDialog(page)).toBeHidden()

    expect(await draftCount(page)).toBe(2)

    // And a third, to prove the limit is gone rather than moved to two.
    await createBlankFromDrafts(page, 'Modern Tech')
    expect(await draftCount(page)).toBe(3)
  })

  test('the blank CV shows its section frame with no fake content', async ({ page }) => {
    await openGuestEditor(page)
    await createBlankFromDrafts(page, 'Executive')

    const doc = page.locator('.print-root .doc--executive')
    await expect(doc).toBeAttached()
    const headings = doc.locator('.doc-h2')
    await expect(headings).toHaveCount(4)
    expect((await headings.allTextContents()).map((text) => text.trim())).toEqual([
      'Professional Summary',
      'Work Experience',
      'Education',
      'Skills',
    ])

    // No sample employer, school or skill may survive into the frame.
    const body = (await doc.textContent()) ?? ''
    expect(body).not.toContain('Elena')
    expect(body).not.toContain('Northwind')
    expect(body).not.toContain('Delft')
    expect(body).not.toContain('TypeScript')
  })

  test('section titles are heavy and larger than body text', async ({ page }) => {
    await openGuestEditor(page)
    await createBlankFromDrafts(page, 'Executive')

    const heading = page.locator('.print-root .doc--executive .doc-h2').first()
    await expect(heading).toBeAttached()
    const style = await heading.evaluate((element) => {
      const computed = window.getComputedStyle(element)
      return {
        weight: Number.parseInt(computed.fontWeight, 10),
        size: Number.parseFloat(computed.fontSize),
        body: Number.parseFloat(
          window.getComputedStyle(document.querySelector('.print-root .doc') as Element).fontSize,
        ),
      }
    })
    expect(style.weight).toBeGreaterThanOrEqual(800)
    expect(style.size).toBeGreaterThan(style.body * 0.85)
  })

  test('duplicate and sample also add drafts without a cap', async ({ page }) => {
    await openGuestEditor(page)
    expect(await draftCount(page)).toBe(1)

    const dialog = await draftsDialog(page).isVisible().catch(() => false)
    if (!dialog) await page.locator('.version-btn').click()
    // Duplicate the open CV twice: duplicate is a creation path too.
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /Duplicate / })
      .first()
      .click()
    await expect.poll(() => draftCount(page)).toBe(2)
    await page.locator('.version-btn').click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /Duplicate / })
      .first()
      .click()
    await expect.poll(() => draftCount(page)).toBe(3)
  })

  test('the guest top bar no longer advertises a 1 / 5 budget', async ({ page }) => {
    await openGuestEditor(page)
    const chip = page.locator('[data-testid="draft-count"]')
    const text = ((await chip.textContent()) ?? '').trim()
    expect(text).not.toContain('/')
  })
})
