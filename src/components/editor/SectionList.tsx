import { useState } from 'react'
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import type { DragEndEvent } from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import {
  BadgeCheck,
  Briefcase,
  FolderGit2,
  GraduationCap,
  HeartHandshake,
  Languages,
  Layers,
  LayoutList,
  Plus,
  Trophy,
  Wrench,
} from 'lucide-react'
import type { SectionType } from '@/types/resume'
import { useResumeStore } from '@/store/useResumeStore'
import { SectionCard } from '@/components/editor/SectionCard'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/toast'
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownLabel,
  DropdownSeparator,
  DropdownTrigger,
} from '@/components/ui/dropdown'
import { SECTION_TYPES } from '@/lib/constants'
import { useT } from '@/i18n'
import { sectionLabel } from '@/i18n/content'

const SECTION_ICONS: Record<SectionType, typeof Briefcase> = {
  summary: LayoutList,
  experience: Briefcase,
  education: GraduationCap,
  skills: Wrench,
  projects: FolderGit2,
  certifications: BadgeCheck,
  awards: Trophy,
  languages: Languages,
  volunteering: HeartHandshake,
  custom: Layers,
}

const ENTRY_DRAG_TARGETS = new Set<SectionType>([
  'experience',
  'education',
  'projects',
  'certifications',
  'awards',
  'volunteering',
  'custom',
])

export function SectionList() {
  const t = useT()
  const sections = useResumeStore((state) => state.data.sections)
  const reorderSections = useResumeStore((state) => state.reorderSections)
  const reorderItems = useResumeStore((state) => state.reorderItems)
  const moveItem = useResumeStore((state) => state.moveItem)
  const addSection = useResumeStore((state) => state.addSection)
  const [adding, setAdding] = useState(false)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over) return
    const activeData = active.data.current
    const overData = over.data.current

    if (activeData?.type === 'item') {
      const fromSectionId = String(activeData.sectionId)
      const toSectionId =
        overData?.type === 'item'
          ? String(overData.sectionId)
          : overData?.type === 'section'
            ? String(over.id)
            : fromSectionId

      if (fromSectionId === toSectionId) {
        if (active.id !== over.id && overData?.type === 'item') {
          reorderItems(toSectionId, String(active.id), String(over.id))
        }
        return
      }

      const targetSection = sections.find((section) => section.id === toSectionId)
      if (!targetSection || !ENTRY_DRAG_TARGETS.has(targetSection.type)) {
        toast(t('sections.moveError'), 'danger')
        return
      }

      moveItem(
        fromSectionId,
        String(active.id),
        toSectionId,
        overData?.type === 'item' ? String(over.id) : undefined,
      )
      toast(t('sections.moved'), 'info')
      return
    }

    if (activeData?.type === 'section' && active.id !== over.id) {
      const targetSectionId =
        overData?.type === 'section'
          ? String(over.id)
          : overData?.type === 'item'
            ? String(overData.sectionId)
            : null
      if (targetSectionId && active.id !== targetSectionId) {
        reorderSections(String(active.id), targetSectionId)
      }
    }
  }

  const existing = new Set(sections.map((section) => section.type))

  return (
    <div>
      <div className="editor-subhead">
        <span className="eyebrow">{t('sections.heading')}</span>
        <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-3">
          {t('sections.dragHint')}
        </span>
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={sections.map((section) => section.id)} strategy={verticalListSortingStrategy}>
          <div className="flex flex-col gap-2">
            {sections.map((section, index) => (
              <SectionCard key={section.id} section={section} index={index} />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      <Dropdown open={adding} onOpenChange={setAdding}>
        <DropdownTrigger asChild>
          <Button variant="dashed" block className="mt-2.5">
            <Plus size={14} aria-hidden="true" />
            {t('sections.add')}
          </Button>
        </DropdownTrigger>
        <DropdownContent align="start" className="max-h-[330px] overflow-y-auto">
          <DropdownLabel className="menu__label">{t('sections.standard')}</DropdownLabel>
          {SECTION_TYPES.filter((type) => type !== 'custom').map((type) => {
            const Icon = SECTION_ICONS[type]
            const restricted = (type === 'summary' || type === 'skills') && existing.has(type)
            return (
              <DropdownItem
                key={type}
                className="menu__item"
                disabled={restricted}
                onSelect={() => {
                  addSection(type, sectionLabel(t, type))
                  setAdding(false)
                }}
              >
                <Icon size={13} aria-hidden="true" />
                {sectionLabel(t, type)}
                {restricted ? (
                  <span className="ml-auto font-mono text-[9px] uppercase text-ink-3">
                    {t('common.added')}
                  </span>
                ) : null}
              </DropdownItem>
            )
          })}
          <DropdownSeparator className="menu__sep" />
          <DropdownLabel className="menu__label">{t('sections.buildOwn')}</DropdownLabel>
          <DropdownItem
            className="menu__item"
            onSelect={() => {
              addSection('custom', sectionLabel(t, 'custom'))
              setAdding(false)
            }}
          >
            <Layers size={13} aria-hidden="true" />
            {t('sections.custom')}
          </DropdownItem>
        </DropdownContent>
      </Dropdown>
    </div>
  )
}
