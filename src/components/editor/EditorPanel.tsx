import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { ArrowRight, FileUp, Sparkles } from 'lucide-react'
import { useResumeStore } from '@/store/useResumeStore'
import { useUiStore } from '@/store/useUiStore'
import { computeCompletion } from '@/lib/completion'
import { PersonalForm } from '@/components/editor/PersonalForm'
import { SectionList } from '@/components/editor/SectionList'
import { useT } from '@/i18n'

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
  const t = useT()
  const data = useResumeStore((state) => state.data)
  const editorWidth = useUiStore((state) => state.editorWidth)
  const setEditorWidth = useUiStore((state) => state.setEditorWidth)
  const mobileView = useUiStore((state) => state.mobileView)
  const setEditorScrollTop = useUiStore((state) => state.setEditorScrollTop)
  const editorFocus = useUiStore((state) => state.editorFocus)
  const scrollRef = useRef<HTMLDivElement>(null)
  const completion = useMemo(() => computeCompletion(data), [data])
  const blank = useMemo(() => isEmptyResume(data), [data])

  // Restore the editor's scroll offset after it mounts or after the mobile
  // Edit/Preview switch hides it (`display: none` resets scrollTop) and shows
  // it again. One frame is enough: the section cards are already painted.
  useLayoutEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const node = scrollRef.current
      if (!node) return
      const target = useUiStore.getState().editorScrollTop
      if (Math.abs(node.scrollTop - target) > 1) node.scrollTop = target
    })
    return () => window.cancelAnimationFrame(frame)
  }, [mobileView])

  // Clicking a block on the canvas brings the matching part of this panel into
  // view, so editing the bottom of the CV never fights a panel still showing
  // "Profile". The scroll is measured from live rects, not offsetTop: the cards
  // sit inside dnd-kit transforms and nested wrappers.
  useEffect(() => {
    if (!editorFocus) return
    const node = scrollRef.current
    // Hidden on mobile while previewing: nothing to scroll and 0 height would
    // clamp to the top, which the restore effect above would then persist.
    if (!node || node.clientHeight === 0) return
    const target = node.querySelector<HTMLElement>(
      `[data-section-id="${CSS.escape(editorFocus.id)}"]`,
    )
    if (!target) return
    const containerTop = node.getBoundingClientRect().top
    const top = target.getBoundingClientRect().top - containerTop + node.scrollTop
    // Already at the top of the panel: leave the scroll position alone instead
    // of re-aligning on every click inside the same block.
    if (Math.abs(top - node.scrollTop) < 8) return
    node.scrollTo({ top: Math.max(0, top - 8), behavior: 'smooth' })
  }, [editorFocus])

  const onScroll = () => {
    const node = scrollRef.current
    // While the panel is hidden its clientHeight is 0 and browsers clamp
    // scrollTop to 0; saving that would erase the position we want back.
    if (!node || node.clientHeight === 0) return
    setEditorScrollTop(node.scrollTop)
  }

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
      aria-label={t('editor.ariaLabel')}
      style={{ ['--editor-width' as string]: `${editorWidth}px` }}
    >
      <div className="editor-panel__head">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="eyebrow">{t('editor.workspace')}</div>
            <h2 className="display mt-1 text-[19px]">{t('editor.heading')}</h2>
          </div>
          <span className="chip chip--success shrink-0">
            <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
            {t('editor.percentComplete', { percent: completion.percent })}
          </span>
        </div>
        <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink-3">
          {t('editor.savedHint')}
        </p>
      </div>

      <div className="editor-panel__body scroll-area" ref={scrollRef} onScroll={onScroll}>
        {blank ? (
          <button type="button" className="import-cta" onClick={onOpenImport}>
            <span className="import-cta__icon" aria-hidden="true">
              <FileUp size={17} />
            </span>
            <span className="import-cta__text">
              <strong>{t('editor.uploadCta')}</strong>
              <span>{t('editor.uploadCtaBody')}</span>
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
            aria-label={t('editor.percentAria', { percent: completion.percent })}
          >
            <span>{completion.percent}%</span>
          </div>
          <div className="completion__text">
            <strong>
              {t('editor.detailsComplete', {
                filled: completion.filled,
                total: completion.total,
              })}
            </strong>
            <span>
              {completion.essentialsMissing.length
                ? t('editor.next', { item: t(completion.essentialsMissing[0]) })
                : t('editor.ready')}
            </span>
          </div>
          <Sparkles size={14} className="shrink-0 text-ink-3" aria-hidden="true" />
        </div>
      </div>
    </aside>
  )
}
