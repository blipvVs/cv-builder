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
      window.addEventListener('load', () => {
        void navigator.serviceWorker.register('/sw.js').catch((error) => {
          console.warn('Service worker registration failed', error)
        })
      })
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
