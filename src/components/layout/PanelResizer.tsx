import { useCallback } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { useUiStore } from '@/store/useUiStore'
import { useT } from '@/i18n'
import { clamp } from '@/lib/utils'

const MIN_WIDTH = 320
const MAX_WIDTH = 760
const DEFAULT_WIDTH = 468

function maxWidth() {
  if (typeof window === 'undefined') return MAX_WIDTH
  return Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, window.innerWidth - 360))
}

export function PanelResizer() {
  const t = useT()
  const width = useUiStore((state) => state.editorWidth)
  const setWidth = useUiStore((state) => state.setEditorWidth)

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return
      event.preventDefault()
      const startX = event.clientX
      const startWidth = width

      const onMove = (moveEvent: PointerEvent) => {
        setWidth(clamp(startWidth + moveEvent.clientX - startX, MIN_WIDTH, maxWidth()))
      }
      const onUp = () => {
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp)
        document.body.style.cursor = ''
        document.body.style.userSelect = ''
      }

      document.body.style.cursor = 'col-resize'
      document.body.style.userSelect = 'none'
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
    },
    [setWidth, width],
  )

  return (
    <div
      className="panel-resizer"
      role="separator"
      aria-orientation="vertical"
      aria-label={t('app.resizePanel')}
      aria-valuemin={MIN_WIDTH}
      aria-valuemax={MAX_WIDTH}
      aria-valuenow={Math.round(width)}
      tabIndex={0}
      title={t('app.resizePanelTitle')}
      onPointerDown={onPointerDown}
      onDoubleClick={() => setWidth(DEFAULT_WIDTH)}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault()
          const delta = event.key === 'ArrowLeft' ? -24 : 24
          setWidth(clamp(width + delta, MIN_WIDTH, maxWidth()))
        }
        if (event.key === 'Home') {
          event.preventDefault()
          setWidth(DEFAULT_WIDTH)
        }
      }}
    />
  )
}
