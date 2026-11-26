import { useEffect, useState } from 'react'
import { Bold, Check, Italic, Strikethrough, Underline } from 'lucide-react'
import { useT } from '@/i18n'

const FONT_SIZES = [
  { value: '0.85em', label: '85%' },
  { value: '1em', label: '100%' },
  { value: '1.1em', label: '110%' },
  { value: '1.25em', label: '125%' },
  { value: '1.5em', label: '150%' },
] as const

function applyFontSize(size: string) {
  const selection = window.getSelection()
  const active = document.activeElement
  if (!selection || selection.rangeCount === 0 || !(active instanceof HTMLElement)) return
  if (!active.classList.contains('inline-rich')) return

  const range = selection.getRangeAt(0)
  if (range.collapsed) {
    const node = selection.anchorNode
    const element = node instanceof HTMLElement ? node : node?.parentElement
    const block = element?.closest('p, li, div')
    if (block instanceof HTMLElement && active.contains(block)) block.style.fontSize = size
    return
  }

  const span = document.createElement('span')
  span.style.fontSize = size
  span.appendChild(range.extractContents())
  range.insertNode(span)
  selection.removeAllRanges()
  const next = document.createRange()
  next.selectNodeContents(span)
  selection.addRange(next)
}

export function InlineFormatBar() {
  const t = useT()
  const [visible, setVisible] = useState(false)
  const [active, setActive] = useState({
    bold: false,
    italic: false,
    underline: false,
    strike: false,
  })

  useEffect(() => {
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target
      if (target instanceof HTMLElement && target.classList.contains('inline-rich')) {
        setVisible(true)
      }
    }
    const onFocusOut = (event: FocusEvent) => {
      const target = event.target
      if (!(target instanceof HTMLElement) || !target.classList.contains('inline-rich')) return
      const next = event.relatedTarget
      if (!(next instanceof HTMLElement) || !next.closest('.inline-format-bar')) {
        setVisible(false)
      }
    }
    const sync = () => {
      const current = document.activeElement
      if (!(current instanceof HTMLElement) || !current.classList.contains('inline-rich')) return
      setActive({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        strike: document.queryCommandState('strikeThrough'),
      })
    }
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', onFocusOut)
    document.addEventListener('selectionchange', sync)
    return () => {
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', onFocusOut)
      document.removeEventListener('selectionchange', sync)
    }
  }, [])

  if (!visible) return null

  const command = (name: 'bold' | 'italic' | 'underline' | 'strikeThrough') => {
    document.execCommand(name)
  }

  return (
    <div
      className="inline-format-bar"
      role="toolbar"
      aria-label={t('inline.toolbar')}
      onMouseDown={(event) => event.preventDefault()}
    >
      <button
        type="button"
        className="icon-btn icon-btn--sm"
        data-active={active.bold}
        aria-label={t('rich.bold')}
        aria-pressed={active.bold}
        onClick={() => command('bold')}
      >
        <Bold size={12} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="icon-btn icon-btn--sm"
        data-active={active.italic}
        aria-label={t('rich.italic')}
        aria-pressed={active.italic}
        onClick={() => command('italic')}
      >
        <Italic size={12} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="icon-btn icon-btn--sm"
        data-active={active.underline}
        aria-label={t('rich.underline')}
        aria-pressed={active.underline}
        onClick={() => command('underline')}
      >
        <Underline size={12} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="icon-btn icon-btn--sm"
        data-active={active.strike}
        aria-label={t('rich.strike')}
        aria-pressed={active.strike}
        onClick={() => command('strikeThrough')}
      >
        <Strikethrough size={12} aria-hidden="true" />
      </button>
      <span className="inline-format-bar__sep" aria-hidden="true" />
      <span className="inline-format-bar__label">{t('inline.size')}</span>
      {FONT_SIZES.map((size) => (
        <button
          key={size.value}
          type="button"
          className="inline-format-bar__size"
          onClick={() => applyFontSize(size.value)}
        >
          {size.label}
        </button>
      ))}
      <span className="inline-format-bar__sep" aria-hidden="true" />
      <button
        type="button"
        className="icon-btn icon-btn--sm"
        aria-label={t('inline.finish')}
        title={t('inline.done')}
        onClick={() => {
          if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
        }}
      >
        <Check size={12} aria-hidden="true" />
      </button>
    </div>
  )
}
