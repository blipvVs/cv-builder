import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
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
import { bootstrapStorage } from '@/lib/storage'

/**
 * The store module hydrates synchronously from a preloaded snapshot, so the
 * IndexedDB read must finish before the editor chunk is imported.
 */
async function start() {
  try {
    await bootstrapStorage()
  } catch (error) {
    console.warn('Local storage bootstrap failed; starting with a fresh session.', error)
  }

  try {
    const { Root } = await import('@/Root')
    const container = document.getElementById('root')
    if (!container) throw new Error('Root element is missing.')

    createRoot(container).render(
      <StrictMode>
        <Root />
      </StrictMode>,
    )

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
