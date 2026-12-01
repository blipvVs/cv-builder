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

/**
 * real-world-sidebar.pdf has the shape that broke in production: rail chips at
 * many different x positions, a ~55pt gutter, dates printed under their titles
 * and a section heading ("Projects") in the middle of the body. Every word in
 * this list is invented.
 */
const REAL_WORLD_TEXT = [
  'Jordan Lake',
  'Platform Engineer',
  'jordan.lake@example.com',
  '+61 400 123 456',
  'Melbourne Victoria Australia',
  'linkedin.com/in/jordan-lake',
  'github.com/jordanlake',
  'Professional Summary',
  'Platform engineer with six years building reliable backend services',
  'payment platforms Comfortable owning a service end to end',
  'Also mentors two engineers and reviews design documents',
  'Work Experience',
  'Staff Platform Engineer',
  'Northwind Systems',
  'Remote',
  'Owned the ledger import pipeline and cut settlement failures by half',
  'Introduced schema checks that caught bad upstream data before release',
  'Ledger Import Service',
  'Tech Node.js PostgreSQL Queue',
  'Rebuilt the importer around a queue with retries and dead-letter handling',
  'Cut replay failures from three percent to point two with idempotent writes',
  'Queue Dashboard',
  'Tech React TypeScript Charts',
  'Shipped an operator view showing queue depth and stuck messages',
  'Senior Backend Engineer',
  'Blue Harbour',
  'Sydney',
  'Built the first version of the ledger importer and its reporting jobs',
  'Supported the migration from cron jobs to the queue-based runner',
  'Data Migration Playbook',
  'Internal runbook for moving legacy exports',
  'Tech SQL Python',
  'Documented the rollback steps used in three migrations',
  'Metrics Explorer',
  'Personal dashboard for service metrics',
  'Rendered charts from the same tracing data the toolkit emits',
  'Education',
  'Master of Software Engineering',
  'Riverside University',
  '2018',
  '2019',
  'Bachelor of Computer Science',
  'Northgate University',
  '2014',
  '2017',
  'Skills',
  'Languages',
  'Python',
  'Go',
  'SQL',
  'Frameworks',
  'React',
  'Vue',
  'Redux',
  'Vite',
  'Node.js',
  'Fastify',
  'Redis',
  'Tools & Platforms',
  'Docker',
  'Git',
  'CI/CD',
  'Certifications',
  'Cloud Architect',
  'Example Cloud',
  'Kubernetes Administrator',
  'Example Foundation',
  '2023',
  '2022',
  'English',
  'Native',
  'French',
  'Conversational',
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

/**
 * Stored workspace, flattened to text so sections cannot hide a lost word.
 */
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

interface StoredItem {
  title: string
  subtitle: string
  description: string
  startDate: string
  endDate: string
  current: boolean
}

interface StoredSection {
  type: string
  title: string
  content: string
  items: StoredItem[]
}

function activeSections(stored: string): StoredSection[] {
  const state = JSON.parse(stored)
  const version = state.versions.find((entry: { id: string }) => entry.id === state.activeVersionId)
  return version.data.sections as StoredSection[]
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

  test('real-world-sidebar.pdf is applied without asking and keeps its sections', async ({ page }) => {
    test.setTimeout(120_000)
    const guard = await attachConsoleGuard(page)
    await openEditor(page)
    const dialog = await openImporter(page)
    await upload(page, 'real-world-sidebar.pdf')

    await expect(dialog.getByText('Jordan Lake', { exact: false })).toBeVisible({ timeout: 30_000 })
    // The gutter is real even though the chips start at a dozen x positions,
    // so the review screen must not ask which layout to use.
    await expect(page.locator('[data-testid="draft-picker"]')).toHaveCount(0)

    await dialog
      .getByRole('button', { name: /Open draft & continue|Import & save draft/ })
      .click()
    await expect(dialog).toBeHidden()

    await expect(page.locator('.doc--sidebar').first()).toBeVisible({ timeout: 20_000 })

    const stored = await storedText(page)
    expectWords(stored, REAL_WORLD_TEXT)

    // The summary survives, the three skill groups survive, and nothing had to
    // be pushed into an "Other information" bucket.
    expect(stored).toContain('Platform engineer with six years')
    expect(stored).toContain('Frameworks')
    expect(stored).toContain('Tools & Platforms')
    expect(stored).toContain('Kubernetes Administrator')
    expect(stored).not.toContain('Other information')

    const sections = activeSections(stored)
    const ofType = (type: string) => sections.filter((section) => section.type === type)

    // Two roles: the second one is printed below the projects and used to be
    // swallowed by them.
    const experience = ofType('experience')
    expect(experience).toHaveLength(1)
    expect(experience[0].items.map((item) => item.title)).toEqual([
      'Staff Platform Engineer',
      'Senior Backend Engineer',
    ])
    expect(experience[0].items[1].subtitle).toBe('Blue Harbour · Sydney')
    expect(experience[0].items[1].startDate).toBe('2019-04')
    expect(experience[0].items[1].current).toBe(true)

    // Three headings, one section, four projects; each keeps its Tech line and
    // all of its bullets together.
    const projects = ofType('projects')
    expect(projects).toHaveLength(1)
    expect(projects[0].items.map((item) => item.title)).toEqual([
      'Ledger Import Service',
      'Queue Dashboard',
      'Data Migration Playbook',
      'Metrics Explorer',
    ])
    expect(projects[0].items[0].startDate).toBe('2024-02')
    expect(projects[0].items[0].description).toContain('Tech: Node.js, PostgreSQL, Queue')
    expect(projects[0].items[0].description).toContain('Rebuilt the importer around a queue')
    expect(projects[0].items[0].description).toContain('Cut replay failures')
    expect(projects[0].items[3].current).toBe(true)
    expect(projects[0].items[2].description).toContain('Tech: SQL, Python')

    // A certificate's date lives in the date field only, never repeated in the
    // issuer line.
    const certifications = ofType('certifications')[0].items
    expect(certifications).toHaveLength(2)
    for (const certificate of certifications) expect(certificate.subtitle).not.toMatch(/20\d\d/)

    expect(ofType('education')[0].items).toHaveLength(2)
    expect(ofType('skills')[0].items).toHaveLength(3)
    expect(ofType('languages')[0].items).toHaveLength(2)

    // Skills live in the rail, not under the body content.
    const rail = page.locator('.doc--sidebar .doc-rail').first()
    await expect(rail.getByText('Python', { exact: false })).toBeVisible()
    await expect(rail.getByText('Docker', { exact: false })).toBeVisible()
    await expect(page.locator('.doc--sidebar .doc-main').first()).toContainText('Staff Platform Engineer')

    await guard.assertClean('real-world PDF import')
  })
})
