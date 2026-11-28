import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import type {
  CSSProperties,
  DragEvent,
  ElementType,
  FocusEvent,
  KeyboardEvent,
  ReactNode,
} from 'react'
import { GripVertical } from 'lucide-react'
import type {
  PersonalDetails,
  ResumeItem,
  ResumeSection,
} from '@/types/resume'
import { useResumeStore } from '@/store/useResumeStore'
import { fontStackFor } from '@/lib/constants'
import { cn, sanitizeHtml } from '@/lib/utils'
import { demoRichMatches, demoTextMatches, useDemoDraft } from '@/lib/samplePlaceholder'
import { useT } from '@/i18n'

function sectionStyle(section: ResumeSection): CSSProperties {
  const font = fontStackFor(section.fontFamily)
  const headingFont = fontStackFor(section.headingFontFamily)
  return {
    '--section-density': String(section.density ?? 1),
    '--section-font-scale': String(section.fontScale ?? 1),
    '--section-heading-scale': String(section.headingScale ?? 1),
    ...(font ? { '--section-font': font } : {}),
    ...(headingFont ? { '--section-heading-font': headingFont } : {}),
  } as CSSProperties
}

const SECTION_DRAG_TYPE = 'text/x-cvbuilder-section'
const ITEM_DRAG_TYPE = 'text/x-cvbuilder-item'
const ITEM_SECTION_DRAG_TYPE = 'text/x-cvbuilder-item-section'

const ENTRY_SECTION_TYPES = new Set<ResumeSection['type']>([
  'experience',
  'education',
  'projects',
  'certifications',
  'awards',
  'volunteering',
  'custom',
])

interface InlineEditContextValue {
  enabled: boolean
  commit: (id: string, value: string) => void
  reorderSections: (activeId: string, overId: string) => void
  reorderItems: (sectionId: string, activeId: string, overId: string) => void
  moveItem: (fromSectionId: string, itemId: string, toSectionId: string, beforeItemId?: string) => void
}

const InlineEditContext = createContext<InlineEditContextValue | null>(null)

export function InlineEditProvider({
  enabled,
  children,
}: {
  enabled: boolean
  children: ReactNode
}) {
  const updatePersonal = useResumeStore((state) => state.updatePersonal)
  const updatePersonalLink = useResumeStore((state) => state.updatePersonalLink)
  const updateSection = useResumeStore((state) => state.updateSection)
  const updateItem = useResumeStore((state) => state.updateItem)
  const reorderSections = useResumeStore((state) => state.reorderSections)
  const reorderItems = useResumeStore((state) => state.reorderItems)
  const moveItem = useResumeStore((state) => state.moveItem)

  useEffect(() => {
    const clearDragState = () => {
      delete document.body.dataset.previewDragging
    }
    window.addEventListener('dragend', clearDragState)
    window.addEventListener('drop', clearDragState)
    return () => {
      window.removeEventListener('dragend', clearDragState)
      window.removeEventListener('drop', clearDragState)
    }
  }, [])

  const commit = useCallback(
    (id: string, value: string) => {
      const [scope, first, second, third] = id.split(':')
      if (scope === 'personal' && first) {
        if (first === 'link' && second) {
          updatePersonalLink(second, { label: value })
          return
        }
        updatePersonal({ [first]: value } as Partial<PersonalDetails>)
        return
      }
      if (scope === 'section' && first) {
        if (second === 'title') updateSection(first, { title: value })
        if (second === 'content') updateSection(first, { content: value })
        return
      }
      if (scope === 'item' && first && second) {
        if (third === 'title') updateItem(first, second, { title: value })
        if (third === 'subtitle') updateItem(first, second, { subtitle: value })
        if (third === 'location') updateItem(first, second, { location: value })
        if (third === 'description') updateItem(first, second, { description: value })
      }
    },
    [updateItem, updatePersonal, updatePersonalLink, updateSection],
  )

  const value = useMemo(
    () => ({
      enabled,
      commit,
      reorderSections,
      reorderItems,
      moveItem,
    }),
    [commit, enabled, moveItem, reorderItems, reorderSections],
  )

  return <InlineEditContext.Provider value={value}>{children}</InlineEditContext.Provider>
}

export function useInlineEdit() {
  return useContext(InlineEditContext)
}

type InlineTag = 'span' | 'div' | 'p' | 'h1' | 'h2'

/**
 * Select everything inside an inline editor on the tick after focus. The click
 * that focused it would otherwise place a caret inside the demo text, so the
 * selection has to happen once the click has finished.
 */
function selectContents(element: HTMLElement) {
  window.setTimeout(() => {
    if (!element.isConnected) return
    const selection = window.getSelection()
    if (!selection) return
    const range = document.createRange()
    range.selectNodeContents(element)
    selection.removeAllRanges()
    selection.addRange(range)
  }, 0)
}

export function InlineText({
  id,
  value,
  as = 'span',
  className,
  style,
  href,
  placeholder,
}: {
  id: string
  value: string
  as?: InlineTag
  className?: string
  style?: CSSProperties
  href?: string
  placeholder?: string
}) {
  const context = useInlineEdit()
  const demo = useDemoDraft()
  const Tag = as as ElementType
  const isDemo = Boolean(context?.enabled) && demoTextMatches(demo, id, value)

  if (!context?.enabled) {
    if (!value) return null
    return (
      <Tag className={className} style={style}>
        {href ? (
          <a href={href} target="_blank" rel="noreferrer noopener">
            {value}
          </a>
        ) : (
          value
        )}
      </Tag>
    )
  }

  return (
    <Tag
      className={cn(className, 'inline-editable', isDemo && 'is-demo-text')}
      style={style}
      contentEditable
      suppressContentEditableWarning
      spellCheck
      data-placeholder={placeholder}
      data-demo-field={isDemo ? 'true' : undefined}
      onFocus={(event: FocusEvent<HTMLElement>) => {
        event.currentTarget.dataset.editing = 'true'
        if (isDemo) selectContents(event.currentTarget)
      }}
      onBlur={(event: FocusEvent<HTMLElement>) => {
        delete event.currentTarget.dataset.editing
        const next = (event.currentTarget.textContent ?? '')
          .replace(/\u00a0/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
        if (next !== value) context.commit(id, next)
      }}
      onKeyDown={(event: KeyboardEvent<HTMLElement>) => {
        if (event.nativeEvent.isComposing) return
        if (event.key === 'Enter') {
          event.preventDefault()
          event.currentTarget.blur()
        }
        if (event.key === 'Escape') {
          event.currentTarget.textContent = value
          event.currentTarget.blur()
        }
      }}
    >
      {value}
    </Tag>
  )
}

export function InlineRichText({
  id,
  html,
  className,
}: {
  id?: string
  html: string
  className?: string
}) {
  const context = useInlineEdit()
  const demo = useDemoDraft()
  const clean = sanitizeHtml(html)
  const isDemo = Boolean(id) && demoRichMatches(demo, id ?? '', clean)
  if (!clean) return null

  if (!context?.enabled || !id) {
    return (
      <div
        className={cn('doc-rich', className)}
        dangerouslySetInnerHTML={{ __html: clean }}
      />
    )
  }

  return (
    <div
      className={cn('doc-rich', className, 'inline-editable', 'inline-rich', isDemo && 'is-demo-text')}
      contentEditable
      suppressContentEditableWarning
      spellCheck
      data-demo-field={isDemo ? 'true' : undefined}
      onFocus={(event) => {
        event.currentTarget.dataset.editing = 'true'
        if (isDemo) selectContents(event.currentTarget)
      }}
      onBlur={(event) => {
        delete event.currentTarget.dataset.editing
        const next = sanitizeHtml(event.currentTarget.innerHTML)
        if (next !== clean) context.commit(id, next)
      }}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return
        if (event.key === 'Escape') {
          event.currentTarget.innerHTML = clean
          event.currentTarget.blur()
        }
      }}
      dangerouslySetInnerHTML={{ __html: clean }}
    />
  )
}

export function SectionHeading({
  section,
  className = 'doc-h2',
}: {
  section: ResumeSection
  className?: string
}) {
  const t = useT()
  return (
    <InlineText
      as="h2"
      className={className}
      id={`section:${section.id}:title`}
      value={section.title}
      placeholder={t('inline.sectionTitle')}
    />
  )
}

export function PersonalName({
  personal,
  className = 'doc-name',
}: {
  personal: PersonalDetails
  className?: string
}) {
  const t = useT()
  return (
    <InlineText
      as="h1"
      className={className}
      id="personal:fullName"
      value={personal.fullName}
      placeholder={t('inline.name')}
    />
  )
}

export function PersonalHeadline({
  personal,
  className = 'doc-headline',
}: {
  personal: PersonalDetails
  className?: string
}) {
  const t = useT()
  return (
    <InlineText
      as="p"
      className={className}
      id="personal:headline"
      value={personal.headline}
      placeholder={t('inline.jobTitle')}
    />
  )
}

function hasDragType(event: DragEvent<HTMLElement>) {
  const types = Array.from(event.dataTransfer.types)
  return {
    section: types.includes(SECTION_DRAG_TYPE),
    item: types.includes(ITEM_DRAG_TYPE),
  }
}

/** A compact card that follows the cursor and clearly says what is being moved. */
function setDragPreview(
  event: DragEvent<HTMLElement>,
  kind: string,
  label: string,
  detail?: string,
) {
  const ghost = document.createElement('div')
  ghost.className = 'doc-drag-ghost'

  const kindEl = document.createElement('span')
  kindEl.className = 'doc-drag-ghost__kind'
  kindEl.textContent = kind

  const labelEl = document.createElement('strong')
  labelEl.textContent = label

  ghost.append(kindEl, labelEl)
  if (detail) {
    const detailEl = document.createElement('span')
    detailEl.className = 'doc-drag-ghost__detail'
    detailEl.textContent = detail
    ghost.append(detailEl)
  }

  document.body.appendChild(ghost)
  event.dataTransfer.setDragImage(ghost, 14, 14)
  window.setTimeout(() => ghost.remove(), 0)
}


export function PreviewSection({
  section,
  className = 'doc-section',
  children,
}: {
  section: ResumeSection
  className?: string
  children: ReactNode
}) {
  const t = useT()
  const context = useInlineEdit()
  const [over, setOver] = useState(false)
  const [dragging, setDragging] = useState(false)
  const style = sectionStyle(section)

  const onDragOver = (event: DragEvent<HTMLElement>) => {
    if (!context) return
    const types = hasDragType(event)
    if (!types.section && !types.item) return
    event.preventDefault()
    event.stopPropagation()
    event.dataTransfer.dropEffect = 'move'
    setOver(true)
  }

  const onDrop = (event: DragEvent<HTMLElement>) => {
    if (!context) return
    const types = hasDragType(event)
    if (!types.section && !types.item) return
    event.preventDefault()
    event.stopPropagation()
    setOver(false)
    const sectionId = event.dataTransfer.getData(SECTION_DRAG_TYPE)
    const itemId = event.dataTransfer.getData(ITEM_DRAG_TYPE)
    const fromSectionId = event.dataTransfer.getData(ITEM_SECTION_DRAG_TYPE)
    if (sectionId) {
      if (sectionId !== section.id) context.reorderSections(sectionId, section.id)
      return
    }
    if (itemId && fromSectionId && fromSectionId !== section.id && ENTRY_SECTION_TYPES.has(section.type)) {
      context.moveItem(fromSectionId, itemId, section.id)
    }
  }

  return (
    <section
      className={className}
      style={style}
      data-section-id={section.id}
      data-drop-target={over || undefined}
      data-dragging={dragging || undefined}
      onDragOver={context ? onDragOver : undefined}
      onDragLeave={
        context
          ? (event) => {
              const related = event.relatedTarget
              if (!(related instanceof Node) || !event.currentTarget.contains(related)) {
                setOver(false)
              }
            }
          : undefined
      }
      onDrop={context ? onDrop : undefined}
    >
      {context ? (
        <button
          type="button"
          className="doc-drag-handle"
          draggable
          aria-label={t('inline.dragSection', { title: section.title })}
          title={t('inline.dragSectionTitle', { title: section.title })}
          onDragStart={(event) => {
            event.stopPropagation()
            setDragging(true)
            document.body.dataset.previewDragging = 'true'
            event.dataTransfer.setData(SECTION_DRAG_TYPE, section.id)
            event.dataTransfer.effectAllowed = 'move'
            setDragPreview(
              event,
              t('inline.section'),
              section.title || t('inline.untitledSection'),
            )
          }}
          onDragEnd={() => {
            setDragging(false)
            delete document.body.dataset.previewDragging
          }}
        >
          <GripVertical size={12} aria-hidden="true" />
        </button>
      ) : null}
      {children}
    </section>
  )
}

export function PreviewItem({
  sectionId,
  item,
  className = 'doc-item',
  children,
}: {
  sectionId: string
  item: ResumeItem
  className?: string
  children: ReactNode
}) {
  const t = useT()
  const context = useInlineEdit()
  const [over, setOver] = useState(false)
  const [dragging, setDragging] = useState(false)

  const onDragOver = (event: DragEvent<HTMLElement>) => {
    if (!context) return
    const types = hasDragType(event)
    if (!types.section && !types.item) return
    event.preventDefault()
    event.stopPropagation()
    event.dataTransfer.dropEffect = 'move'
    setOver(true)
  }

  const onDrop = (event: DragEvent<HTMLElement>) => {
    if (!context) return
    const types = hasDragType(event)
    if (!types.section && !types.item) return
    event.preventDefault()
    event.stopPropagation()
    setOver(false)
    const sectionIdDrag = event.dataTransfer.getData(SECTION_DRAG_TYPE)
    const itemIdDrag = event.dataTransfer.getData(ITEM_DRAG_TYPE)
    const fromSectionId = event.dataTransfer.getData(ITEM_SECTION_DRAG_TYPE)
    if (sectionIdDrag) {
      if (sectionIdDrag !== sectionId) context.reorderSections(sectionIdDrag, sectionId)
      return
    }
    if (!itemIdDrag || !fromSectionId || itemIdDrag === item.id) return
    if (fromSectionId === sectionId) {
      context.reorderItems(sectionId, itemIdDrag, item.id)
    } else {
      context.moveItem(fromSectionId, itemIdDrag, sectionId, item.id)
    }
  }

  return (
    <div
      className={className}
      data-item-id={item.id}
      data-section-id={sectionId}
      data-drop-target={over || undefined}
      data-dragging={dragging || undefined}
      onDragOver={context ? onDragOver : undefined}
      onDragLeave={
        context
          ? (event) => {
              const related = event.relatedTarget
              if (!(related instanceof Node) || !event.currentTarget.contains(related)) {
                setOver(false)
              }
            }
          : undefined
      }
      onDrop={context ? onDrop : undefined}
    >
      {context ? (
        <button
          type="button"
          className="doc-drag-handle doc-drag-handle--item"
          draggable
          aria-label={t('inline.dragEntry', { name: item.title || t('inline.entry') })}
          title={t('inline.dragEntryTitle')}
          onDragStart={(event) => {
            event.stopPropagation()
            setDragging(true)
            document.body.dataset.previewDragging = 'true'
            event.dataTransfer.setData(ITEM_DRAG_TYPE, item.id)
            event.dataTransfer.setData(ITEM_SECTION_DRAG_TYPE, sectionId)
            event.dataTransfer.effectAllowed = 'move'
            setDragPreview(
              event,
              t('inline.entry'),
              item.title || t('inline.untitledEntry'),
              item.subtitle || item.location || undefined,
            )
          }}
          onDragEnd={() => {
            setDragging(false)
            delete document.body.dataset.previewDragging
          }}
        >
          <GripVertical size={11} aria-hidden="true" />
        </button>
      ) : null}
      {children}
    </div>
  )
}
