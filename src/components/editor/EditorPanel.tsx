import { useEffect, useMemo } from 'react'
import { ArrowRight, FileUp, Sparkles } from 'lucide-react'
import { useResumeStore } from '@/store/useResumeStore'
import { useUiStore } from '@/store/useUiStore'
import { computeCompletion } from '@/lib/completion'
import { PersonalForm } from '@/components/editor/PersonalForm'
import { SectionList } from '@/components/editor/SectionList'

function isEmptyResume(data: ReturnType<typeof useResumeStore.getState>['data']) {
  if (data.personal.fullName.trim() || data.personal.email.trim()) return false
  return data.sections.every(
    (section) =>
      !section.content.trim() &&
      section.items.every(
        (item) =>
          !item.title.trim() &&
          !item.subtitle.trim() &&
          !item.description.trim() &&
          item.skills.length === 0,
      ),
  )
}

export function EditorPanel({ onOpenImport }: { onOpenImport: () => void }) {
  const data = useResumeStore((state) => state.data)
  const editorWidth = useUiStore((state) => state.editorWidth)
  const setEditorWidth = useUiStore((state) => state.setEditorWidth)
  const completion = useMemo(() => computeCompletion(data), [data])
  const blank = useMemo(() => isEmptyResume(data), [data])

  useEffect(() => {
    const clampWidth = () => {
      const current = useUiStore.getState().editorWidth
      const max = Math.max(320, Math.min(760, window.innerWidth - 360))
      if (current > max) setEditorWidth(max)
    }
    clampWidth()
    window.addEventListener('resize', clampWidth)
    return () => window.removeEventListener('resize', clampWidth)
  }, [setEditorWidth])

  return (
    <aside
      className="editor-panel"
      aria-label="Resume editor"
      style={{ ['--editor-width' as string]: `${editorWidth}px` }}
    >
      <div className="editor-panel__head">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="eyebrow">Workspace</div>
            <h2 className="display mt-1 text-[19px]">Resume content</h2>
          </div>
          <span className="chip chip--success shrink-0">
            <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
            {completion.percent}% complete
          </span>
        </div>
        <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink-3">
          Every change is saved in this browser. Nothing is uploaded.
        </p>
      </div>

      <div className="editor-panel__body scroll-area">
        {blank ? (
          <button type="button" className="import-cta" onClick={onOpenImport}>
            <span className="import-cta__icon" aria-hidden="true">
              <FileUp size={17} />
            </span>
            <span className="import-cta__text">
              <strong>Upload your existing PDF</strong>
              <span>Turn a current CV into editable fields. Local-only, saved as a draft.</span>
            </span>
            <ArrowRight size={15} className="shrink-0" aria-hidden="true" />
          </button>
        ) : null}
        <PersonalForm />
        <div className="my-5 h-px bg-line" />
        <SectionList />
      </div>

      <div className="editor-panel__foot">
        <div className="completion">
          <div
            className="ring"
            style={{ ['--value' as string]: completion.percent }}
            role="img"
            aria-label={`${completion.percent} percent complete`}
          >
            <span>{completion.percent}%</span>
          </div>
          <div className="completion__text">
            <strong>
              {completion.filled} of {completion.total} details complete
            </strong>
            <span>
              {completion.essentialsMissing.length
                ? `Next: ${completion.essentialsMissing[0]}`
                : 'Ready for a final proofread and export.'}
            </span>
          </div>
          <Sparkles size={14} className="shrink-0 text-ink-3" aria-hidden="true" />
        </div>
      </div>
    </aside>
  )
}
