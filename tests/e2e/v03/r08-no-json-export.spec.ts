import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { stubSignedInSession } from '../../support/session'
import { openDrafts, openEditor, pendingV03 } from './helpers'

/**
 * Requirement 8 — no "Export JSON" in the interface.
 *
 * A CV is not a developer artefact for the person using it. The one exception
 * the owner allowed is the rescue copy offered when the browser cannot store
 * the draft: that button is called a backup file and stays out of the way.
 *
 * The words are checked in all five locales, because removing the English
 * string only would leave the button in four other languages.
 */

const LOCALES = ['en', 'zh-TW', 'zh-CN', 'ja', 'ko'] as const

test.describe('requirement 8 — JSON is not a user-facing word', () => {
  test('the drafts dialog has no JSON export in any language', async ({ page }) => {
    pendingV03('#8')
    await stubSignedInSession(page)

    for (const locale of LOCALES) {
      await page.addInitScript((value) => {
        window.localStorage.setItem('cvbuilder.locale.v1', value)
      }, locale)
      // `openEditor` waits for the English aria-label; the stage class is the
      // same landmark in every locale, so the five-locale loop can use it.
      await page.goto('/app', { waitUntil: 'domcontentloaded' })
      await expect(page.locator('.stage')).toBeVisible({ timeout: 60_000 })
      const dialog = await openDrafts(page)

      await expect(
        dialog.getByTestId('backup-download'),
        `${locale}: no backup download entry in the drafts dialog`,
      ).toBeVisible()
      expect(
        await dialog.innerText(),
        `${locale}: the drafts dialog still offers JSON`,
      ).not.toMatch(/json/i)
      await expect(
        dialog.getByRole('button', { name: /json/i }),
        `${locale}: a JSON button survives in the drafts dialog`,
      ).toHaveCount(0)
      await page.keyboard.press('Escape')
    }
  })

  test('the drafts dialog downloads the open CV as a backup file', async ({ page }) => {
    await stubSignedInSession(page)
    await openEditor(page)
    const dialog = await openDrafts(page)
    const button = dialog.getByTestId('backup-download')
    const label = ((await button.textContent()) ?? '').trim()
    expect(label, 'the backup button must not say JSON').not.toMatch(/json/i)

    const downloadPromise = page.waitForEvent('download')
    await button.click()
    const download = await downloadPromise
    const path = await download.path()
    expect(path).toBeTruthy()
    const parsed = JSON.parse(readFileSync(path as string, 'utf8')) as { app?: string }
    expect(parsed.app).toBe('cv-builder')
    expect(download.suggestedFilename()).toMatch(/\.json$/)
  })

  test('the rescue copy is a "backup file" and still downloads real data', async ({ page }) => {
    await stubSignedInSession(page)
    await page.goto('/app', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('[aria-label="Resume preview"]')).toBeVisible({ timeout: 60_000 })

    const notice = page.locator('.storage-notice')
    await expect(notice, 'the local-first notice disappeared').toBeVisible()

    const rescue = notice.getByRole('button').first()
    const label = ((await rescue.textContent()) ?? '').trim()
    expect(label, 'the rescue button must not say JSON').not.toMatch(/json/i)
    expect(label).toMatch(/backup|備份|备份|バックアップ|백업/i)

    const downloadPromise = page.waitForEvent('download')
    await rescue.click()
    const download = await downloadPromise
    const path = await download.path()
    expect(path, 'the browser produced no file').toBeTruthy()
    const parsed = JSON.parse(readFileSync(path as string, 'utf8')) as { app?: string }
    expect(parsed.app, 'the backup is not a cv-builder document').toBe('cv-builder')
  })
})
