import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  LOCALE_STORAGE_KEY,
  LOCALES,
  detectLocale,
  getLocale,
  readStoredLocale,
  setActiveLocale,
  translatorFor,
  type Locale,
  type MessageKey,
  type Translator,
} from './core'

interface LocaleContextValue {
  locale: Locale
  setLocale: (locale: Locale) => void
  t: Translator
}

const LocaleContext = createContext<LocaleContextValue | null>(null)

/** `useLayoutEffect` does not exist in a build-time Node render; the effect is
 *  only there to tag the document, so `useEffect` is the safe fallback and
 *  React stops warning that it "does nothing on the server". */
const useIsomorphicLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect

/**
 * Owns the reader's language. The initial value is the stored choice, else the
 * first browser language we support, else English. Every mount re-applies
 * `<html lang>` so a direct load on any route is tagged correctly.
 */
export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => readStoredLocale() ?? getLocale())
  // A detected language is applied but not stored: only an explicit choice is
  // remembered, so a later browser-language change still takes effect for
  // someone who never picked one.
  const chosenByHand = useRef(readStoredLocale() !== null)

  // Layout effect, not effect: the first paint for a Japanese or Chinese
  // reader is already in that language, so `<html lang>` must be set before the
  // browser paints rather than one frame later.
  useIsomorphicLayoutEffect(() => {
    setActiveLocale(locale)
    if (!chosenByHand.current) return
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale)
    } catch {
      /* private mode: keep the in-memory choice */
    }
  }, [locale])

  const setLocale = useCallback((next: Locale) => {
    chosenByHand.current = true
    setLocaleState(next)
  }, [])

  const value = useMemo<LocaleContextValue>(
    () => ({ locale, setLocale, t: translatorFor(locale) }),
    [locale, setLocale],
  )

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
}

function useLocaleContext(): LocaleContextValue {
  const context = useContext(LocaleContext)
  if (context) return context
  // A component rendered outside the provider (a unit test, say) still works
  // and follows the same detected locale rather than throwing.
  const fallback = getLocale()
  return { locale: fallback, setLocale: () => {}, t: translatorFor(fallback) }
}

/** `t('key', { name: value })` for the active locale. */
export function useT(): Translator {
  return useLocaleContext().t
}

/** Locale, translator and setter when a component needs all three. */
export function useLocale(): LocaleContextValue {
  return useLocaleContext()
}

export { LOCALES, detectLocale }
export type { Locale, MessageKey, Translator }
