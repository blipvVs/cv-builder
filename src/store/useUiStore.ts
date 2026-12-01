import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type AppTheme = 'light' | 'dark'
export type EditorTab = 'content' | 'design'
export type MobileView = 'edit' | 'preview'
export type SaveState = 'idle' | 'dirty' | 'saving' | 'saved' | 'error'
/** Why the last save failed, when the reason changes what the person can do. */
export type SaveError = 'quota' | null

interface UiState {
  theme: AppTheme
  editorTab: EditorTab
  designOpen: boolean
  zoom: number
  fitRequest: number
  mobileView: MobileView
  /** Click-to-edit directly on the preview paper. */
  inlineEdit: boolean
  /** Width of the left editor panel, in CSS pixels. */
  editorWidth: number
  /** Measured page count of the active resume; 0 while it cannot be measured. */
  pageCount: number
  /**
   * Expanded/collapsed section cards, keyed by section id. Kept in memory only
   * (never persisted) so a tab switch inside one session keeps the editor
   * state while a reload still starts from the content heuristics.
   */
  sectionOpen: Record<string, boolean>
  /** Last scroll offset of the editor panel, restored when it is shown again. */
  editorScrollTop: number
  /** A one-click PDF export is running; both export buttons show it. */
  pdfBusy: boolean
  lastSavedAt: number | null
  saveState: SaveState
  saveError: SaveError
  setTheme: (theme: AppTheme) => void
  toggleTheme: () => void
  setEditorTab: (tab: EditorTab) => void
  setDesignOpen: (open: boolean) => void
  setZoom: (zoom: number) => void
  requestFit: () => void
  setMobileView: (view: MobileView) => void
  setInlineEdit: (enabled: boolean) => void
  setEditorWidth: (width: number) => void
  setPageCount: (count: number) => void
  setSectionOpen: (id: string, open: boolean) => void
  setEditorScrollTop: (top: number) => void
  setPdfBusy: (busy: boolean) => void
  setLastSaved: (timestamp: number) => void
  setSaveState: (state: SaveState) => void
  setSaveError: (error: SaveError) => void
}

const prefersDark =
  typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      theme: prefersDark ? 'dark' : 'light',
      editorTab: 'content',
      designOpen: false,
      zoom: 0.85,
      fitRequest: 0,
      mobileView: 'edit',
      inlineEdit: true,
      editorWidth: 468,
      pageCount: 0,
      sectionOpen: {},
      editorScrollTop: 0,
      pdfBusy: false,
      lastSavedAt: null,
      saveState: 'idle',
      saveError: null,
      setTheme: (theme) => set({ theme }),
      toggleTheme: () => set((state) => ({ theme: state.theme === 'dark' ? 'light' : 'dark' })),
      setEditorTab: (editorTab) => set({ editorTab, designOpen: editorTab === 'design' }),
      setDesignOpen: (designOpen) =>
        set(designOpen ? { designOpen, editorTab: 'design' } : { designOpen, editorTab: 'content' }),
      setZoom: (zoom) => set({ zoom }),
      requestFit: () => set((state) => ({ fitRequest: state.fitRequest + 1 })),
      setMobileView: (mobileView) => set({ mobileView }),
      setInlineEdit: (inlineEdit) => set({ inlineEdit }),
      setEditorWidth: (editorWidth) => set({ editorWidth }),
      setPageCount: (pageCount) => set({ pageCount }),
      setSectionOpen: (id, open) =>
        set((state) => ({ sectionOpen: { ...state.sectionOpen, [id]: open } })),
      setEditorScrollTop: (editorScrollTop) => set({ editorScrollTop }),
      setPdfBusy: (pdfBusy) => set({ pdfBusy }),
      setLastSaved: (lastSavedAt) => set({ lastSavedAt, saveState: 'saved', saveError: null }),
      setSaveState: (saveState) => set({ saveState }),
      setSaveError: (saveError) => set({ saveError }),
    }),
    {
      name: 'cvbuilder.ui.v1',
      partialize: (state) => ({
        theme: state.theme,
        zoom: state.zoom,
        inlineEdit: state.inlineEdit,
        editorWidth: state.editorWidth,
      }),
    },
  ),
)
