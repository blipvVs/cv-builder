import { useEffect, useRef, useState } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { ArrowRight, FileCheck2, Layers, MousePointerClick, Sparkles, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useT } from '@/i18n'
import { APP_VERSION_LABEL } from '@/lib/version'
import {
  WHATS_NEW_ITEMS,
  hasUnreadRelease,
  markReleaseSeen,
  type WhatsNewItem,
} from '@/lib/whatsNew'

const ICONS: Record<WhatsNewItem['icon'], LucideIcon> = {
  cursor: MousePointerClick,
  layers: Layers,
  file: FileCheck2,
}

/**
 * A short, one-per-release bulletin. It waits a beat after the editor is ready
 * so it never lands on top of the first paint, and closing it — by button, X,
 * Escape or a click outside — records the version as read.
 */
export function WhatsNewDialog({ delay = 600 }: { delay?: number }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const contentRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!hasUnreadRelease()) return
    const timer = window.setTimeout(() => {
      if (!hasUnreadRelease()) return
      setOpen(true)
    }, delay)
    return () => window.clearTimeout(timer)
  }, [delay])

  const onOpenChange = (next: boolean) => {
    setOpen(next)
    if (!next) markReleaseSeen()
  }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="overlay whats-new__overlay" />
        <DialogPrimitive.Content
          ref={contentRef}
          className="whats-new"
          tabIndex={-1}
          onOpenAutoFocus={(event) => {
            // Land on the card itself, not the X: a focus ring on load reads as
            // a warning. Tab then reaches the close button and the CTA.
            event.preventDefault()
            contentRef.current?.focus()
          }}
        >
          <div className="whats-new__sky" aria-hidden="true">
            <span className="whats-new__spark whats-new__spark--a" />
            <span className="whats-new__spark whats-new__spark--b" />
            <span className="whats-new__spark whats-new__spark--c" />
            <span className="whats-new__spark whats-new__spark--d" />
          </div>

          <DialogPrimitive.Close asChild>
            <button type="button" className="whats-new__close" aria-label={t('whatsNew.close')}>
              <X size={16} aria-hidden="true" />
            </button>
          </DialogPrimitive.Close>

          <header className="whats-new__hero">
            <span className="whats-new__badge">
              <Sparkles size={13} aria-hidden="true" />
              {t('whatsNew.badge')}
            </span>
            <DialogPrimitive.Title className="whats-new__title">
              {t('whatsNew.title')}
            </DialogPrimitive.Title>
            <DialogPrimitive.Description className="whats-new__lead">
              {t('whatsNew.lead')}
            </DialogPrimitive.Description>
            <span className="whats-new__version">{APP_VERSION_LABEL}</span>
          </header>

          <ul className="whats-new__list">
            {WHATS_NEW_ITEMS.map((item) => {
              const Icon = ICONS[item.icon]
              return (
                <li key={item.id} className="whats-new__item">
                  <span className="whats-new__icon" aria-hidden="true">
                    <Icon size={18} />
                  </span>
                  <span className="whats-new__copy">
                    <strong className="whats-new__item-title">{t(item.titleKey)}</strong>
                    <span className="whats-new__item-body">{t(item.bodyKey)}</span>
                  </span>
                </li>
              )
            })}
          </ul>

          <DialogPrimitive.Close asChild>
            <button type="button" className="whats-new__cta">
              {t('whatsNew.cta')}
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </DialogPrimitive.Close>
          <p className="whats-new__foot">{t('whatsNew.foot')}</p>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
