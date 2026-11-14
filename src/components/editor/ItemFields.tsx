import { Bold, Italic } from 'lucide-react'
import { Input } from '@/components/ui/field'
import { useResumeStore } from '@/store/useResumeStore'
import type { ResumeItem, ResumeSection } from '@/types/resume'
import { toMonthInput } from '@/lib/utils'
import { RichTextEditor } from '@/components/editor/RichTextEditor'

const TITLES: Partial<Record<ResumeSection['type'], string>> = {
  experience: 'Role',
  education: 'Degree',
  projects: 'Project name',
  certifications: 'Certification',
  awards: 'Award',
  languages: 'Language',
  volunteering: 'Role',
  custom: 'Title',
}

const SUBTITLES: Partial<Record<ResumeSection['type'], string>> = {
  experience: 'Company',
  education: 'Institution',
  projects: 'Context (optional)',
  certifications: 'Issuer',
  awards: 'Awarded by',
  languages: 'Proficiency',
  volunteering: 'Organisation',
  custom: 'Subtitle',
}

export function ItemFields({ section, item }: { section: ResumeSection; item: ResumeItem }) {
  const updateItem = useResumeStore((state) => state.updateItem)
  const patch = (value: Partial<ResumeItem>) => updateItem(section.id, item.id, value)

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
            <label htmlFor={`${item.id}-title`}>{TITLES[type] ?? 'Title'}</label>
            <span className="inline-format" role="group" aria-label="Title emphasis">
              <button
                type="button"
                className="icon-btn icon-btn--sm"
                data-active={item.titleBold === true}
                aria-label="Bold title"
                aria-pressed={item.titleBold === true}
                onClick={() => patch({ titleBold: !item.titleBold })}
              >
                <Bold size={11} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="icon-btn icon-btn--sm"
                data-active={item.titleItalic === true}
                aria-label="Italic title"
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
                ? 'Senior Product Engineer'
                : type === 'education'
                  ? 'MSc Human-Computer Interaction'
                  : type === 'languages'
                    ? 'English'
                    : 'Add a title'
            }
            onChange={(event) => patch({ title: event.target.value })}
          />
        </div>

        <div className="form-grid--full">
          <label className="field-label" htmlFor={`${item.id}-subtitle`}>
            {SUBTITLES[type] ?? 'Subtitle'}
          </label>
          <Input
            id={`${item.id}-subtitle`}
            value={item.subtitle}
            placeholder={
              type === 'experience'
                ? 'Northwind Labs'
                : type === 'education'
                  ? 'Delft University of Technology'
                  : type === 'languages'
                    ? 'Native · C2'
                    : 'Optional'
            }
            onChange={(event) => patch({ subtitle: event.target.value })}
          />
        </div>

        {showLocation ? (
          <div>
            <label className="field-label" htmlFor={`${item.id}-location`}>
              Location
            </label>
            <Input
              id={`${item.id}-location`}
              value={item.location}
              placeholder="Amsterdam, NL"
              onChange={(event) => patch({ location: event.target.value })}
            />
          </div>
        ) : null}

        {showUrl ? (
          <div className={showLocation ? undefined : 'form-grid--full'}>
            <label className="field-label" htmlFor={`${item.id}-url`}>
              Link
            </label>
            <Input
              id={`${item.id}-url`}
              inputMode="url"
              value={item.url}
              placeholder="https://…"
              onChange={(event) => patch({ url: event.target.value })}
            />
          </div>
        ) : null}

        {isSingleDate ? (
          <div className={showLocation ? 'form-grid--full' : undefined}>
            <label className="field-label" htmlFor={`${item.id}-date`}>
              Date
            </label>
            <Input
              id={`${item.id}-date`}
              type="month"
              value={toMonthInput(item.endDate || item.startDate)}
              onChange={(event) => patch({ endDate: event.target.value })}
            />
          </div>
        ) : null}

        {showDates && !isSingleDate ? (
          <>
            <div>
              <label className="field-label" htmlFor={`${item.id}-start`}>
                Start
              </label>
              <Input
                id={`${item.id}-start`}
                type="month"
                value={toMonthInput(item.startDate)}
                onChange={(event) => patch({ startDate: event.target.value })}
              />
            </div>
            <div>
              <label className="field-label" htmlFor={`${item.id}-end`}>
                End
              </label>
              <Input
                id={`${item.id}-end`}
                type="month"
                value={toMonthInput(item.endDate)}
                disabled={item.current}
                onChange={(event) => patch({ endDate: event.target.value })}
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
                I currently work here
              </label>
            ) : null}
          </>
        ) : null}
      </div>

      {showDescription ? (
        <div>
          <div className="field-label">
            <span>{type === 'summary' ? 'Summary' : 'Highlights'}</span>
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-3">
              Rich text
            </span>
          </div>
          <RichTextEditor
            value={item.description}
            onChange={(html) => patch({ description: html })}
            ariaLabel={`${TITLES[type] ?? 'Entry'} highlights`}
            placeholder="Add a bullet list of achievements, with numbers where possible."
          />
        </div>
      ) : null}
    </div>
  )
}
