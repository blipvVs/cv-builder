import { useEffect, useState } from 'react'
import { FileUp } from 'lucide-react'
import { TopBar } from '@/components/layout/TopBar'
import { PanelResizer } from '@/components/layout/PanelResizer'
import { EditorPanel } from '@/components/editor/EditorPanel'
import { PreviewPane, triggerVectorPdf } from '@/components/preview/PreviewPane'
import { DesignPanel } from '@/components/design/DesignPanel'
import { Toaster, toast } from '@/components/ui/toast'
import { ImportDialog } from '@/components/editor/ImportDialog'
import { VersionManagerDialog } from '@/components/editor/VersionManagerDialog'
import { StorageNotice } from '@/components/app/StorageNotice'
import { WhatsNewDialog } from '@/components/app/WhatsNewDialog'
import { StorageFullBanner } from '@/components/app/StorageFullBanner'
import { useUiStore } from '@/store/useUiStore'
import { applyPageMeta } from '@/lib/pageMeta'
import { redo, markEditorMounted, saveSnapshot, saveSnapshotQuietly, undo, useResumeStore } from '@/store/useResumeStore'
import { useT } from '@/i18n'

const SUPPORTED_FILE = /\.(pdf|docx?|txt|md|json)$/i

export default function App() {
  const t = useT()
  // Registers the leave-page save. Called during render on purpose: the mount
  // effect below saves the initial document, and StrictMode runs render twice.
  markEditorMounted()
  const [versionsOpen, setVersionsOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [importFile, setImportFile] = useState<File | null>(null)
  const [dropping, setDropping] = useState(false)
  const designOpen = useUiStore((state) => state.designOpen)
  const setDesignOpen = useUiStore((state) => state.setDesignOpen)
  const mobileView = useUiStore((state) => state.mobileView)
  const activeVersionName = useResumeStore(
    (state) => state.versions.find((version) => version.id === state.activeVersionId)?.name,
  )

  useEffect(() => {
    // The editor is private data, not a landing page: drop the landing
    // canonical and keep the URL out of the index.
    applyPageMeta({ noindex: true })
  }, [])

  useEffect(() => {
    document.title = activeVersionName
      ? t('app.titleWithVersion', { name: activeVersionName })
      : t('app.title')
  }, [activeVersionName, t])

  const openImport = () => {
    setImportFile(null)
    setImportOpen(true)
  }

  const closeImport = (open: boolean) => {
    setImportOpen(open)
  }

  useEffect(() => {
    // The save badge in the top bar (`saveState === "error"`) is the surface
    // for a failure here; nothing is toast-ed at boot.
    saveSnapshotQuietly()
  }, [])

  // Drop a PDF (or DOCX/JSON) anywhere on the workspace to start importing it.
  useEffect(() => {
    if (importOpen) return
    let depth = 0

    const hasFiles = (event: DragEvent) =>
      Array.from(event.dataTransfer?.types ?? []).includes('Files')

    const onDragEnter = (event: DragEvent) => {
      if (!hasFiles(event)) return
      depth += 1
      setDropping(true)
    }
    const onDragOver = (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
    }
    const onDragLeave = (event: DragEvent) => {
      if (event.relatedTarget === null) {
        depth = 0
        setDropping(false)
        return
      }
      depth = Math.max(0, depth - 1)
      if (depth === 0) setDropping(false)
    }
    const onDrop = (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      depth = 0
      setDropping(false)
      const file = event.dataTransfer?.files?.[0]
      if (!file) return
      if (!SUPPORTED_FILE.test(file.name)) {
        toast(t('app.dropError'), 'danger')
        return
      }
      setVersionsOpen(false)
      setImportFile(file)
      setImportOpen(true)
    }

    window.addEventListener('dragenter', onDragEnter)
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('dragleave', onDragLeave)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragenter', onDragEnter)
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('dragleave', onDragLeave)
      window.removeEventListener('drop', onDrop)
    }
  }, [importOpen])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey
      const target = event.target as HTMLElement | null
      const typing = Boolean(target?.closest('input, textarea, select, [contenteditable="true"]'))

      if (event.key === 'Escape' && designOpen && !typing) {
        setDesignOpen(false)
        return
      }

      if (!mod) return
      const key = event.key.toLowerCase()

      if (key === 's') {
        event.preventDefault()
        void saveSnapshot().then((ok) => {
          toast(ok ? t('app.saved') : t('app.saveFailed'), ok ? 'success' : 'danger')
        })
        return
      }

      if (key === 'p') {
        event.preventDefault()
        triggerVectorPdf()
        return
      }

      if (!typing && key === 'z') {
        event.preventDefault()
        if (event.shiftKey) redo()
        else undo()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [designOpen, setDesignOpen, t])

  return (
    <div className="app-shell">
      <TopBar onOpenVersions={() => setVersionsOpen(true)} onOpenImport={openImport} />
      <StorageFullBanner onOpenVersions={() => setVersionsOpen(true)} />
      <StorageNotice />

      <main className="workspace" data-mobile-view={mobileView}>
        <EditorPanel onOpenImport={openImport} />
        <PanelResizer />
        <PreviewPane />
        {designOpen ? (
          <>
            <button
              type="button"
              className="design-scrim"
              aria-label={t('app.closeDesign')}
              onClick={() => setDesignOpen(false)}
            />
            <DesignPanel />
          </>
        ) : null}
      </main>

      <Toaster />
      <WhatsNewDialog />
      {dropping ? (
        <div className="drop-overlay" role="status" aria-live="polite">
          <div className="drop-overlay__card">
            <span className="drop-overlay__icon">
              <FileUp size={24} aria-hidden="true" />
            </span>
            <strong>{t('app.dropTitle')}</strong>
            <span>{t('app.dropBody')}</span>
          </div>
        </div>
      ) : null}
      <ImportDialog open={importOpen} onOpenChange={closeImport} initialFile={importFile} />
      <VersionManagerDialog
        open={versionsOpen}
        onOpenChange={setVersionsOpen}
        onOpenImport={() => {
          setVersionsOpen(false)
          openImport()
        }}
      />
    </div>
  )
}
