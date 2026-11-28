import { Bold, Italic } from 'lucide-react'
import type { FocusEvent } from 'react'
import { Input } from '@/components/ui/field'
import { useResumeStore } from '@/store/useResumeStore'
import type { ResumeItem, ResumeSection } from '@/types/resume'
import { toMonthInput } from '@/lib/utils'
import { RichTextEditor } from '@/components/editor/RichTextEditor'
import { demoRichMatches, demoTextMatches, useDemoDraft } from '@/lib/samplePlaceholder'
import { useT } from '@/i18n'
import type { MessageKey } from '@/i18n'

const TITLES: Partial<Record<ResumeSection['type'], MessageKey>> = {
  experience: 'item.role',
  education: 'item.degree',
  projects: 'item.projectName',
  certifications: 'item.certification',
  awards: 'item.award',
  languages: 'item.language',
  volunteering: 'item.role',
  custom: 'item.title',
}

const SUBTITLES: Partial<Record<ResumeSection['type'], MessageKey>> = {
  experience: 'item.company',
  education: 'item.institution',
  projects: 'item.context',
  certifications: 'item.issuer',
  awards: 'item.awardedBy',
  languages: 'item.proficiency',
  volunteering: 'item.organisation',
  custom: 'item.subtitle',
}

export function ItemFields({ section, item }: { section: ResumeSection; item: ResumeItem }) {
  const t = useT()
  const titleLabel = TITLES[section.type] ? t(TITLES[section.type]!) : t('item.title')
  const updateItem = useResumeStore((state) => state.updateItem)
  const patch = (value: Partial<ResumeItem>) => updateItem(section.id, item.id, value)

  // Fields still holding the demo's own words read as placeholders and are
  // selected on focus, so typing replaces the demo text instead of appending.
  const demo = useDemoDraft()
  const path = (field: string) => `item:${section.id}:${item.id}:${field}`
  const demoProps = (field: string, value: string) =>
    demoTextMatches(demo, path(field), value)
      ? {
          'data-demo-field': 'true',
          className: 'is-demo-text',
          onFocus: (event: FocusEvent<HTMLInputElement>) => {
            const input = event.currentTarget
            window.setTimeout(() => input.select(), 0)
          },
        }
      : {}
  // A month input has no text selection to offer: it is marked pale only.
  const demoMonthProps = (field: string, value: string) =>
    demoTextMatches(demo, path(field), value)
      ? { 'data-demo-field': 'true', className: 'is-demo-text' }
      : {}

  const type = section.type
  const isLanguage = type === 'languages'
  const isSingleDate = type === 'certifications' || type === 'awards'
  const showLocation = ['experience', 'education', 'projects', 'volunteering', 'custom'].includes(type)
  const showUrl = ['projects', 'certifications', 'volunteering', 'custom'].includes(type)
  const showDates = !isLanguage && !(type === 'custom' && section.layout === 'bullets')
  const showCurrent = type === 'experience' || type === 'volunteering'
  const showDescription = !isLanguage

  return (
    <div className="flex flex-col gap-2.5">
      <div className="form-grid">
        <div className="form-grid--full">
          <div className="field-label">
            <label htmlFor={`${item.id}-title`}>{titleLabel}</label>
            <span className="inline-format" role="group" aria-label={t('item.titleEmphasis')}>
              <button
                type="button"
                className="icon-btn icon-btn--sm"
                data-active={item.titleBold === true}
                aria-label={t('item.boldTitle')}
                aria-pressed={item.titleBold === true}
                onClick={() => patch({ titleBold: !item.titleBold })}
              >
                <Bold size={11} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="icon-btn icon-btn--sm"
                data-active={item.titleItalic === true}
                aria-label={t('item.italicTitle')}
                aria-pressed={item.titleItalic === true}
                onClick={() => patch({ titleItalic: !item.titleItalic })}
              >
                <Italic size={11} aria-hidden="true" />
              </button>
            </span>
          </div>
          <Input
            id={`${item.id}-title`}
            value={item.title}
            placeholder={
              type === 'experience'
                ? t('item.placeholder.role')
                : type === 'education'
                  ? t('item.placeholder.degree')
                  : type === 'languages'
                    ? t('item.placeholder.language')
                    : t('item.placeholder.title')
            }
            onChange={(event) => patch({ title: event.target.value })}
            {...demoProps('title', item.title)}
          />
        </div>

        <div className="form-grid--full">
          <label className="field-label" htmlFor={`${item.id}-subtitle`}>
            {SUBTITLES[type] ? t(SUBTITLES[type]!) : t('item.subtitle')}
          </label>
          <Input
            id={`${item.id}-subtitle`}
            value={item.subtitle}
            placeholder={
              type === 'experience'
                ? t('item.placeholder.company')
                : type === 'education'
                  ? t('item.placeholder.institution')
                  : type === 'languages'
                    ? t('item.placeholder.proficiency')
                    : t('item.placeholder.optional')
            }
            onChange={(event) => patch({ subtitle: event.target.value })}
            {...demoProps('subtitle', item.subtitle)}
          />
        </div>

        {showLocation ? (
          <div>
            <label className="field-label" htmlFor={`${item.id}-location`}>
              {t('item.location')}
            </label>
            <Input
              id={`${item.id}-location`}
              value={item.location}
              placeholder={t('item.placeholder.location')}
              onChange={(event) => patch({ location: event.target.value })}
              {...demoProps('location', item.location)}
            />
          </div>
        ) : null}

        {showUrl ? (
          <div className={showLocation ? undefined : 'form-grid--full'}>
            <label className="field-label" htmlFor={`${item.id}-url`}>
              {t('item.link')}
            </label>
            <Input
              id={`${item.id}-url`}
              inputMode="url"
              value={item.url}
              placeholder={t('item.placeholder.url')}
              onChange={(event) => patch({ url: event.target.value })}
              {...demoProps('url', item.url)}
            />
          </div>
        ) : null}

        {isSingleDate ? (
          <div className={showLocation ? 'form-grid--full' : undefined}>
            <label className="field-label" htmlFor={`${item.id}-date`}>
              {t('item.date')}
            </label>
            <Input
              id={`${item.id}-date`}
              type="month"
              value={toMonthInput(item.endDate || item.startDate)}
              onChange={(event) => patch({ endDate: event.target.value })}
              {...demoMonthProps('endDate', item.endDate || item.startDate)}
            />
          </div>
        ) : null}

        {showDates && !isSingleDate ? (
          <>
            <div>
              <label className="field-label" htmlFor={`${item.id}-start`}>
                {t('item.start')}
              </label>
              <Input
                id={`${item.id}-start`}
                type="month"
                value={toMonthInput(item.startDate)}
                onChange={(event) => patch({ startDate: event.target.value })}
                {...demoMonthProps('startDate', item.startDate)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor={`${item.id}-end`}>
                {t('item.end')}
              </label>
              <Input
                id={`${item.id}-end`}
                type="month"
                value={toMonthInput(item.endDate)}
                disabled={item.current}
                onChange={(event) => patch({ endDate: event.target.value })}
                {...demoMonthProps('endDate', item.endDate)}
              />
            </div>
            {showCurrent ? (
              <label className="form-grid--full flex cursor-pointer items-center gap-2 text-[11.5px] text-ink-2">
                <input
                  type="checkbox"
                  className="size-3.5 accent-[var(--brand)]"
                  checked={item.current}
                  onChange={(event) =>
                    patch({ current: event.target.checked, endDate: event.target.checked ? '' : item.endDate })
                  }
                />
                {t('item.current')}
              </label>
            ) : null}
          </>
        ) : null}
      </div>

      {showDescription ? (
        <div>
          <div className="field-label">
            <span>{type === 'summary' ? t('item.summary') : t('item.highlights')}</span>
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-3">
              {t('item.richText')}
            </span>
          </div>
          <RichTextEditor
            value={item.description}
            onChange={(html) => patch({ description: html })}
            ariaLabel={t('item.descriptionAria', { title: titleLabel })}
            placeholder={t('item.descriptionPlaceholder')}
            demo={demoRichMatches(demo, path('description'), item.description)}
          />
        </div>
      ) : null}
    </div>
  )
}
