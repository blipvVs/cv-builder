import { useState } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ChevronDown, Copy, Eye, EyeOff, GripVertical, Trash2 } from 'lucide-react'
import type { ResumeItem, ResumeSection } from '@/types/resume'
import { useResumeStore } from '@/store/useResumeStore'
import { ItemFields } from '@/components/editor/ItemFields'
import { SkillGroupEditor } from '@/components/editor/SkillsEditor'
import { toast } from '@/components/ui/toast'
import { formatDateRange } from '@/lib/utils'

export function ItemCard({
  section,
  item,
  index,
}: {
  section: ResumeSection
  item: ResumeItem
  index: number
}) {
  const [open, setOpen] = useState(() => !item.title.trim() && !item.subtitle.trim())
  const toggleItem = useResumeStore((state) => state.toggleItem)
  const duplicateItem = useResumeStore((state) => state.duplicateItem)
  const removeItem = useResumeStore((state) => state.removeItem)
  const theme = useResumeStore((state) => state.theme)

  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.id, data: { type: 'item', sectionId: section.id } })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  const heading =
    section.type === 'skills'
      ? item.title || 'Untitled group'
      : item.title || `Untitled ${section.type === 'education' ? 'degree' : 'entry'}`
  const sub =
    section.type === 'skills'
      ? `${item.skills.length} ${item.skills.length === 1 ? 'skill' : 'skills'}`
      : [item.subtitle, formatDateRange(item.startDate, item.endDate, item.current, theme.dateFormat)]
          .filter(Boolean)
          .join(' · ')

  return (
    <div
      className="item-card"
      ref={setNodeRef}
      style={style}
      data-hidden={!item.visible}
      data-dragging={isDragging}
    >
      <div className="item-head">
        <button
          type="button"
          className="drag-handle !h-6 !w-5 !flex-none"
          ref={setActivatorNodeRef}
          aria-label={`Reorder or move ${heading}`}
          {...attributes}
          {...listeners}
        >
          <GripVertical size={13} aria-hidden="true" />
        </button>
        <span className="item-index" aria-hidden="true">
          {String(index + 1).padStart(2, '0')}
        </span>
        <button
          type="button"
          className="item-summary text-left"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          <strong>{heading}</strong>
          <span>{sub || 'No details yet'}</span>
        </button>
        <button
          type="button"
          className="icon-btn icon-btn--sm"
          aria-label={item.visible ? `Hide ${heading}` : `Show ${heading}`}
          aria-pressed={!item.visible}
          onClick={() => toggleItem(section.id, item.id)}
        >
          {item.visible ? <Eye size={13} aria-hidden="true" /> : <EyeOff size={13} aria-hidden="true" />}
        </button>
        <button
          type="button"
          className="icon-btn icon-btn--sm"
          aria-label={`Duplicate ${heading}`}
          onClick={() => {
            duplicateItem(section.id, item.id)
            toast('Entry duplicated.')
          }}
        >
          <Copy size={13} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-btn icon-btn--sm hover:!text-danger"
          aria-label={`Delete ${heading}`}
          onClick={() => {
            removeItem(section.id, item.id)
            toast('Entry deleted. Undo is available in the top bar.', 'info')
          }}
        >
          <Trash2 size={13} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-btn icon-btn--sm"
          aria-label={open ? 'Collapse entry' : 'Expand entry'}
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          <ChevronDown
            size={14}
            aria-hidden="true"
            className={open ? 'rotate-180 transition-transform' : 'transition-transform'}
          />
        </button>
      </div>

      {open ? (
        <div className="item-body">
          {section.type === 'skills' ? (
            <SkillGroupEditor section={section} item={item} />
          ) : (
            <ItemFields section={section} item={item} />
          )}
        </div>
      ) : null}
    </div>
  )
}
