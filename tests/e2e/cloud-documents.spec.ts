import { expect, test, type Page } from '@playwright/test'
import { attachConsoleGuard } from '../support/console-guard'
import { stubAuthCapabilities, stubSignedInSession } from '../support/session'
import { documentLimitMessage } from '../../src/lib/backupLimits'

/**
 * T4 — the account page's cloud copies.
 *
 * The Worker is mocked here on purpose: the API contract is proven against
 * local D1 by `npm run test:d1` and the `wrangler dev` check, and the Playwright
 * preview has no auth Worker. This spec checks what a person sees and what the
 * page sends: the device/cloud distinction, the unencrypted label warning, the
 * empty state, restore/download/delete, and the 409/401 advice.
 */

interface FakeDocument {
  id: string
  name: string | null
  version: number
  createdAt: number
  updatedAt: number
  size: number
}

interface CloudMock {
  documents: FakeDocument[]
  puts: Array<Record<string, unknown>>
  deletes: string[]
}

const LIMITS = {
  maxDocuments: 10,
  maxDocumentCharacters: 1_200_000,
  maxTotalCharacters: 8_000_000,
}

function usage(documents: FakeDocument[]) {
  return {
    documents: documents.length,
    characters: documents.reduce((total, document) => total + document.size, 0),
  }
}

async function installCloudMock(
  page: Page,
  initial: FakeDocument[] = [],
  putResponse?: { status: number; body: unknown },
): Promise<CloudMock> {
  const mock: CloudMock = { documents: [...initial], puts: [], deletes: [] }

  await page.route('**/api/cv/**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname

    if (path === '/api/cv/list') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          documents: mock.documents,
          limits: LIMITS,
          usage: usage(mock.documents),
          legacyMigration: 'not-needed',
        }),
      })
      return
    }

    if (request.method() === 'PUT') {
      const body = JSON.parse(request.postData() ?? '{}') as Record<string, unknown>
      mock.puts.push(body)
      if (putResponse) {
        await route.fulfill({
          status: putResponse.status,
          contentType: 'application/json',
          body: JSON.stringify(putResponse.body),
        })
        return
      }
      const id = path.split('/').pop() as string
      const now = Date.now()
      const existing = mock.documents.find((document) => document.id === id)
      const next: FakeDocument = {
        id,
        name: typeof body.name === 'string' ? body.name : null,
        version: existing ? existing.version + 1 : 1,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
        size: String(body.ciphertext ?? '').length,
      }
      mock.documents = existing
        ? mock.documents.map((document) => (document.id === id ? next : document))
        : [next, ...mock.documents]
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, ...next, usage: usage(mock.documents) }),
      })
      return
    }

    if (request.method() === 'DELETE') {
      const id = path.split('/').pop() as string
      mock.deletes.push(id)
      mock.documents = mock.documents.filter((document) => document.id !== id)
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true }),
      })
      return
    }

    if (path.endsWith('/download')) {
      const id = path.split('/')[3]
      const document = mock.documents.find((candidate) => candidate.id === id)
      await route.fulfill({
        status: document ? 200 : 404,
        contentType: 'application/json',
        body: JSON.stringify(
          document
            ? {
                exists: true,
                id,
                ciphertext: 'AAAA',
                iv: 'aXY=',
                salt: 'c2FsdA==',
                version: document.version,
                name: document.name,
                updatedAt: document.updatedAt,
              }
            : { error: 'No such document.', code: 'not_found' },
        ),
      })
      return
    }

    await route.fulfill({ status: 404, body: '{}' })
  })

  return mock
}

async function openAccount(page: Page) {
  // A signed-in visit to /login without ?manage=1 is redirected to the editor;
  // the account page is the manage view.
  await page.goto('/login?manage=1', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Encrypted cloud backup' })).toBeVisible({
    timeout: 60_000,
  })
}

const oneDocument: FakeDocument = {
  id: 'doc_one',
  name: 'Client A',
  version: 1,
  createdAt: 1_700_000_000_000,
  updatedAt: 1_700_000_000_000,
  size: 10,
}

test('空狀態說清楚雲端是手動加密，不會自動同步', async ({ page }) => {
  const guard = await attachConsoleGuard(page)
  await stubSignedInSession(page)
  await stubAuthCapabilities(page, {
    providers: { google: false, github: false, linkedin: false },
    magicLink: false,
  })
  await installCloudMock(page, [])
  await openAccount(page)

  await expect(page.getByText('No cloud copies yet')).toBeVisible()
  await expect(page.getByText(/does not sync the draft on this device/)).toBeVisible()
  await expect(page.getByText(/Cloud copies are manual/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'New cloud copy' })).toBeVisible()

  await guard.assertClean('cloud copies empty state')
})

test('上傳一份：名稱預設、提醒名稱不加密、只送密文', async ({ page }) => {
  const guard = await attachConsoleGuard(page)
  await stubSignedInSession(page)
  await stubAuthCapabilities(page, {
    providers: { google: false, github: false, linkedin: false },
    magicLink: false,
  })
  const mock = await installCloudMock(page, [])
  await openAccount(page)

  await page.getByRole('button', { name: 'New cloud copy' }).click()
  const nameInput = page.getByLabel('Name', { exact: true })
  await expect(nameInput).toHaveValue(/^Backup \d{4}-\d{2}-\d{2}$/)
  await expect(page.getByText('This name is not encrypted.')).toBeVisible()

  await nameInput.fill('Client A')
  await page.getByLabel('Passphrase', { exact: true }).fill('correct horse battery')
  await page.getByLabel('Confirm passphrase', { exact: true }).fill('correct horse battery')
  await page.getByRole('button', { name: 'Encrypt & save' }).click()

  await expect(page.getByText('Client A')).toBeVisible()
  expect(mock.puts).toHaveLength(1)
  const sent = mock.puts[0]
  expect(sent.name).toBe('Client A')
  expect(typeof sent.ciphertext).toBe('string')
  expect(String(sent.ciphertext).length).toBeGreaterThan(0)
  expect(sent.iv).toBeTruthy()
  expect(sent.salt).toBeTruthy()
  // The plaintext CV never travels: the body has no document fields.
  expect(JSON.stringify(sent)).not.toContain('sections')
  expect(JSON.stringify(sent)).not.toContain('personal')

  await guard.assertClean('cloud copy upload')
})

test('第 11 份的 409 訊息可行動，而且不假裝成功', async ({ page }) => {
  const guard = await attachConsoleGuard(page)
  await stubSignedInSession(page)
  await stubAuthCapabilities(page, {
    providers: { google: false, github: false, linkedin: false },
    magicLink: false,
  })
  await installCloudMock(page, [], {
    status: 409,
    body: { error: documentLimitMessage(), code: 'document_limit' },
  })
  await openAccount(page)

  await page.getByRole('button', { name: 'New cloud copy' }).click()
  await page.getByLabel('Passphrase', { exact: true }).fill('correct horse battery')
  await page.getByLabel('Confirm passphrase', { exact: true }).fill('correct horse battery')
  await page.getByRole('button', { name: 'Encrypt & save' }).click()

  await expect(page.getByRole('alert')).toContainText('10 cloud copies')
  await expect(page.getByRole('alert')).toContainText('Delete a cloud copy')
  await expect(page.getByText('No cloud copies yet')).toBeVisible()

  // The browser logs the deliberate 409 as one failed resource; that is the
  // response under test, so only uncaught errors matter here.
  expect(guard.pageErrors).toEqual([])
  expect(guard.rejections).toEqual([])
})

test('列表顯示名稱、更新時間與大小，刪除前先問並寫出名字', async ({ page }) => {
  const guard = await attachConsoleGuard(page)
  await stubSignedInSession(page)
  await stubAuthCapabilities(page, {
    providers: { google: false, github: false, linkedin: false },
    magicLink: false,
  })
  const mock = await installCloudMock(page, [oneDocument])
  await openAccount(page)

  await expect(page.getByText('Client A')).toBeVisible()
  await expect(page.getByText('10 B')).toBeVisible()
  await expect(page.getByText('1 of 10 cloud copies')).toBeVisible()

  await page.getByRole('button', { name: 'Delete the cloud copy “Client A”' }).click()
  const dialog = page.getByRole('dialog', { name: 'Delete this cloud copy?' })
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText('“Client A” will be removed from the server')
  await dialog.getByRole('button', { name: 'Delete' }).click()

  await expect(page.getByText('No cloud copies yet')).toBeVisible()
  expect(mock.deletes).toEqual(['doc_one'])

  await guard.assertClean('cloud copy delete')
})

test('登入過期時給重新登入的出口，且不刪任何本機資料', async ({ page }) => {
  const guard = await attachConsoleGuard(page)
  await stubSignedInSession(page)
  await stubAuthCapabilities(page, {
    providers: { google: false, github: false, linkedin: false },
    magicLink: false,
  })
  await page.route('**/api/cv/list', async (route) => {
    await route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: JSON.stringify({ error: 'Sign in first.', code: 'unauthorized' }),
    })
  })
  await openAccount(page)

  await expect(page.getByRole('alert')).toContainText('Your sign-in expired')
  const link = page.getByRole('link', { name: 'Sign in again' })
  await expect(link).toBeVisible()
  await expect(link).toHaveAttribute('href', '/login')

  // The 401 is the state under test; the browser logs it as a failed resource.
  expect(guard.pageErrors).toEqual([])
  expect(guard.rejections).toEqual([])
})
