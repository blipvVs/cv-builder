import { expect, test } from '@playwright/test'
import { attachConsoleGuard } from '../support/console-guard'
import { stubSignedInSession } from '../support/session'
import { addSampleDraft } from './v04/helpers'

/**
 * Language switching, end to end.
 *
 * These tests pin the contract from the product request: the first visit
 * follows the browser language, a manual choice changes the visible copy on
 * the same URL and survives a reload. The default project locale stays en-US,
 * so every other spec keeps asserting English.
 */

test('the first visit follows a Japanese browser', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'languages', { get: () => ['ja-JP'] })
  })
  await page.goto('/')

  await expect(page.locator('html')).toHaveAttribute('lang', 'ja')
  await expect(page.locator('.site-nav').getByRole('link', { name: '機能' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('ブラウザー')
})

test('a manual choice changes the copy and survives a reload', async ({ page }) => {
  const guard = await attachConsoleGuard(page)
  await page.goto('/')

  await expect(page.locator('.site-nav').getByRole('link', { name: 'Features' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')

  await page.getByRole('button', { name: 'Language' }).click()
  await page.getByRole('menuitem', { name: '日本語' }).click()

  await expect(page.locator('html')).toHaveAttribute('lang', 'ja')
  await expect(page.locator('.site-nav').getByRole('link', { name: '機能' })).toBeVisible()
  await expect(page.locator('.site-nav').getByRole('link', { name: 'テンプレート' })).toBeVisible()

  // The current language is announced, not only marked with a tick glyph.
  await page.getByRole('button', { name: '言語' }).click()
  await expect(page.getByRole('menuitem', { name: '日本語' })).toHaveAttribute(
    'aria-current',
    'true',
  )
  await expect(page.getByRole('menuitem', { name: 'English' })).not.toHaveAttribute(
    'aria-current',
    'true',
  )
  await page.keyboard.press('Escape')

  await page.reload()

  await expect(page.locator('html')).toHaveAttribute('lang', 'ja')
  await expect(page.locator('.site-nav').getByRole('link', { name: '機能' })).toBeVisible()
  await guard.assertClean('language switch + reload')
})

test('the editor top bar switches language too', async ({ page }) => {
  await stubSignedInSession(page)
  const guard = await attachConsoleGuard(page)
  await page.goto('/app')

  await expect(page.getByRole('button', { name: 'Design', exact: true })).toBeVisible()
  // v0.4.5 seeds the blank frame, so the dated demo content this check reads
  // has to be added from Drafts & resumes first.
  await addSampleDraft(page)

  await page.getByRole('button', { name: 'Language', exact: true }).click()
  await page.getByRole('menuitem', { name: '简体中文' }).click()

  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans')
  await expect(page.getByRole('button', { name: '设计', exact: true })).toBeVisible()
  // Dates inside the document follow the interface language too, so a Chinese
  // reader never gets `Mar 2022 — 現在`.
  await expect(page.locator('.stage')).toContainText('2022年3月')
  await guard.assertClean('editor language switch')
})
