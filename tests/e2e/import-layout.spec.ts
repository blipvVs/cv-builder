import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { attachConsoleGuard } from '../support/console-guard'
import { STUB_DATABASE, stubSignedInSession } from '../support/session'

/**
 * Bug 2 end to end: the two PDFs in tests/fixtures/pdf go through the real
 * dialog, the real pdf.js extractor and the real store.
 *
 *  - split-sidebar.pdf has a left rail and a body on the same baselines. It
 *    used to be glued into lines like "Skills Experience" and parts went
 *    missing; now it is recognised as Split Sidebar and applied.
 *  - unmatched-layout.pdf has no matching template, so the review screen asks
 *    with a recommendation, and every word still has to land in the document.
 */

function fixture(name: string): Buffer {
  return readFileSync(join(process.cwd(), 'tests/fixtures/pdf', name))
}

const SIDEBAR_TEXT = [
  'Jane Doe',
  'jane@example.com',
  'Skills',
  'TypeScript',
  'React',
  'Node.js',
  'Education',
  'BSc Computer Science',
  'Languages',
  'English Native',
  'Certifications',
  'AWS Certified',
  'Experience',
  'Senior Engineer Acme',
  '2020',
  '2024',
  'Built a design system used by 40 teams',
  'Led migration to TypeScript',
  'Projects',
  'Portfolio analytics dashboard',
  'Volunteering',
  'Community mentor',
  'Awards',
  'Engineer of the Year',
]

const UNMATCHED_TEXT = [
  'Alex Chen',
  'alex.chen@example.com',
  'TECHNICAL EXPERTISE',
  'Distributed systems',
  'Observability',
  'Side Projects',
  'A tiny compiler',
  'References',
  'Available on request',
]

async function openEditor(page: Page) {
  await stubSignedInSession(page)
  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.editor-panel')).toBeVisible()
  const dismiss = page.getByRole('button', { name: 'Dismiss local storage notice' })
  if (await dismiss.isVisible().catch(() => false)) await dismiss.click()
}

async function openImporter(page: Page) {
  await page.getByRole('button', { name: 'Upload PDF' }).first().click()
  const dialog = page.getByRole('dialog').first()
  await expect(dialog).toBeVisible()
  return dialog
}

async function upload(page: Page, name: string) {
  await page.locator('#cv-file').setInputFiles({
    name,
    mimeType: 'application/pdf',
    buffer: fixture(name),
  })
}

/** Stored workspace, flattened to text so sections cannot hide a lost word. */
async function storedText(page: Page): Promise<string> {
  return page.evaluate(async (databaseName) => {
    return new Promise<string>((resolve) => {
      const open = indexedDB.open(databaseName)
      open.onerror = () => resolve('')
      open.onsuccess = () => {
        const database = open.result
        if (!database.objectStoreNames.contains('state')) {
          database.close()
          resolve('')
          return
        }
        const request = database
          .transaction('state', 'readonly')
          .objectStore('state')
          .get('active')
        request.onerror = () => resolve('')
        request.onsuccess = () => {
          database.close()
          resolve(JSON.stringify(request.result ?? ''))
        }
      }
    })
  }, STUB_DATABASE)
}

function normalize(text: string) {
  return text.normalize('NFKC').toLowerCase()
}

function expectWords(text: string, words: string[]) {
  // Compare word sets, not sentences: the importer may split a heading from
  // its subtitle, but every word the source carried must still be present.
  const present = new Set(normalize(text).match(/[\p{L}\p{N}]+/gu) ?? [])
  for (const phrase of words) {
    for (const word of normalize(phrase).match(/[\p{L}\p{N}]+/gu) ?? []) {
      expect(present, `"${word}" is missing after import`).toContain(word)
    }
  }
}

test.describe('PDF import keeps the source layout and all of its text', () => {
  test('split-sidebar.pdf is recognised, applied, and complete', async ({ page }) => {
    test.setTimeout(120_000)
    const guard = await attachConsoleGuard(page)
    await openEditor(page)
    const dialog = await openImporter(page)
    await upload(page, 'split-sidebar.pdf')

    // Review screen: the content is readable and no layout question is asked.
    await expect(dialog.getByText('Jane Doe', { exact: false })).toBeVisible({ timeout: 30_000 })
    await expect(page.locator('[data-testid="draft-picker"]')).toHaveCount(0)

    await dialog
      .getByRole('button', { name: /Open draft & continue|Import & save draft/ })
      .click()
    await expect(dialog).toBeHidden()

    // The detected layout is applied, not the default Executive.
    await expect(page.locator('.doc--sidebar').first()).toBeVisible({ timeout: 20_000 })

    expectWords(await storedText(page), SIDEBAR_TEXT)

    // Switching the design later only changes the theme, never the data.
    const before = await storedText(page)
    await page
      .getByRole('button', { name: /Design/ })
      .first()
      .click()
    await page.locator('.template-option[data-selected="false"]').first().click()
    await expect(page.locator('.template-option[data-selected="true"]')).toHaveCount(1)
    const after = await storedText(page)
    expect(JSON.parse(after).versions.map((v: { data: unknown }) => v.data)).toEqual(
      JSON.parse(before).versions.map((v: { data: unknown }) => v.data),
    )

    await guard.assertClean('PDF layout import')
  })

  test('unmatched-layout.pdf asks for a layout and still keeps every word', async ({ page }) => {
    test.setTimeout(120_000)
    const guard = await attachConsoleGuard(page)
    await openEditor(page)
    const dialog = await openImporter(page)
    await upload(page, 'unmatched-layout.pdf')

    // The picker opens on top of the review screen as soon as the parse ends;
    // it is what makes the review dialog inaccessible, so assert it first.
    const picker = page.locator('[data-testid="draft-picker"]')
    await expect(picker).toBeVisible({ timeout: 30_000 })
    await expect(page.locator('[data-testid="draft-picker"] [data-recommended="true"]')).toHaveCount(1)
    await expect(page.getByTestId('draft-picker-confirm')).toBeEnabled()
    await page.getByTestId('draft-picker-confirm').click()
    await expect(picker).toBeHidden()

    // Back on the review screen, the detected name is readable again.
    await expect(page.locator('.import-result').getByText('Alex Chen', { exact: false })).toBeVisible()

    await page
      .getByRole('dialog')
      .first()
      .getByRole('button', { name: /Open draft & continue|Import & save draft/ })
      .click()
    await expect(dialog).toBeHidden()

    expectWords(await storedText(page), UNMATCHED_TEXT)
    await guard.assertClean('PDF layout import')
  })
})
