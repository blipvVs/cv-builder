import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import '@fontsource/roboto/400.css'
import '@fontsource/roboto/500.css'
import '@fontsource/roboto/700.css'
import '@fontsource/source-sans-3/400.css'
import '@fontsource/source-sans-3/600.css'
import '@fontsource/source-sans-3/700.css'
import '@fontsource/merriweather/400.css'
import '@fontsource/merriweather/700.css'
import '@fontsource/lora/400.css'
import '@fontsource/lora/600.css'
import '@fontsource/lora/700.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/500.css'
// CJK fallback, self-hosted (no CDN). The Latin faces above have no Han
// glyphs, so Chinese text falls back to a system font — and Chromium writes the
// PDF's ToUnicode map from that font's cmap, where 大/文/工/人 also alias the
// Kangxi radicals (U+2F24 …). An ATS reading the PDF then gets radicals instead
// of characters. Noto Sans TC's cmap has no radical aliases, so the text layer
// stays U+4E00–U+9FFF. Split into unicode-range subsets: a browser only
// downloads the files covering the characters actually on the page.
import '@fontsource-variable/noto-sans-tc'
// Serif companion for the Lora / Merriweather templates: same rationale, same
// unicode-range splitting. Han glyphs in a serif document no longer fall back
// to a sans face.
import '@fontsource-variable/noto-serif-tc'
import '@/index.css'
import { parseSessionHint, SESSION_HINT_KEY } from '@/lib/accessGate'
import { canHydratePrerendered } from '@/lib/prerender'
import { bootstrapStorage, type BootResult } from '@/lib/storage'
import { markSchemaCurrent, resolveBootScope, type StorageScope } from '@/lib/storageScope'

function readRawSessionHint(): string | null {
  try {
    return window.localStorage.getItem(SESSION_HINT_KEY)
  } catch {
    return null
  }
}

/**
 * A blocked IndexedDB must never fall back to the sample document: the
 * workspace may already hold drafts we simply cannot see, and the first
 * autosave would overwrite them with the sample. Show a blocking screen
 * instead — the store module is not imported, so nothing can write.
 */
async function renderStorageUnavailable(): Promise<void> {
  const container = document.getElementById('root')
  if (!container) return

  // Loaded only on this error path: the boot chunk stays free of the five
  // dictionaries for everyone whose storage works.
  const { getLocale, translate } = await import('@/i18n/core')
  const t = (key: 'storage.unavailableTitle' | 'storage.unavailableBody' | 'storage.unavailableRetry') =>
    translate(getLocale(), key)

  container.textContent = ''
  const page = document.createElement('div')
  page.className = 'auth-page'
  page.setAttribute('data-testid', 'storage-unavailable')

  const main = document.createElement('main')
  main.className = 'auth-main'
  const panel = document.createElement('section')
  panel.className = 'auth-panel'
  panel.setAttribute('role', 'alert')

  const title = document.createElement('h1')
  title.textContent = t('storage.unavailableTitle')
  const body = document.createElement('p')
  body.className = 'auth-lead'
  body.textContent = t('storage.unavailableBody')

  const retry = document.createElement('button')
  retry.type = 'button'
  retry.className = 'site-btn site-btn--primary'
  retry.textContent = t('storage.unavailableRetry')
  retry.addEventListener('click', () => window.location.reload())

  panel.append(title, body, retry)
  main.append(panel)
  page.append(main)
  container.append(page)
}

/** The workspace this boot belongs to. Chosen from the session hint only; the
 *  server's answer can arrive after the store has hydrated, and switching a
 *  loaded store to another database is exactly what must not happen. */
function bootScope(): StorageScope {
  return resolveBootScope(parseSessionHint(readRawSessionHint())).scope
}

/**
 * The store module hydrates synchronously from a preloaded snapshot, so the
 * IndexedDB read must finish before the editor chunk is imported.
 */
async function start() {
  const scope = bootScope()
  let boot: BootResult
  try {
    boot = await bootstrapStorage(scope)
  } catch (error) {
    console.warn('Local storage bootstrap failed; refusing to start on a blank workspace.', error)
    boot = { status: 'unavailable', scope }
  }

  if (boot.status === 'unavailable') {
    await renderStorageUnavailable()
    return
  }

  // A legacy source that could not be copied must be retried on the next load,
  // so the marker only moves forward once the target database is trustworthy.
  if (boot.backend !== 'legacy') markSchemaCurrent()

  try {
    const { Root } = await import('@/Root')
    const container = document.getElementById('root')
    if (!container) throw new Error('Root element is missing.')

    const tree = (
      <StrictMode>
        <Root />
      </StrictMode>
    )

    // The public pages are built as complete HTML (scripts/prerender.mjs). When
    // this document is that markup for this URL, hydration reuses it instead of
    // wiping it; every other case — the editor, a deep link through the SPA
    // fallback, another locale or a dark preference — renders fresh, exactly as
    // before. See src/lib/prerender.ts.
    if (canHydratePrerendered(container)) hydrateRoot(container, tree)
    else createRoot(container).render(tree)

    if (import.meta.env.PROD && 'serviceWorker' in navigator) {
      // `start()` awaits storage + a dynamic import, so on a fast load the
      // `load` event can already have fired by the time this line runs; a bare
      // addEventListener would then never register anything. Check readyState
      // so the PWA shell exists on every load.
      const register = () => {
        void navigator.serviceWorker.register('/sw.js').catch((error) => {
          console.warn('Service worker registration failed', error)
        })
      }
      if (document.readyState === 'complete') register()
      else window.addEventListener('load', register, { once: true })
    }
  } catch (error) {
    console.error('Could not start cv-builder', error)
    const container = document.getElementById('root')
    if (container) {
      container.innerHTML =
        '<div class="boot-screen"><strong>cv-builder could not start.</strong><span>Reload the page. If the problem continues, your browser may be blocking local storage.</span></div>'
    }
  }
}

void start()
