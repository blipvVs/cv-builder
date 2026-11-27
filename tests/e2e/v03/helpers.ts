import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { inspectPdf, type PdfInspection } from '../../support/pdf-text'

/**
 * v0.3 acceptance helpers.
 *
 * The ten requirements in `.handoff/task-qa-v0.3.md` are asserted here, not in
 * screenshots. Three numbers carry every verdict:
 *
 *   - `previewPageCount()` vs `pdfPageCount()` — print parity (#9, #10)
 *   - drafts per workspace, read from IndexedDB — isolation and caps (#4, #5, #6, #7)
 *   - `/api/cv*` request count — the cloud layer is gone (#3)
 *
 * Selectors that v0.3 still has to add are pinned as `data-testid` contracts in
 * `.handoff/qa-v03-test-contract.md`. Tests fail with the missing id in the
 * message rather than a vague "element not found".
 */

/**
 * The preview column, located by class rather than by its accessible name:
 * `preview.aria` is translated, so a locale sweep (requirement 8) would look
 * for an English label that the page no longer has.
 */
export const PREVIEW = '.stage'

/**
 * v0.4 removed the draft cap: an account and the signed-out workspace both
 * hold as many CVs as the browser can store. Kept as named constants so a test
 * can say "this is the budget" instead of hard-coding a number that no longer
 * exists (and so a regression that reintroduces a page/draft count is loud).
 */
export const DRAFT_CAP = Number.POSITIVE_INFINITY
export const GUEST_CAP = Number.POSITIVE_INFINITY

/** `V03_E2E=1` turns the "not implemented yet" tests into real runs. */
export const V03 = process.env.V03_E2E === '1'

/** Skip a requirement whose UI has not landed yet, with a reason in the report. */
export function pendingV03(requirement: string) {
  test.skip(!V03, `${requirement}: v0.3 UI not landed yet — set V03_E2E=1 to run`)
}

export function templatePicker(page: Page) {
  return page.locator('[data-testid="draft-picker"]')
}

export function versionLabel(page: Page) {
  return page.locator('[data-testid="app-version"]').first()
}

export async function dismissStorageNotice(page: Page) {
  const dismiss = page.getByRole('button', { name: 'Dismiss local storage notice' })
  if (await dismiss.isVisible().catch(() => false)) await dismiss.click()
}

/** `/app`, with the session already stubbed by the caller. */
export async function openEditor(page: Page, { dismissNotice = true } = {}) {
  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  await expect(page.locator(PREVIEW)).toBeVisible({ timeout: 60_000 })
  if (dismissNotice) await dismissStorageNotice(page)
}

export function draftsDialog(page: Page) {
  return page.getByRole('dialog')
}

export async function openDrafts(page: Page) {
  // The topbar button's accessible name is the current draft name, so it is
  // located by class; the dialog itself is named by its title.
  await page.locator('.version-btn').click()
  const dialog = draftsDialog(page)
  await expect(dialog).toBeVisible()
  return dialog
}

/**
 * The `N CVs` counter in the top bar.
 *
 * v0.4 dropped the denominator (`3 / 5` → `3 CVs`): there is no budget left to
 * show. `limit` is reported as `Infinity` so callers written for v0.3 keep
 * working without asserting a number that no longer exists.
 */
export async function draftCount(page: Page): Promise<{ count: number; limit: number }> {
  const label = page.locator('[data-testid="draft-count"]')
  await expect(label).toBeVisible()
  const text = ((await label.textContent()) ?? '').trim()
  const match = text.match(/^(\d+)\s+(CVs?|履歷|简历|件の CV|건의 CV)$/)
  if (!match) throw new Error(`[data-testid="draft-count"] is not "N CVs": ${JSON.stringify(text)}`)
  return { count: Number(match[1]), limit: Number.POSITIVE_INFINITY }
}

/**
 * Preview page counter. v0.4.3 dropped the denominator: the label is
 * `2 pages` / `2 頁` / `2 ページ` / `2페이지`, never `2 / 3 pages`. Reading the
 * leading integer keeps the locale sweep working; a slash is a regression and
 * fails loudly rather than being parsed as a budget.
 */
export async function previewPageCount(page: Page): Promise<number> {
  // The preview measures the document after fonts and layout settle. Reading
  // the label the instant an import finishes can catch a transient count (a
  // full-suite run under load saw 2 for a one-page CV, then 1). Wait for the
  // same value twice before judging, so the assertion stays exact without
  // racing the layout.
  await page.evaluate(async () => {
    await (document as Document & { fonts?: FontFaceSet }).fonts?.ready
  })
  const label = page.locator('.pages-label')
  await expect(label).toBeVisible()

  let previous = -1
  let stable = -1
  for (let attempt = 0; attempt < 20 && stable < 0; attempt += 1) {
    const text = (await label.textContent()) ?? ''
    if (text.includes('/')) {
      throw new Error(
        `the preview page label still shows a budget (${JSON.stringify(text)}); v0.4.3 has no page cap`,
      )
    }
    const match = text.match(/^\s*(\d+)/)
    if (!match) throw new Error(`unexpected preview page label: ${JSON.stringify(text)}`)
    const value = Number(match[1])
    if (value === previous) stable = value
    previous = value
    if (stable < 0) await page.waitForTimeout(150)
  }
  if (stable < 0) throw new Error('the preview page count never settled')
  return stable
}

/** The raw `.pages-label` text, for "no denominator / no locale drift" checks. */
export async function previewPageLabel(page: Page): Promise<string> {
  const label = page.locator('.pages-label')
  await expect(label).toBeVisible()
  return ((await label.textContent()) ?? '').trim()
}

/**
 * The real browser print output — the same pipeline `window.print()` uses.
 * `page.pdf()` is Chromium-only; callers skip on webkit.
 */
export async function printPdf(
  page: Page,
  testInfo: TestInfo,
  name = 'print.pdf',
): Promise<PdfInspection> {
  const path = testInfo.outputPath(name)
  await page.pdf({ path, printBackground: true, preferCSSPageSize: true })
  return inspectPdf(path)
}

/** Every `cvbuilder.cv.*` database this origin holds. */
export async function databaseNames(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const databases = await indexedDB.databases()
    return databases.map((database) => database.name ?? '')
  })
}

/**
 * Drafts stored in one of those databases (`0` when it does not exist).
 *
 * Opening a missing database would *create* it, which would make "the account
 * database is gone" unfalsifiable; the upgrade is aborted instead.
 */
export async function draftsInDatabase(page: Page, name: string): Promise<number> {
  return page.evaluate(
    (databaseName) =>
      new Promise<number>((resolve) => {
        const open = indexedDB.open(databaseName, 1)
        open.onupgradeneeded = () => {
          open.transaction?.abort()
          resolve(0)
        }
        open.onerror = () => resolve(0)
        open.onsuccess = () => {
          const database = open.result
          if (!database.objectStoreNames.contains('state')) {
            database.close()
            resolve(0)
            return
          }
          const request = database.transaction('state', 'readonly').objectStore('state').get('active')
          request.onerror = () => {
            database.close()
            resolve(0)
          }
          request.onsuccess = () => {
            const state = request.result as { versions?: unknown[] } | undefined
            database.close()
            resolve(Array.isArray(state?.versions) ? state.versions.length : 0)
          }
        }
      }),
    name,
  )
}

export async function localKeys(page: Page): Promise<string[]> {
  return page.evaluate(() => Object.keys(window.localStorage))
}

/**
 * Count `/api/cv*` calls while still answering them, so a leftover UI cannot
 * hang the page: v0.3 must send zero.
 */
export function recordApiCv(page: Page): string[] {
  const hits: string[] = []
  void page.route('**/api/cv**', async (route) => {
    const request = route.request()
    hits.push(`${request.method()} ${new URL(request.url()).pathname}`)
    await route.fulfill({
      status: 404,
      contentType: 'application/json',
      body: JSON.stringify({ error: 'not_found' }),
    })
  })
  return hits
}

/** Open Drafts & resumes, press New blank, and return the template picker. */
export async function openTemplatePicker(page: Page) {
  const dialog = await openDrafts(page)
  await dialog.getByRole('button', { name: /New blank/ }).click()
  const picker = templatePicker(page)
  await expect(picker).toBeVisible()
  return picker
}

export async function createFromTemplate(page: Page, templateName: string) {
  const picker = await openTemplatePicker(page)
  await picker.getByRole('radio', { name: new RegExp(`^${templateName}`, 'i') }).click()
  await picker.locator('[data-testid="draft-picker-confirm"]').click()
  await expect(picker).toBeHidden()
}

export interface FixtureOptions {
  fullName: string
  experience?: number
  headline?: string
}

/** A schema-valid CV. Names and sentences are made up for the test. */
export function resumeFixture({
  fullName,
  experience = 1,
  headline = 'Release engineer',
}: FixtureOptions) {
  const items = Array.from({ length: experience }, (_, index) => ({
    id: `v03-item-${index + 1}`,
    visible: true,
    title: `Role ${index + 1} · ${fullName}`,
    subtitle: `Fixture Company ${index + 1}`,
    location: index % 2 === 0 ? 'Hong Kong' : 'Remote',
    startDate: `${2010 + index}-01`,
    endDate: '',
    current: index === 0,
    url: '',
    description:
      '<ul>' +
      '<li>Shipped release gates, rollback drills and cross-browser smoke coverage.</li>' +
      '<li>Cut deploy failures by writing tests for the failures that had already happened.</li>' +
      '</ul>',
    skills: [],
  }))

  return {
    app: 'cv-builder',
    schemaVersion: 1,
    personal: {
      fullName,
      headline,
      email: 'qa.v03@example.com',
      phone: '+852 5555 0100',
      location: 'Hong Kong',
      website: 'qa.example.com',
      linkedin: 'linkedin.com/in/qa-v03',
      github: '',
      photo: null,
      photoShape: 'circle',
      photoPosition: 50,
      photoVisible: true,
    },
    sections: [
      {
        id: 'v03-summary',
        type: 'summary',
        title: 'Summary',
        visible: true,
        content: `<p>${headline} with a focus on release verification.</p>`,
        layout: 'timeline',
        density: 1,
        items: [],
      },
      {
        id: 'v03-experience',
        type: 'experience',
        title: 'Experience',
        visible: true,
        content: '',
        layout: 'timeline',
        density: 1,
        items,
      },
    ],
  }
}

/** Upload a CV through the import dialog and wait for the draft to open. */
export async function importFixture(
  page: Page,
  fixture: unknown,
  filename = 'qa-v03-fixture.json',
) {
  await page.getByRole('button', { name: 'Upload PDF' }).click()
  const dialog = draftsDialog(page)
  await expect(dialog).toBeVisible()
  await page.locator('#cv-file').setInputFiles({
    name: filename,
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(fixture)),
  })
  await dialog
    .getByRole('button', { name: /Open draft & continue|Import & save draft/ })
    .click()
  await expect(dialog).toBeHidden()
  await expect(page.locator(PREVIEW)).toBeVisible()
}

/** Save the open draft, so it survives the next reload. */
export async function saveDraft(page: Page) {
  await page.getByRole('button', { name: 'Save draft now' }).click()
  await expect(page.getByText('Draft saved locally.')).toBeVisible({ timeout: 15_000 })
}
