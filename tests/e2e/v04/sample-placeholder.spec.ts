import { expect, test, type Locator, type Page } from '@playwright/test'
import { stubSignedOutSession } from '../../support/session'
import { createBlankFromDrafts, openGuestEditor } from './helpers'

/**
 * v0.4.6 — the first page is the demo CV, but every field still holding the
 * demo's own words is drawn as a placeholder: pale, selected on focus, and gone
 * after the first keystroke. Deleting a field leaves it empty (with the short
 * `Your name` hint), never the demo text again. "New blank" and imported files
 * keep normal text.
 */

const STAGE = '.stage'
const STAGE_DOC = '.stage .doc'
const DOC = '.print-root .doc'
const GUEST_DB = 'cvbuilder.cv.guest'

function nameField(page: Page) {
  return page.locator('#personal-name')
}

function previewName(page: Page) {
  return page.locator(`${STAGE_DOC} .doc-name`).first()
}

async function blur(element: Locator) {
  await element.evaluate((node) => (node as HTMLElement).blur())
}

/** What an empty inline-editable element draws from `data-placeholder`. */
function placeholderText(element: Locator) {
  return element.evaluate((node) => getComputedStyle(node, '::before').content)
}

/** The resolved colour of a CSS variable, without hard-coding a palette value. */
function cssColor(page: Page, variable: string) {
  return page.evaluate((name) => {
    const probe = document.createElement('span')
    probe.style.color = `var(${name})`
    document.body.appendChild(probe)
    const color = getComputedStyle(probe).color
    probe.remove()
    return color
  }, variable)
}

async function readStoredState(page: Page) {
  return page.evaluate(async (name) => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(name)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    return new Promise<Record<string, unknown> | undefined>((resolve, reject) => {
      const transaction = database.transaction('state', 'readonly')
      const request = transaction.objectStore('state').get('active')
      request.onsuccess = () => resolve(request.result as Record<string, unknown> | undefined)
      request.onerror = () => reject(request.error)
    })
  }, GUEST_DB)
}

async function writeStoredState(page: Page, state: Record<string, unknown>) {
  return page.evaluate(
    async ({ name, payload }) => {
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(name)
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction('state', 'readwrite')
        transaction.objectStore('state').put(payload, 'active')
        transaction.oncomplete = () => resolve()
        transaction.onerror = () => reject(transaction.error)
      })
    },
    { name: GUEST_DB, payload: state },
  )
}

/** The v0.4.5 blank frame, exactly as that build stored it. */
function pristineBlankResume() {
  const emptyItem = (id: string) => ({
    id,
    visible: true,
    title: '',
    subtitle: '',
    location: '',
    startDate: '',
    endDate: '',
    current: false,
    url: '',
    description: '',
    skills: [],
  })
  return {
    personal: {
      fullName: '',
      headline: '',
      email: '',
      phone: '',
      location: '',
      website: '',
      linkedin: '',
      github: '',
      links: [],
      photo: null,
      photoShape: 'circle',
      photoPosition: 50,
      photoVisible: true,
    },
    sections: [
      {
        id: 'sec_summary',
        type: 'summary',
        title: 'Professional Summary',
        visible: true,
        content: '',
        density: 1,
        items: [],
        skeleton: true,
      },
      {
        id: 'sec_experience',
        type: 'experience',
        title: 'Work Experience',
        visible: true,
        content: '',
        density: 1,
        items: [emptyItem('blank-exp')],
        skeleton: true,
      },
      {
        id: 'sec_education',
        type: 'education',
        title: 'Education',
        visible: true,
        content: '',
        density: 1,
        items: [emptyItem('blank-edu')],
        skeleton: true,
      },
      {
        id: 'sec_skills',
        type: 'skills',
        title: 'Skills',
        visible: true,
        content: '',
        density: 1,
        items: [emptyItem('blank-skills')],
        skeleton: true,
      },
    ],
  }
}

/** An imported file that happens to carry the demo name and inbox. */
const IMPORTED = {
  app: 'cv-builder',
  schemaVersion: 1,
  personal: {
    fullName: 'Elena Marchetti',
    headline: 'Senior Product Engineer',
    email: 'elena.marchetti@hey.com',
    phone: '+31 6 2481 9047',
    location: 'Amsterdam, Netherlands',
    website: 'elenam.io',
    linkedin: 'linkedin.com/in/elenamarchetti',
    github: 'github.com/elenamarchetti',
    photo: null,
    photoShape: 'circle',
    photoPosition: 50,
    photoVisible: true,
  },
  sections: [
    {
      id: 'sec_summary',
      type: 'summary',
      title: 'Professional Summary',
      visible: true,
      content: '<p>Imported summary, not the demo document.</p>',
      density: 1,
      items: [],
    },
  ],
  theme: {},
}

test.describe('v0.4.6 — the default CV is the demo, shown as placeholders', () => {
  test('a first visit opens the demo content, pale as a placeholder', async ({ page }) => {
    await openGuestEditor(page)

    const input = nameField(page)
    await expect(input).toHaveValue('Elena Marchetti')
    await expect(input).toHaveAttribute('data-demo-field', 'true')
    expect(await input.evaluate((node) => getComputedStyle(node).color)).toBe(
      await cssColor(page, '--ink-3'),
    )

    const name = previewName(page)
    await expect(name).toHaveText('Elena Marchetti')
    await expect(name).toHaveAttribute('data-demo-field', 'true')
    const nameColor = await name.evaluate((node) => getComputedStyle(node).color)
    const normalColor = await page
      .locator(STAGE_DOC)
      .first()
      .evaluate((node) => getComputedStyle(node).color)
    expect(nameColor).not.toBe(normalColor)

    // The rest of the demo is present, not an empty frame.
    await expect(page.locator(`${STAGE_DOC} .doc-h2`).first()).toBeVisible()
    await expect(page.locator(STAGE)).toContainText('Northwind Labs')
  })

  test('typing once in the name field replaces the whole demo name', async ({ page }) => {
    await openGuestEditor(page)
    const input = nameField(page)

    await input.click()
    // The focus handler selects the demo value on the next tick.
    await page.waitForTimeout(120)
    await page.keyboard.press('Backspace')
    await expect(input).toHaveValue('')

    await page.keyboard.type('Ada Lovelace')
    await expect(input).toHaveValue('Ada Lovelace')
    await expect(previewName(page)).toHaveText('Ada Lovelace')

    await expect(input).not.toHaveAttribute('data-demo-field', 'true')
    await expect(previewName(page)).not.toHaveAttribute('data-demo-field', 'true')
  })

  test('typing in the preview replaces the demo name without deleting it first', async ({ page }) => {
    await openGuestEditor(page)
    const name = previewName(page)

    await name.click()
    await page.waitForTimeout(120)
    await page.keyboard.type('Grace Hopper')
    await blur(name)

    await expect(name).toHaveText('Grace Hopper')
    await expect(name).not.toHaveAttribute('data-demo-field', 'true')
    await expect(nameField(page)).toHaveValue('Grace Hopper')
  })

  test('deleting the name leaves it empty and the hint returns', async ({ page }) => {
    await openGuestEditor(page)
    const input = nameField(page)

    await input.click()
    await page.waitForTimeout(120)
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.press('Backspace')
    await expect(input).toHaveValue('')
    await expect(input).toHaveAttribute('placeholder', 'Your full name')

    // The deletion is a real edit, so the demo name never comes back — before
    // or after a reload.
    const name = previewName(page)
    await blur(name)
    await expect(name).toHaveText('')
    expect(await placeholderText(name)).toContain('Your name')

    await expect
      .poll(async () => {
        const stored = await readStoredState(page)
        const versions = (stored?.versions as Array<Record<string, unknown>> | undefined) ?? []
        const active = versions.find((version) => version.id === stored?.activeVersionId)
        const data = active?.data as { personal?: { fullName?: string } } | undefined
        return data?.personal?.fullName
      })
      .toBe('')

    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.locator(STAGE)).toBeVisible({ timeout: 60_000 })
    await expect(nameField(page)).toHaveValue('')
    await expect(previewName(page)).toHaveText('')
  })

  test('editing one field leaves the rest of the demo pale', async ({ page }) => {
    await openGuestEditor(page)

    await nameField(page).click()
    await page.waitForTimeout(120)
    await page.keyboard.type('Ada Lovelace')
    await expect(nameField(page)).toHaveValue('Ada Lovelace')

    await expect(page.locator('#personal-headline')).toHaveAttribute('data-demo-field', 'true')
    await expect(page.locator(`${STAGE_DOC} .doc-org`).first()).toHaveAttribute(
      'data-demo-field',
      'true',
    )
    await expect(page.locator(`${STAGE_DOC} .doc-summary`).first()).toHaveAttribute(
      'data-demo-field',
      'true',
    )
  })

  test('a workspace still on the v0.4.5 blank frame is upgraded to the demo', async ({
    page,
    context,
  }) => {
    await openGuestEditor(page)

    // Let the first page finish its own boot write before replacing the record.
    await expect.poll(async () => Boolean((await readStoredState(page))?.versions)).toBe(true)
    await writeStoredState(page, {
      version: 1,
      seed: 2,
      activeVersionId: 'ver_blank',
      versions: [
        {
          id: 'ver_blank',
          name: 'My Resume',
          updatedAt: Date.now(),
          origin: 'blank',
          theme: {},
          data: pristineBlankResume(),
        },
      ],
    })

    const next = await context.newPage()
    await stubSignedOutSession(next)
    await next.goto('/app', { waitUntil: 'domcontentloaded' })
    await expect(next.locator(STAGE)).toBeVisible({ timeout: 60_000 })

    await expect(next.locator('#personal-name')).toHaveValue('Elena Marchetti')
    await expect(next.locator('#personal-name')).toHaveAttribute('data-demo-field', 'true')
    await expect(next.locator(`${STAGE_DOC} .doc-name`).first()).toHaveText('Elena Marchetti')
    await next.close()
  })

  test('a demo copy whose name was already replaced keeps its other fields pale', async ({
    page,
    context,
  }) => {
    await openGuestEditor(page)

    // A draft seeded before v0.4.6 has no `origin`: the demo's own entry ids are
    // what still identify it after the person typed their own name.
    const stored = await readStoredState(page)
    if (!stored) throw new Error('no stored state')
    const versions = stored.versions as Array<Record<string, unknown>>
    const active = versions.find((version) => version.id === stored.activeVersionId)
    if (!active) throw new Error('no active version')
    const data = active.data as { personal: Record<string, unknown> }
    data.personal.fullName = 'Ada Lovelace'
    delete active.origin
    await writeStoredState(page, stored)

    const next = await context.newPage()
    await stubSignedOutSession(next)
    await next.goto('/app', { waitUntil: 'domcontentloaded' })
    await expect(next.locator(STAGE)).toBeVisible({ timeout: 60_000 })

    await expect(next.locator('#personal-name')).toHaveValue('Ada Lovelace')
    await expect(next.locator('#personal-name')).not.toHaveAttribute('data-demo-field', 'true')
    await expect(next.locator('#personal-headline')).toHaveAttribute('data-demo-field', 'true')
    await expect(next.locator(`${STAGE_DOC} .doc-role`).first()).toHaveAttribute(
      'data-demo-field',
      'true',
    )
    await next.close()
  })

  test('a New blank draft and an imported file keep normal text', async ({ page }) => {
    await openGuestEditor(page)

    await createBlankFromDrafts(page)
    await expect(nameField(page)).toHaveValue('')
    await expect(nameField(page)).not.toHaveAttribute('data-demo-field', 'true')
    await expect(previewName(page)).not.toHaveAttribute('data-demo-field', 'true')

    await page.getByRole('button', { name: 'Upload PDF' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.locator('#cv-file').setInputFiles({
      name: 'imported-demo-name.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(IMPORTED)),
    })

    const dialog = page.getByRole('dialog')
    await expect(dialog.getByText('Elena Marchetti', { exact: false }).first()).toBeVisible({
      timeout: 20_000,
    })
    await dialog
      .getByRole('button', { name: /Open draft & continue|Import & save draft/ })
      .click()
    await expect(dialog).toBeHidden()

    // Same name and inbox as the demo, but it came from a file: no pale marks.
    await expect(nameField(page)).toHaveValue('Elena Marchetti')
    await expect(nameField(page)).not.toHaveAttribute('data-demo-field', 'true')
    await expect(page.locator(`${DOC} .doc-name`)).toHaveText('Elena Marchetti')
    await expect(page.locator(`${DOC} .doc-name`)).not.toHaveAttribute('data-demo-field', 'true')
  })
})
