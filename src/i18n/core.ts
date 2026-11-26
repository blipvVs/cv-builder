import { en, type MessageKey } from './locales/en'
export type { MessageKey } from './locales/en'
import { ja } from './locales/ja'
import { ko } from './locales/ko'
import { zhTW } from './locales/zh-TW'
import { zhCN } from './locales/zh-CN'

export type Locale = 'en' | 'ja' | 'ko' | 'zh-TW' | 'zh-CN'

/** Locales in the order the switcher lists them: English first, then the
 *  language's own endonym, which is what a reader looks for. */
export const LOCALES: readonly Locale[] = ['en', 'ja', 'ko', 'zh-TW', 'zh-CN']

/** BCP 47 tags for `<html lang>` and Intl formatters. */
export const HTML_LANG: Record<Locale, string> = {
  en: 'en',
  ja: 'ja',
  ko: 'ko',
  'zh-TW': 'zh-Hant',
  'zh-CN': 'zh-Hans',
}

export const LOCALE_STORAGE_KEY = 'cvbuilder.locale.v1'

export type Dict = Record<MessageKey, string>

const DICTIONARIES: Record<Locale, Dict> = {
  en,
  ja,
  ko,
  'zh-TW': zhTW,
  'zh-CN': zhCN,
}

/**
 * Map a browser language tag to one of the five supported locales.
 *
 * Explicit script or region subtags win; a bare `zh` is treated as Traditional
 * Chinese because that is the operator's own market. Unknown languages fall
 * through to English so a visitor always gets a readable page.
 */
export function matchLocale(tag: string): Locale | null {
  const value = tag.toLowerCase()
  if (value.startsWith('zh-hant') || ['zh-tw', 'zh-hk', 'zh-mo'].includes(value)) return 'zh-TW'
  if (value.startsWith('zh-hans') || ['zh-cn', 'zh-sg'].includes(value)) return 'zh-CN'
  if (value === 'zh') return 'zh-TW'
  if (value === 'ja' || value.startsWith('ja-')) return 'ja'
  if (value === 'ko' || value.startsWith('ko-')) return 'ko'
  if (value === 'en' || value.startsWith('en-')) return 'en'
  return null
}

/** First supported language from `navigator.languages`, else English. */
export function detectLocale(languages?: readonly string[]): Locale {
  const list =
    languages ??
    (typeof navigator === 'undefined'
      ? []
      : (navigator.languages?.length ? navigator.languages : [navigator.language]))
  for (const tag of list) {
    if (!tag) continue
    const match = matchLocale(tag)
    if (match) return match
  }
  return 'en'
}

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value)
}

export function readStoredLocale(): Locale | null {
  if (typeof window === 'undefined') return null
  try {
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY)
    return isLocale(stored) ? stored : null
  } catch {
    return null
  }
}

function initialLocale(): Locale {
  return readStoredLocale() ?? detectLocale()
}

/**
 * The current locale for plain modules (date formatting, relative time). The
 * React provider keeps this in sync; reading it at call time means a format
 * helper never needs a hook.
 */
let activeLocale: Locale | null = null

export function getLocale(): Locale {
  if (!activeLocale) activeLocale = initialLocale()
  return activeLocale
}

export function setActiveLocale(locale: Locale) {
  activeLocale = locale
  if (typeof document !== 'undefined') document.documentElement.lang = HTML_LANG[locale]
}

type Vars = Record<string, string | number>

function interpolate(template: string, vars?: Vars): string {
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  )
}

/**
 * Translate one key in a given locale.
 *
 * Every locale is typed against the English dictionary, so a missing key is a
 * compile error, not a page in the wrong language. The runtime guard below is
 * only for a mistake that escapes the types (an object index from a URL, say):
 * it says so in development and shows the key — never English in a locale that
 * is not English, because that would hide the gap from the reader and from us.
 */
export function translate(locale: Locale, key: MessageKey, vars?: Vars): string {
  const dict: Partial<Dict> = DICTIONARIES[locale] ?? en
  if (!(key in dict) || dict[key] === undefined) {
    if (typeof console !== 'undefined') {
      console.warn(`[i18n] missing message "${key}" for locale "${locale}"`)
    }
    return key
  }
  return interpolate(dict[key], vars)
}

export type Translator = (key: MessageKey, vars?: Vars) => string

export function translatorFor(locale: Locale): Translator {
  return (key, vars) => translate(locale, key, vars)
}
