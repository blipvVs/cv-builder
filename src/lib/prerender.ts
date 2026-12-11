import { isEditorPath } from '@/lib/accessGate'

/**
 * Decides whether the document in `#root` can be hydrated instead of thrown
 * away and rendered again.
 *
 * `scripts/prerender.mjs` writes the public pages as complete English HTML and
 * marks the container with `data-prerendered="/privacy"` (the route it
 * rendered). `main.tsx` may only hydrate when that markup actually belongs to
 * the current URL, and when every input that changes the first client render
 * matches the one the build used:
 *
 *   - route: `/privacy` must get the file written for `/privacy`, not a landing
 *     page served through an SPA fallback
 *   - locale: the build renders English; a reader whose first supported
 *     language is Chinese, Japanese or Korean gets a different first render
 *   - theme: the build pins light; a dark preference changes the header icon
 *
 * A mismatch is not an error, it only means "render fresh": React would log a
 * hydration mismatch and re-render the tree anyway, and this avoids the noise.
 *
 * The two localStorage keys mirror `LOCALE_STORAGE_KEY` in `src/i18n/core.ts`
 * and the persisted `name` in `src/store/useUiStore.ts`. They are written here
 * as literals because importing either module would pull the five message
 * dictionaries or the whole UI store into the boot chunk, which is exactly what
 * `main.tsx` keeps out of it.
 */
export const PRERENDERED_ATTRIBUTE = 'data-prerendered'

const LOCALE_KEY = 'cvbuilder.locale.v1'
const UI_KEY = 'cvbuilder.ui.v1'

type Theme = 'light' | 'dark'

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

/** The theme the UI store will hydrate with, without importing the store. */
function effectiveTheme(): Theme {
  const raw = readStorage(UI_KEY)
  if (raw) {
    try {
      const stored = (JSON.parse(raw) as { state?: { theme?: unknown } }).state?.theme
      if (stored === 'dark' || stored === 'light') return stored
    } catch {
      /* corrupt preference: fall back to the media query, like the store */
    }
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/** The first supported language decides, exactly like `detectLocale` in core. */
function documentIsEnglish(): boolean {
  const stored = readStorage(LOCALE_KEY)
  if (stored) return stored === 'en'
  const languages = navigator.languages?.length
    ? navigator.languages
    : [navigator.language]
  for (const tag of languages) {
    const value = (tag ?? '').toLowerCase()
    if (/^(?:zh|ja|ko)/.test(value)) return false
    if (value.startsWith('en')) return true
  }
  // No supported language: `detectLocale` falls through to English.
  return true
}

export function canHydratePrerendered(container: HTMLElement): boolean {
  const marker = container.getAttribute(PRERENDERED_ATTRIBUTE)
  if (!marker) return false

  const pathname = window.location.pathname.replace(/\/+$/, '') || '/'
  if (marker !== pathname || isEditorPath(pathname)) return false

  return documentIsEnglish() && effectiveTheme() === 'light'
}
