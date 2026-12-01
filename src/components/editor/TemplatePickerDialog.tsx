import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { TEMPLATES } from '@/lib/constants'
import { atsLabel, templateDescription, templateName } from '@/i18n/content'
import { useT } from '@/i18n'
import type { TemplateId } from '@/types/resume'

/**
 * A blank draft is never really blank: the layout decides the type scale, the
 * section rules and the print geometry. Creating one therefore starts here,
 * so a person always knows which of the eight layouts they are typing into
 * before the first character lands.
 */
export function TemplatePickerDialog({
  open,
  onOpenChange,
  onPick,
  recommended = null,
  title,
  description,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onPick: (template: TemplateId) => void
  /**
   * Best candidate for an imported file. Pre-selected and starred; an import
   * asks because the text is already safe, only the layout is a guess.
   */
  recommended?: TemplateId | null
  title?: string
  description?: string
}) {
  const t = useT()
  const [selected, setSelected] = useState<TemplateId | null>(null)

  useEffect(() => {
    if (open) setSelected(recommended ?? null)
  }, [open, recommended])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={title ?? t('versions.chooseTemplate')}
        description={description ?? t('versions.chooseTemplateLead')}
        wide
      >
        <div data-testid="draft-picker">
        <div
          className="grid grid-cols-1 gap-2 sm:grid-cols-2"
          role="radiogroup"
          aria-label={t('versions.chooseTemplate')}
        >
          {TEMPLATES.map((template, index) => {
            const active = selected === template.id
            return (
              <button
                key={template.id}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={templateName(t, template.id)}
                className={`flex items-start gap-3 rounded-lg border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                  active
                    ? 'border-brand bg-surface-3'
                    : 'border-line bg-surface-2 hover:border-line-strong hover:bg-surface-3'
                }`}
                data-template={template.id}
                data-recommended={recommended === template.id || undefined}
                onClick={() => setSelected(template.id)}
              >
                <span
                  className="mt-0.5 flex size-6 flex-none items-center justify-center rounded border border-line font-mono text-[10px] text-ink-3"
                  aria-hidden="true"
                >
                  {active ? <Check size={12} /> : String(index + 1).padStart(2, '0')}
                </span>
                <span className="min-w-0">
                  <span className="block text-[12.5px] font-semibold text-ink">
                    {templateName(t, template.id)}
                  </span>
                  <span className="mt-0.5 block text-[11.5px] leading-relaxed text-ink-2">
                    {templateDescription(t, template.id)}
                  </span>
                  <span className="mt-1.5 flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.08em] text-ink-3">
                    {atsLabel(t, template.ats)}
                    {recommended === template.id ? (
                      <span className="chip chip--success !py-0 text-[9px] normal-case tracking-normal">
                        {t('versions.recommended')}
                      </span>
                    ) : null}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
        <div className="mt-3 flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="primary"
            size="sm"
            data-testid="draft-picker-confirm"
            disabled={!selected}
            onClick={() => {
              if (selected) onPick(selected)
            }}
          >
            {t('versions.useTemplate')}
          </Button>
        </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
