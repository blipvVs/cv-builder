import { expect, test } from '@playwright/test'
import { stubSignedInSession } from '../../support/session'
import {
  createFromTemplate,
  draftCount,
  draftsDialog,
  openDrafts,
  PREVIEW,
  openEditor,
  pendingV03,
  templatePicker,
} from './helpers'

/**
 * Requirement 1 — "New blank" never starts from scratch.
 *
 * Decided behaviour: every blank entry point opens the template picker; the
 * chosen template is applied and the fields are empty, so the owner types into
 * a designed page instead of an undefined one.
 */

// The eight templates the editor ships (src/lib/constants.ts TEMPLATES).
const TEMPLATE_NAMES = [
  'Executive',
  'Modern Tech',
  'Split Sidebar',
  'Minimal Swiss',
  'Compact ATS',
  'Bold Banner',
  'Editorial',
  'Career Timeline',
]

/** The template the preview really renders, not the radio the UI highlights. */
async function renderedTemplateClass(page: import('@playwright/test').Page): Promise<string> {
  const doc = page.locator('.print-root .doc').first()
  await expect(doc).toBeAttached()
  const className = (await doc.getAttribute('class')) ?? ''
  const match = className.match(/doc--[a-z]+/)
  return match ? match[0] : ''
}

test.describe('requirement 1 — a new CV always starts from a template', () => {
  test.beforeEach(async ({ page }) => {
    await stubSignedInSession(page)
    await openEditor(page)
  })

  test('New blank opens the picker and creates nothing until a template is chosen', async ({
    page,
  }) => {
    pendingV03('#1')
    const dialog = await openDrafts(page)
    const before = await draftCount(page)

    await dialog.getByRole('button', { name: /New blank/ }).click()
    const picker = templatePicker(page)
    await expect(picker).toBeVisible()
    await expect(picker.getByRole('radio')).toHaveCount(TEMPLATE_NAMES.length)

    // Backing out adds nothing: the picker is the gate, not a side effect.
    await page.keyboard.press('Escape')
    await expect(picker).toBeHidden()
    const after = await draftCount(page)
    expect(after.count, 'cancelling the picker must not add a draft').toBe(before.count)
  })

  test('the chosen template is applied and the page is empty', async ({ page }) => {
    pendingV03('#1')
    await createFromTemplate(page, 'Executive')

    expect(await renderedTemplateClass(page), 'Executive was chosen but not rendered').toBe(
      'doc--executive',
    )

    // The picker closes with its parent dialog, but the drafts dialog stays
    // open; close it so the fields below are the ones a person would type into.
    await page.keyboard.press('Escape')
    await expect(draftsDialog(page)).toBeHidden()

    // Template, not sample content: the name field is blank and typable.
    const name = page.locator('#personal-name')
    await expect(name).toHaveValue('')
    await name.fill('Typed by the owner')
    await expect(
      page.locator(PREVIEW).getByText('Typed by the owner').first(),
    ).toBeVisible()
  })

  /**
   * `createVersion('blank')` used to drop `options.template`, so every blank CV
   * rendered Executive; the Executive case above passed only because it is the
   * default. This pins the requirement that exposed it.
   */
  test('any chosen template is applied, not only the default', async ({ page }) => {
    pendingV03('#1')
    await createFromTemplate(page, 'Modern Tech')
    expect(await renderedTemplateClass(page), 'Modern Tech was chosen but not rendered').toBe(
      'doc--modern',
    )
  })

  test('Start blank in the import dialog opens the same picker', async ({ page }) => {
    pendingV03('#1')
    await page.getByRole('button', { name: 'Upload PDF' }).click()
    // The import dialog is already open; its overlay is what a person sees, so
    // the picker must be reachable from inside it (not from the top bar).
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: /Start blank/ }).click()
    await expect(templatePicker(page)).toBeVisible()
  })
})
