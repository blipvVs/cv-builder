import { useRef } from 'react'
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  ChevronDown,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import type { ResumeSection } from '@/types/resume'
import { useResumeStore } from '@/store/useResumeStore'
import { useUiStore } from '@/store/useUiStore'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/controls'
import { Input } from '@/components/ui/field'
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownSeparator,
  DropdownTrigger,
} from '@/components/ui/dropdown'
import { ItemCard } from '@/components/editor/ItemCard'
import { RichTextEditor } from '@/components/editor/RichTextEditor'
import { toast } from '@/components/ui/toast'
import { FONT_OPTIONS, SECTION_DENSITIES } from '@/lib/constants'
import { demoRichMatches, useDemoDraft } from '@/lib/samplePlaceholder'
import { useT } from '@/i18n'
import { densityLabel } from '@/i18n/content'

export function SectionCard({ section, index }: { section: ResumeSection; index: number }) {
  const t = useT()
  // The card used to own this state, so unmounting the editor on a tab switch
  // (or hiding it on mobile) collapsed every section. It lives in the UI store
  // now, keyed by section id: in-session it survives, a reload does not.
  const defaultOpen =
    section.type === 'summary' ||
    section.type === 'experience' ||
    section.items.length === 0 ||
    section.items.some((entry) => !entry.title.trim() && !entry.subtitle.trim() && !entry.description)
  const open = useUiStore((state) => state.sectionOpen[section.id] ?? defaultOpen)
  const setSectionOpen = useUiStore((state) => state.setSectionOpen)
  const toggleOpen = () => setSectionOpen(section.id, !open)
  const titleRef = useRef<HTMLInputElement>(null)
  const updateSection = useResumeStore((state) => state.updateSection)
  const toggleSection = useResumeStore((state) => state.toggleSection)
  const duplicateSection = useResumeStore((state) => state.duplicateSection)
  const removeSection = useResumeStore((state) => state.removeSection)
  const addItem = useResumeStore((state) => state.addItem)
  const demo = useDemoDraft()

  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: section.id, data: { type: 'section' } })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  const isGroup = section.type === 'skills'
  const density = section.density ?? 1
  const headingScale = section.headingScale ?? 1
  const fontScale = section.fontScale ?? 1
  const hasTypoOverrides =
    headingScale !== 1 ||
    fontScale !== 1 ||
    Boolean(section.fontFamily) ||
    Boolean(section.headingFontFamily)

  return (
    <div
      className="section-card"
      ref={setNodeRef}
      style={style}
      data-dragging={isDragging}
      data-hidden={!section.visible}
      data-section-id={section.id}
    >
      <div className="section-head">
        <button
          type="button"
          className="drag-handle"
          ref={setActivatorNodeRef}
          aria-label={t('sections.reorder', { title: section.title })}
          {...attributes}
          {...listeners}
        >
          <GripVertical size={14} aria-hidden="true" />
        </button>
        <span className="ordinal" aria-hidden="true">
          {String(index + 1).padStart(2, '0')}
        </span>
        <button
          type="button"
          className="section-title cursor-pointer border-0 bg-transparent p-0 text-left"
          onClick={toggleOpen}
          aria-expanded={open}
        >
          {section.title}
          {!section.visible ? (
            <span className="ml-1.5 font-mono text-[9px] uppercase tracking-[0.08em] text-ink-3">
              {t('sections.hidden')}
            </span>
          ) : null}
        </button>
        <span className="hidden font-mono text-[9.5px] text-ink-3 sm:inline">
          {section.type === 'summary' ? t('sections.text') : section.items.length}
        </span>
        <button
          type="button"
          className="icon-btn icon-btn--sm"
          aria-label={
            section.visible
              ? t('sections.hideNamed', { title: section.title })
              : t('sections.showNamed', { title: section.title })
          }
          aria-pressed={!section.visible}
          onClick={() => toggleSection(section.id)}
        >
          {section.visible ? <Eye size={13} aria-hidden="true" /> : <EyeOff size={13} aria-hidden="true" />}
        </button>
        <Dropdown>
          <DropdownTrigger asChild>
            <button
              className="icon-btn icon-btn--sm"
              aria-label={t('sections.options', { title: section.title })}
            >
              <MoreHorizontal size={15} aria-hidden="true" />
            </button>
          </DropdownTrigger>
          <DropdownContent>
            <DropdownItem
              className="menu__item"
              onSelect={() => {
                setSectionOpen(section.id, true)
                window.setTimeout(() => {
                  titleRef.current?.focus()
                  titleRef.current?.select()
                }, 60)
              }}
            >
              {t('sections.rename')}
            </DropdownItem>
            {section.type !== 'summary' ? (
              <DropdownItem
                className="menu__item"
                onSelect={() => {
                  addItem(section.id)
                  setSectionOpen(section.id, true)
                }}
              >
                {isGroup ? t('sections.addGroup') : t('sections.addEntry')}
              </DropdownItem>
            ) : null}
            <DropdownItem
              className="menu__item"
              onSelect={() => {
                duplicateSection(section.id)
                toast(t('sections.duplicated'))
              }}
            >
              <Copy size={13} aria-hidden="true" />
              {t('sections.duplicate')}
            </DropdownItem>
            <DropdownItem className="menu__item" onSelect={() => toggleSection(section.id)}>
              {section.visible ? <EyeOff size={13} aria-hidden="true" /> : <Eye size={13} aria-hidden="true" />}
              {section.visible ? t('sections.hide') : t('sections.show')}
            </DropdownItem>
            <DropdownSeparator className="menu__sep" />
            <DropdownItem
              className="menu__item"
              data-tone="danger"
              onSelect={() => {
                removeSection(section.id)
                toast(t('sections.removed'), 'info')
              }}
            >
              <Trash2 size={13} aria-hidden="true" />
              {t('sections.delete')}
            </DropdownItem>
          </DropdownContent>
        </Dropdown>
        <button
          type="button"
          className="icon-btn icon-btn--sm"
          aria-label={open ? t('sections.collapse') : t('sections.expand')}
          aria-expanded={open}
          onClick={toggleOpen}
        >
          <ChevronDown
            size={14}
            aria-hidden="true"
            className={open ? 'rotate-180 transition-transform' : 'transition-transform'}
          />
        </button>
      </div>

      <div className="section-body" data-open={open}>
        <div>
          <div className="section-inner">
            <div className="mb-3">
              <label className="field-label" htmlFor={`${section.id}-title`}>
                {t('sections.sectionTitle')}
              </label>
              <Input
                id={`${section.id}-title`}
                ref={titleRef}
                value={section.title}
                onChange={(event) => updateSection(section.id, { title: event.target.value })}
              />
            </div>

            <div className="section-tuning">
              <div className="section-tuning__row">
                <span className="section-tuning__label">{t('sections.height')}</span>
                <div
                  className="seg !flex-none"
                  role="group"
                  aria-label={t('sections.options', { title: section.title })}
                >
                  {SECTION_DENSITIES.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      className="seg__btn !h-6 !px-2.5 !flex-none"
                      data-active={Math.abs(density - option.value) < 0.01}
                      aria-pressed={Math.abs(density - option.value) < 0.01}
                      onClick={() => updateSection(section.id, { density: option.value })}
                    >
                      {densityLabel(t, option.label)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="section-tuning__row">
                <span className="section-tuning__label">{t('sections.headingSize')}</span>
                <div className="section-tuning__control">
                  <Slider
                    value={headingScale}
                    min={0.7}
                    max={2}
                    step={0.05}
                    label={t('sections.options', { title: section.title })}
                    onValueChange={(value) =>
                      updateSection(section.id, { headingScale: Number(value.toFixed(2)) })
                    }
                  />
                  <span className="section-tuning__value">{Math.round(headingScale * 100)}%</span>
                </div>
              </div>

              <div className="section-tuning__row">
                <span className="section-tuning__label">{t('sections.textSize')}</span>
                <div className="section-tuning__control">
                  <Slider
                    value={fontScale}
                    min={0.85}
                    max={1.35}
                    step={0.05}
                    label={t('sections.options', { title: section.title })}
                    onValueChange={(value) =>
                      updateSection(section.id, { fontScale: Number(value.toFixed(2)) })
                    }
                  />
                  <span className="section-tuning__value">{Math.round(fontScale * 100)}%</span>
                </div>
              </div>

              <div className="section-tuning__row">
                <span className="section-tuning__label">{t('sections.font')}</span>
                <select
                  className="select section-tuning__select"
                  aria-label={t('sections.font')}
                  value={section.fontFamily ?? ''}
                  onChange={(event) =>
                    updateSection(section.id, { fontFamily: event.target.value || undefined })
                  }
                >
                  <option value="">{t('sections.inherit')}</option>
                  {FONT_OPTIONS.map((font) => (
                    <option key={font.id} value={font.id}>
                      {font.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="section-tuning__row">
                <span className="section-tuning__label">{t('sections.headingFont')}</span>
                <select
                  className="select section-tuning__select"
                  aria-label={t('sections.headingFont')}
                  value={section.headingFontFamily ?? ''}
                  onChange={(event) =>
                    updateSection(section.id, {
                      headingFontFamily: event.target.value || undefined,
                    })
                  }
                >
                  <option value="">{t('sections.sameAsSection')}</option>
                  {FONT_OPTIONS.map((font) => (
                    <option key={font.id} value={font.id}>
                      {font.label}
                    </option>
                  ))}
                </select>
              </div>

              {hasTypoOverrides ? (
                <button
                  type="button"
                  className="section-tuning__reset"
                  onClick={() =>
                    updateSection(section.id, {
                      headingScale: 1,
                      fontScale: 1,
                      fontFamily: undefined,
                      headingFontFamily: undefined,
                    })
                  }
                >
                  <RotateCcw size={11} aria-hidden="true" />
                  {t('sections.resetTypo')}
                </button>
              ) : null}
            </div>

            {section.type === 'custom' ? (
              <div className="mb-3 flex items-center gap-2">
                <span className="text-[11px] text-ink-2">{t('sections.layout')}</span>
                <div className="seg !flex-none" role="group" aria-label={t('sections.layout')}>
                  <button
                    type="button"
                    className="seg__btn !h-6 !px-2.5 !flex-none"
                    data-active={section.layout !== 'timeline'}
                    aria-pressed={section.layout !== 'timeline'}
                    onClick={() => updateSection(section.id, { layout: 'bullets' })}
                  >
                    {t('sections.bullets')}
                  </button>
                  <button
                    type="button"
                    className="seg__btn !h-6 !px-2.5 !flex-none"
                    data-active={section.layout === 'timeline'}
                    aria-pressed={section.layout === 'timeline'}
                    onClick={() => updateSection(section.id, { layout: 'timeline' })}
                  >
                    {t('sections.timeline')}
                  </button>
                </div>
              </div>
            ) : null}

            {section.type === 'summary' ? (
              <RichTextEditor
                value={section.content}
                onChange={(html) => updateSection(section.id, { content: html })}
                ariaLabel={t('section.summary')}
                placeholder={t('sections.summaryPlaceholder')}
                demo={demoRichMatches(demo, `section:${section.id}:content`, section.content)}
              />
            ) : (
              <>
                {section.items.length ? (
                  <SortableContext
                    items={section.items.map((item) => item.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="flex flex-col gap-1.5">
                      {section.items.map((item, itemIndex) => (
                        <ItemCard
                          key={item.id}
                          section={section}
                          item={item}
                          index={itemIndex}
                        />
                      ))}
                    </div>
                  </SortableContext>
                ) : (
                  <p className="empty-inline">
                    {isGroup ? t('sections.noGroups') : t('sections.noEntries')}
                  </p>
                )}

                <Button
                  variant="dashed"
                  size="sm"
                  block
                  className="mt-2"
                  onClick={() => addItem(section.id)}
                >
                  <Plus size={13} aria-hidden="true" />
                  {isGroup ? t('sections.addGroup') : t('sections.addEntry')}
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
