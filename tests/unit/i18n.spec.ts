import { expect, test } from '@playwright/test'
import {
  LOCALES,
  detectLocale,
  matchLocale,
  translate,
  type Locale,
  type MessageKey,
} from '../../src/i18n/core'
import { en } from '../../src/i18n/locales/en'
import { ja } from '../../src/i18n/locales/ja'
import { ko } from '../../src/i18n/locales/ko'
import { zhTW } from '../../src/i18n/locales/zh-TW'
import { zhCN } from '../../src/i18n/locales/zh-CN'

/**
 * The language a first-time visitor gets decides what the whole site reads
 * like, and the five dictionaries must stay in step: a missing key is caught by
 * `tsc`, and this file spells out the mapping the product promised.
 */

test.describe('browser language mapping', () => {
  test('Traditional Chinese regions map to zh-TW', () => {
    for (const tag of ['zh-Hant', 'zh-Hant-HK', 'zh-TW', 'zh-HK', 'zh-MO']) {
      expect(matchLocale(tag), tag).toBe('zh-TW')
    }
  })

  test('Simplified Chinese regions map to zh-CN', () => {
    for (const tag of ['zh-Hans', 'zh-Hans-CN', 'zh-CN', 'zh-SG']) {
      expect(matchLocale(tag), tag).toBe('zh-CN')
    }
  })

  test('a bare zh tag defaults to Traditional Chinese', () => {
    expect(matchLocale('zh')).toBe('zh-TW')
  })

  test('Japanese and Korean map to their locale', () => {
    expect(matchLocale('ja')).toBe('ja')
    expect(matchLocale('ja-JP')).toBe('ja')
    expect(matchLocale('ko')).toBe('ko')
    expect(matchLocale('ko-KR')).toBe('ko')
  })

  test('unknown languages are not matched', () => {
    expect(matchLocale('fr-FR')).toBeNull()
    expect(matchLocale('de')).toBeNull()
    expect(matchLocale('')).toBeNull()
  })
})

test.describe('detectLocale', () => {
  test('the first supported language wins', () => {
    expect(detectLocale(['fr-FR', 'ja-JP', 'en-US'])).toBe('ja')
    expect(detectLocale(['de-DE', 'zh-Hant-TW'])).toBe('zh-TW')
  })

  test('nothing supported falls back to English', () => {
    expect(detectLocale([])).toBe('en')
    expect(detectLocale(['fr-FR', 'de-DE'])).toBe('en')
  })
})

const DICTIONARIES: Record<Locale, Record<string, string>> = {
  en,
  ja,
  ko,
  'zh-TW': zhTW,
  'zh-CN': zhCN,
}

const placeholders = (value: string) =>
  [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort()

test.describe('dictionaries', () => {
  test('all five locales carry exactly the English keys', () => {
    const keys = Object.keys(en).sort()
    const dictionaries = DICTIONARIES
    expect(Object.keys(dictionaries)).toEqual([...LOCALES])
    for (const locale of LOCALES) {
      expect(Object.keys(dictionaries[locale]).sort(), locale).toEqual(keys)
      for (const key of keys) {
        expect(dictionaries[locale][key]?.trim(), `${locale} ${key}`).not.toBe('')
      }
    }
  })

  test('every locale uses the same placeholders as English', () => {
    for (const locale of LOCALES) {
      for (const key of Object.keys(en) as MessageKey[]) {
        expect(placeholders(DICTIONARIES[locale][key]), `${locale} ${key}`).toEqual(
          placeholders(en[key]),
        )
      }
    }
  })

  test('a key that escapes the types shows the key, never English', () => {
    const missing = 'not.a.real.key' as MessageKey
    expect(translate('ja', missing)).toBe('not.a.real.key')
    expect(translate('zh-TW', missing)).toBe('not.a.real.key')
  })

  test('interpolation keeps the value and both languages differ', () => {
    const japanese = translate('ja', 'topbar.manageVersions', { name: 'テスト' })
    expect(japanese).toContain('テスト')
    expect(japanese).not.toBe(translate('en', 'topbar.manageVersions', { name: 'テスト' }))
  })
})

test.describe('the reset dialog describes what actually comes back', () => {
  // v0.4.7: clearing data lands on the sample shown as placeholder text, so the
  // old "an empty CV comes back" wording was wrong in every language.
  const emptyWording = [/empty CV/i, /空履歷/, /空简历/, /空の履歴書/, /빈 이력서/]

  test('no locale promises an empty CV', () => {
    for (const locale of LOCALES) {
      const body = DICTIONARIES[locale]['storage.resetBody']
      for (const pattern of emptyWording) {
        expect(body, `${locale}: ${body}`).not.toMatch(pattern)
      }
    }
  })

  test('every locale says the sample comes back as placeholder text', () => {
    const hints: Record<Locale, string> = {
      en: 'placeholder',
      'zh-TW': '提示文字',
      'zh-CN': '提示文字',
      ja: 'ヒント',
      ko: '안내 문구',
    }
    for (const locale of LOCALES) {
      expect(DICTIONARIES[locale]['storage.resetBody'], locale).toContain(hints[locale])
    }
  })
})
