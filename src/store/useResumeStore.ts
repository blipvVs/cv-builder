import { arrayMove } from '@dnd-kit/sortable'
import { temporal } from 'zundo'
import { create } from 'zustand'
import { DEFAULT_THEME, SECTION_LABELS } from '@/lib/constants'
import {
  createBlankResume,
  createItem,
  createSampleResume,
  createSection,
  isPristineBlankResume,
  isSeedDemoResume,
} from '@/lib/sampleData'
import type {
  ImportSource,
  PersonalDetails,
  PersonalLink,
  ResumeData,
  ResumeItem,
  ResumeSection,
  ResumeVersion,
  SectionType,
  Skill,
  TemplateId,
  ThemeConfig,
} from '@/types/resume'
import { safePhotoDataUrl, uid } from '@/lib/utils'
import {
  getBootScope,
  getPreloadedState,
  persistState,
  requestPersistentStorage,
  type StoredState,
} from '@/lib/storage'
import { isSnapshotFresh, pruneExpiredSnapshots, snapshotFromVersion } from '@/lib/versionSnapshots'
import { canAddVersion, documentLimitFor, uniqueVersionName } from '@/lib/versionLimits'
import { sameScope } from '@/lib/storageScope'
import { useUiStore } from '@/store/useUiStore'

interface ImportResumeOptions {
  sourceFileName?: string
  sourceType?: ImportSource
  replaceVersionId?: string
}

/**
 * `missing`: no snapshot at all (old draft, or already restored twice).
 * `expired`: a snapshot exists but is past the 30-day window, so it is refused
 * and the caller should repaint — the data is still in the store untouched.
 */
export type RestoreSnapshotResult = 'ok' | 'missing' | 'expired'

interface ResumeState {
  /** Drafts this workspace may hold: 5 for an account, 1 signed out. */
  documentLimit: number
  data: ResumeData
  theme: ThemeConfig
  versions: ResumeVersion[]
  activeVersionId: string
  updatePersonal: (patch: Partial<PersonalDetails>) => void
  addPersonalLink: () => string
  updatePersonalLink: (linkId: string, patch: Partial<PersonalLink>) => void
  removePersonalLink: (linkId: string) => void
  updateTheme: (patch: Partial<ThemeConfig>) => void
  resetTheme: () => void
  updateSection: (sectionId: string, patch: Partial<ResumeSection>) => void
  addSection: (type: SectionType, title?: string) => void
  removeSection: (sectionId: string) => void
  duplicateSection: (sectionId: string) => void
  toggleSection: (sectionId: string) => void
  reorderSections: (activeId: string, overId: string) => void
  addItem: (sectionId: string) => void
  updateItem: (sectionId: string, itemId: string, patch: Partial<ResumeItem>) => void
  removeItem: (sectionId: string, itemId: string) => void
  duplicateItem: (sectionId: string, itemId: string) => void
  toggleItem: (sectionId: string, itemId: string) => void
  reorderItems: (sectionId: string, activeId: string, overId: string) => void
  moveItem: (fromSectionId: string, itemId: string, toSectionId: string, beforeItemId?: string) => void
  addSkill: (sectionId: string, itemId: string, name: string) => void
  updateSkill: (sectionId: string, itemId: string, skillId: string, patch: Partial<Skill>) => void
  removeSkill: (sectionId: string, itemId: string, skillId: string) => void
  importResume: (
    data: ResumeData,
    theme?: ThemeConfig,
    name?: string,
    options?: ImportResumeOptions,
  ) => void
  /** Adds a draft without switching to it; `null` when the cap is reached. */
  saveImportDraft: (
    data: ResumeData,
    theme: ThemeConfig,
    name: string,
    options: { sourceFileName?: string; sourceType?: ImportSource },
  ) => string | null
  resetActiveResume: () => void
  /** Deletes every draft (and their previous snapshots) and restores the
   *  workspace a first visit would open. The caller persists straight away. */
  resetWorkspace: () => void
  /** `false` when the soft cap is reached — the caller must say so. */
  createVersion: (
    kind: 'blank' | 'duplicate' | 'sample',
    options?: { template?: TemplateId },
  ) => boolean
  switchVersion: (versionId: string) => void
  renameVersion: (versionId: string, name: string) => void
  /** `false` when the soft cap is reached — the caller must say so. */
  duplicateVersion: (versionId: string) => boolean
  deleteVersion: (versionId: string) => void
  /** Swap the draft with its `previous` snapshot; the swap itself is undoable
   *  by pressing again, not through the undo stack. */
  restoreSnapshot: (versionId: string) => RestoreSnapshotResult
}

function defaultItemFor(section: ResumeSection): ResumeItem {
  const base = createItem()
  if (section.type === 'skills') return { ...base, title: '' }
  if (section.type === 'languages') return { ...base, title: '' }
  return base
}

/**
 * Seeded layout version. Bumped when the shape a first visit gets changes, so
 * a stored workspace is upgraded once instead of being re-checked on every
 * boot. v3 = the demo CV, drawn as placeholders (v2 seeded the blank frame,
 * v1 the demo CV with no placeholder treatment).
 */
const SEED_LAYOUT = 3

function seededVersions(): { versions: ResumeVersion[]; activeVersionId: string; data: ResumeData; theme: ThemeConfig } {
  const now = Date.now()
  // A first visit opens on the demo CV: the frame and the sample content give
  // the page something to look at, and every field still holding the demo's
  // words is drawn as a pale placeholder (see `samplePlaceholder`). The first
  // keystroke replaces it; deleting a field leaves it empty, never demo text
  // again. `origin: 'sample'` keeps that behaviour after the name is replaced.
  const sample: ResumeVersion = {
    id: 'ver_default',
    name: 'My Resume',
    updatedAt: now,
    data: createSampleResume(),
    theme: { ...DEFAULT_THEME, pageLimit: 1 },
    origin: 'sample',
  }
  return {
    versions: [sample],
    activeVersionId: sample.id,
    data: structuredClone(sample.data),
    theme: { ...sample.theme },
  }
}

function hydrate(): { versions: ResumeVersion[]; activeVersionId: string; data: ResumeData; theme: ThemeConfig } {
  try {
    const stored = getPreloadedState()
    if (!stored) return seededVersions()
    // One-page resumes only — ignore older stored budgets of 0 or 2.
    let versions: ResumeVersion[] = stored.versions.map((version) => ({
      ...version,
      data: {
        ...version.data,
        personal: {
          ...version.data.personal,
          photo: safePhotoDataUrl(version.data.personal.photo),
        },
      },
      theme: { ...DEFAULT_THEME, ...version.theme, pageLimit: 1 as const },
    }))
    // Builds before v0.4.6 seeded either the demo CV or (v0.4.5) the blank
    // frame. Replace only the drafts that are still exactly one of those and
    // were never edited (`seed` is written back by the next save). Real drafts
    // and imports are never rewritten.
    if (stored.seed !== SEED_LAYOUT) {
      const seedIds = new Set(
        versions
          .filter(
            (version) =>
              !version.importedAt &&
              !version.sourceType &&
              (isSeedDemoResume(version.data) || isPristineBlankResume(version.data)),
          )
          .map((version) => version.id),
      )
      if (seedIds.size > 0 && seedIds.size === versions.length) {
        return { ...seededVersions() }
      }
      if (seedIds.size > 0) {
        const taken = versions.filter((v) => !seedIds.has(v.id)).map((v) => v.name)
        const sampleName = uniqueVersionName('My Resume', taken)
        versions = versions.map((version) =>
          seedIds.has(version.id)
            ? {
                ...version,
                name: sampleName,
                data: createSampleResume(),
                theme: { ...DEFAULT_THEME, pageLimit: 1 },
                origin: 'sample' as const,
              }
            : version,
        )
      }
    }
    const active = versions.find((version) => version.id === stored.activeVersionId) ?? versions[0]
    if (!active?.data?.personal || !Array.isArray(active.data.sections)) return seededVersions()
    return {
      versions,
      activeVersionId: active.id,
      data: structuredClone(active.data),
      theme: { ...DEFAULT_THEME, ...active.theme },
    }
  } catch {
    return seededVersions()
  }
}

const initial = hydrate()

/**
 * The undo stack is debounced so typing a word is one step, not forty. A
 * version-level action (overwrite, restore, switch) clears both the stack and
 * this pending entry — otherwise the 400 ms callback fires after `clear()` and
 * quietly re-adds the content the action just replaced.
 */
let historyTimer: ReturnType<typeof setTimeout> | undefined
let historyGeneration = 0

/**
 * The workspace this store was hydrated from. `persistState` always writes to
 * the database chosen at boot, so if these ever disagree the only explanation
 * is an in-page account switch — which must not exist. Refuse to write rather
 * than risk copying one person's document into another's workspace.
 */
const hydratedScope = getBootScope()

export const useResumeStore = create<ResumeState>()(
  temporal(
    (set, get) => ({
      ...initial,
      documentLimit: documentLimitFor(getBootScope().kind === 'user' ? 'account' : 'guest'),

      updatePersonal: (patch) =>
        set((state) => ({ data: { ...state.data, personal: { ...state.data.personal, ...patch } } })),

      addPersonalLink: () => {
        const id = uid('link')
        set((state) => ({
          data: {
            ...state.data,
            personal: {
              ...state.data.personal,
              links: [...(state.data.personal.links ?? []), { id, label: '', url: '' }],
            },
          },
        }))
        return id
      },

      updatePersonalLink: (linkId, patch) =>
        set((state) => ({
          data: {
            ...state.data,
            personal: {
              ...state.data.personal,
              links: (state.data.personal.links ?? []).map((link) =>
                link.id === linkId ? { ...link, ...patch } : link,
              ),
            },
          },
        })),

      removePersonalLink: (linkId) =>
        set((state) => ({
          data: {
            ...state.data,
            personal: {
              ...state.data.personal,
              links: (state.data.personal.links ?? []).filter((link) => link.id !== linkId),
            },
          },
        })),

      updateTheme: (patch) => set((state) => ({ theme: { ...state.theme, ...patch } })),

      resetTheme: () => set({ theme: { ...DEFAULT_THEME } }),

      updateSection: (sectionId, patch) =>
        set((state) => ({
          data: {
            ...state.data,
            sections: state.data.sections.map((section) =>
              section.id === sectionId ? { ...section, ...patch } : section,
            ),
          },
        })),

      addSection: (type, title) =>
        set((state) => {
          const restricted = type === 'summary' || type === 'skills'
          if (restricted && state.data.sections.some((section) => section.type === type)) return state
          const section = createSection(type, title ?? SECTION_LABELS[type])
          if (type === 'skills') {
            section.items = [{ ...createItem(), title: 'Core Skills' }]
          }
          if (type === 'custom') {
            section.layout = 'timeline'
            section.items = [createItem()]
          }
          return {
            data: {
              ...state.data,
              sections: [...state.data.sections, section],
            },
          }
        }),

      removeSection: (sectionId) =>
        set((state) => ({
          data: { ...state.data, sections: state.data.sections.filter((section) => section.id !== sectionId) },
        })),

      duplicateSection: (sectionId) =>
        set((state) => {
          const index = state.data.sections.findIndex((section) => section.id === sectionId)
          if (index < 0) return state
          const source = state.data.sections[index]
          const clone = structuredClone(source)
          clone.id = uid('section')
          clone.title = `${source.title} Copy`
          clone.items = clone.items.map((entry) => ({
            ...entry,
            id: uid('item'),
            skills: entry.skills.map((skill) => ({ ...skill, id: uid('skill') })),
          }))
          const sections = [...state.data.sections]
          sections.splice(index + 1, 0, clone)
          return { data: { ...state.data, sections } }
        }),

      toggleSection: (sectionId) =>
        set((state) => ({
          data: {
            ...state.data,
            sections: state.data.sections.map((section) =>
              section.id === sectionId ? { ...section, visible: !section.visible } : section,
            ),
          },
        })),

      reorderSections: (activeId, overId) =>
        set((state) => {
          const oldIndex = state.data.sections.findIndex((section) => section.id === activeId)
          const newIndex = state.data.sections.findIndex((section) => section.id === overId)
          if (oldIndex < 0 || newIndex < 0) return state
          return {
            data: { ...state.data, sections: arrayMove(state.data.sections, oldIndex, newIndex) },
          }
        }),

      addItem: (sectionId) =>
        set((state) => ({
          data: {
            ...state.data,
            sections: state.data.sections.map((section) =>
              section.id === sectionId
                ? { ...section, items: [...section.items, defaultItemFor(section)] }
                : section,
            ),
          },
        })),

      updateItem: (sectionId, itemId, patch) =>
        set((state) => ({
          data: {
            ...state.data,
            sections: state.data.sections.map((section) =>
              section.id === sectionId
                ? {
                    ...section,
                    items: section.items.map((entry) =>
                      entry.id === itemId ? { ...entry, ...patch } : entry,
                    ),
                  }
                : section,
            ),
          },
        })),

      removeItem: (sectionId, itemId) =>
        set((state) => ({
          data: {
            ...state.data,
            sections: state.data.sections.map((section) =>
              section.id === sectionId
                ? { ...section, items: section.items.filter((entry) => entry.id !== itemId) }
                : section,
            ),
          },
        })),

      duplicateItem: (sectionId, itemId) =>
        set((state) => ({
          data: {
            ...state.data,
            sections: state.data.sections.map((section) => {
              if (section.id !== sectionId) return section
              const index = section.items.findIndex((entry) => entry.id === itemId)
              if (index < 0) return section
              const clone = structuredClone(section.items[index])
              clone.id = uid('item')
              clone.skills = clone.skills.map((entry) => ({ ...entry, id: uid('skill') }))
              const items = [...section.items]
              items.splice(index + 1, 0, clone)
              return { ...section, items }
            }),
          },
        })),

      toggleItem: (sectionId, itemId) =>
        set((state) => ({
          data: {
            ...state.data,
            sections: state.data.sections.map((section) =>
              section.id === sectionId
                ? {
                    ...section,
                    items: section.items.map((entry) =>
                      entry.id === itemId ? { ...entry, visible: !entry.visible } : entry,
                    ),
                  }
                : section,
            ),
          },
        })),

      reorderItems: (sectionId, activeId, overId) =>
        set((state) => ({
          data: {
            ...state.data,
            sections: state.data.sections.map((section) => {
              if (section.id !== sectionId) return section
              const oldIndex = section.items.findIndex((entry) => entry.id === activeId)
              const newIndex = section.items.findIndex((entry) => entry.id === overId)
              if (oldIndex < 0 || newIndex < 0) return section
              return { ...section, items: arrayMove(section.items, oldIndex, newIndex) }
            }),
          },
        })),

      moveItem: (fromSectionId, itemId, toSectionId, beforeItemId) =>
        set((state) => {
          if (fromSectionId === toSectionId) return state
          const source = state.data.sections.find((section) => section.id === fromSectionId)
          const target = state.data.sections.find((section) => section.id === toSectionId)
          const item = source?.items.find((entry) => entry.id === itemId)
          if (!source || !target || !item) return state

          const nextTargetItems = [...target.items]
          const insertAt = beforeItemId
            ? nextTargetItems.findIndex((entry) => entry.id === beforeItemId)
            : nextTargetItems.length
          nextTargetItems.splice(insertAt >= 0 ? insertAt : nextTargetItems.length, 0, item)

          return {
            data: {
              ...state.data,
              sections: state.data.sections.map((section) => {
                if (section.id === fromSectionId) {
                  return { ...section, items: section.items.filter((entry) => entry.id !== itemId) }
                }
                if (section.id === toSectionId) {
                  return { ...section, items: nextTargetItems }
                }
                return section
              }),
            },
          }
        }),

      addSkill: (sectionId, itemId, name) =>
        set((state) => {
          const clean = name.trim()
          if (!clean) return state
          return {
            data: {
              ...state.data,
              sections: state.data.sections.map((section) =>
                section.id === sectionId
                  ? {
                      ...section,
                      items: section.items.map((entry) =>
                        entry.id === itemId
                          ? {
                              ...entry,
                              skills: [
                                ...entry.skills,
                                { id: uid('skill'), name: clean, level: 'hidden' as const },
                              ],
                            }
                          : entry,
                      ),
                    }
                  : section,
              ),
            },
          }
        }),

      updateSkill: (sectionId, itemId, skillId, patch) =>
        set((state) => ({
          data: {
            ...state.data,
            sections: state.data.sections.map((section) =>
              section.id === sectionId
                ? {
                    ...section,
                    items: section.items.map((entry) =>
                      entry.id === itemId
                        ? {
                            ...entry,
                            skills: entry.skills.map((entrySkill) =>
                              entrySkill.id === skillId ? { ...entrySkill, ...patch } : entrySkill,
                            ),
                          }
                        : entry,
                    ),
                  }
                : section,
            ),
          },
        })),

      removeSkill: (sectionId, itemId, skillId) =>
        set((state) => ({
          data: {
            ...state.data,
            sections: state.data.sections.map((section) =>
              section.id === sectionId
                ? {
                    ...section,
                    items: section.items.map((entry) =>
                      entry.id === itemId
                        ? { ...entry, skills: entry.skills.filter((entrySkill) => entrySkill.id !== skillId) }
                        : entry,
                    ),
                  }
                : section,
            ),
          },
        })),

      importResume: (data, theme, name, options) => {
        const current = get()
        const now = Date.now()
        const replaceId = options?.replaceVersionId

        if (replaceId) {
          const existing = current.versions.find((version) => version.id === replaceId)
          if (existing) {
            // The snapshot must hold what the person was actually looking at.
            // `versions[]` can lag behind by a debounce, so for the open draft
            // the live `state.data` wins — backing up `existing.data` here is
            // how an overwrite would silently protect an older edit.
            const live = replaceId === current.activeVersionId
            const liveData = live ? current.data : existing.data
            const liveTheme = live ? current.theme : existing.theme

            const nextVersion: ResumeVersion = {
              ...existing,
              updatedAt: now,
              data: structuredClone(data),
              theme: { ...(theme ?? existing.theme) },
              sourceFileName: options?.sourceFileName ?? existing.sourceFileName,
              sourceType: options?.sourceType ?? existing.sourceType ?? 'manual',
              importedAt: now,
              previous: snapshotFromVersion(
                {
                  name: existing.name,
                  data: liveData,
                  theme: liveTheme,
                  updatedAt: existing.updatedAt,
                  sourceFileName: existing.sourceFileName,
                  sourceType: existing.sourceType,
                },
                'import-overwrite',
                existing.updatedAt,
                now,
              ),
            }
            set({
              versions: current.versions.map((version) =>
                version.id === replaceId ? nextVersion : version,
              ),
              activeVersionId: replaceId,
              data: structuredClone(nextVersion.data),
              theme: { ...nextVersion.theme },
            })
            // Undo is seconds-scale; the snapshot is the 30-day way back. If the
            // overwrite stayed in history, Cmd+Z would fight the snapshot.
            clearHistory()
            return
          }
        }

        // The store is the last line of defence: a caller that forgot its own
        // check must not be able to create a sixth CV.
        if (!canAddVersion(current.versions.length, current.documentLimit)) return
        const id = uid('ver')
        const version: ResumeVersion = {
          id,
          name: name ?? (`${data.personal.fullName || 'Imported'} Resume`),
          updatedAt: now,
          data: structuredClone(data),
          theme: { ...(theme ?? current.theme) },
          sourceFileName: options?.sourceFileName,
          sourceType: options?.sourceType ?? 'manual',
          importedAt: now,
        }
        set({
          versions: [...current.versions, version],
          activeVersionId: id,
          data: structuredClone(version.data),
          theme: { ...version.theme },
        })
        clearHistory()
      },

      saveImportDraft: (data, theme, name, options) => {
        const current = get()
        // Soft cap: a parsed upload must not become a 31st draft. Returning
        // null (rather than silently doing nothing) lets the dialog show the
        // actionable limit notice instead of "draft saved".
        if (!canAddVersion(current.versions.length, current.documentLimit)) return null
        const id = uid('ver')
        const now = Date.now()
        const version: ResumeVersion = {
          id,
          name,
          updatedAt: now,
          data: structuredClone(data),
          theme: { ...theme },
          sourceFileName: options.sourceFileName,
          sourceType: options.sourceType ?? 'manual',
          importedAt: now,
        }
        set({ versions: [...current.versions, version] })
        return id
      },

      /**
       * Back to what a first visit opens — the demo CV with its placeholder
       * treatment — not an empty frame. "New blank" is the way to get one.
       */
      resetActiveResume: () => {
        set({ data: createSampleResume(), theme: { ...DEFAULT_THEME, pageLimit: 1 } })
      },

      /**
       * A full clear has to replace the drafts, not edit them: previous
       * snapshots hold copies of the old CV, so they must go with it. Seeding
       * the same shapes a first visit gets means the page lands on something
       * editable instead of an empty editor the person cannot leave.
       */
      resetWorkspace: () => {
        const fresh = seededVersions()
        set({
          versions: fresh.versions,
          activeVersionId: fresh.activeVersionId,
          data: structuredClone(fresh.data),
          theme: { ...fresh.theme },
        })
        clearHistory()
      },

      createVersion: (kind, options) => {
        const state = get()
        // One guard for blank, sample and duplicate: all three add a draft.
        // Overwrites never reach here.
        if (!canAddVersion(state.versions.length, state.documentLimit)) return false
        const base = state.versions.map((version) =>
          version.id === state.activeVersionId
            ? { ...version, data: state.data, theme: state.theme, updatedAt: Date.now() }
            : version,
        )
        const id = uid('ver')
        const data =
          kind === 'blank'
            ? createBlankResume()
            : kind === 'sample'
              ? createSampleResume()
              : structuredClone(state.data)
        const nameBase = kind === 'blank' ? 'Untitled Resume' : kind === 'sample' ? 'Sample Resume' : `${state.data.personal.fullName || 'Resume'} Copy`
        const name = uniqueVersionName(
          nameBase,
          base.map((version) => version.name),
        )
        const version: ResumeVersion = {
          id,
          name,
          updatedAt: Date.now(),
          data: structuredClone(data),
          theme:
            kind === 'duplicate'
              ? { ...state.theme }
              : {
                  ...DEFAULT_THEME,
                  pageLimit: 1,
                  template: options?.template ?? DEFAULT_THEME.template,
                },
          origin: kind,
        }
        set({
          versions: [...base, version],
          activeVersionId: id,
          data: structuredClone(version.data),
          theme: { ...version.theme },
        })
        clearHistory()
        return true
      },

      switchVersion: (versionId) => {
        const state = get()
        if (versionId === state.activeVersionId) return
        const target = state.versions.find((version) => version.id === versionId)
        if (!target) return
        const versions = state.versions.map((version) =>
          version.id === state.activeVersionId
            ? { ...version, data: state.data, theme: state.theme, updatedAt: Date.now() }
            : version,
        )
        set({
          versions,
          activeVersionId: versionId,
          data: structuredClone(target.data),
          theme: { ...DEFAULT_THEME, ...target.theme },
        })
        clearHistory()
      },

      renameVersion: (versionId, name) =>
        set((state) => ({
          versions: state.versions.map((version) =>
            version.id === versionId ? { ...version, name: name.trim() || version.name } : version,
          ),
        })),

      duplicateVersion: (versionId) => {
        const state = get()
        if (!canAddVersion(state.versions.length, state.documentLimit)) return false
        const source = state.versions.find((version) => version.id === versionId)
        if (!source) return false
        const data = versionId === state.activeVersionId ? state.data : source.data
        const theme = versionId === state.activeVersionId ? state.theme : source.theme
        const id = uid('ver')
        // No `previous` on purpose: the copy is a new draft, and carrying the
        // source's old snapshot over would offer to "restore" someone else's
        // content into it.
        const version: ResumeVersion = {
          id,
          name: uniqueVersionName(
            `${source.name} Copy`,
            state.versions.map((version) => version.name),
          ),
          updatedAt: Date.now(),
          data: structuredClone(data),
          theme: { ...theme },
          origin: 'duplicate',
        }
        set({ versions: [...state.versions, version] })
        return true
      },

      deleteVersion: (versionId) => {
        const state = get()
        if (state.versions.length <= 1) return
        const versions = state.versions.filter((version) => version.id !== versionId)
        if (versionId !== state.activeVersionId) {
          set({ versions })
          return
        }
        const next = versions[0]
        set({
          versions,
          activeVersionId: next.id,
          data: structuredClone(next.data),
          theme: { ...DEFAULT_THEME, ...next.theme },
        })
        clearHistory()
      },

      /**
       * Swap a draft with its previous snapshot. The content that is on the
       * page right now becomes the new `previous`, so pressing again walks
       * back to it — this is a swap, never a one-way overwrite.
       *
       * Undo is cleared: the undo stack only carries `data`/`theme`, so letting
       * it survive would move the page to one side of the swap while
       * `previous` already moved to the other. The way back is the button.
       *
       * This only changes the store. The caller persists straight away — the
       * drafts dialog awaits `saveSnapshot()` in the same handler — so a reload
       * immediately after a restore still sees it.
       */
      restoreSnapshot: (versionId) => {
        const state = get()
        const target = state.versions.find((version) => version.id === versionId)
        if (!target?.previous) return 'missing'

        const now = Date.now()
        // A tab left open past the TTL can still show the button; refuse here
        // as well, so an expired copy is never presented as restorable.
        if (!isSnapshotFresh(target.previous, now)) return 'expired'

        const active = versionId === state.activeVersionId
        const liveData = active ? state.data : target.data
        const liveTheme = active ? state.theme : target.theme
        const snapshot = target.previous

        const restored: ResumeVersion = {
          ...target,
          updatedAt: now,
          data: structuredClone(snapshot.data),
          theme: { ...snapshot.theme },
          name: snapshot.name,
          sourceFileName: snapshot.sourceFileName,
          sourceType: snapshot.sourceType,
          previous: snapshotFromVersion(
            {
              name: target.name,
              data: liveData,
              theme: liveTheme,
              updatedAt: now,
              sourceFileName: target.sourceFileName,
              sourceType: target.sourceType,
            },
            'restore',
            now,
            now,
          ),
        }

        const versions = state.versions.map((version) =>
          version.id === versionId ? restored : version,
        )
        set(
          active
            ? {
                versions,
                data: structuredClone(restored.data),
                theme: { ...restored.theme },
              }
            : { versions },
        )
        clearHistory()
        return 'ok'
      },
    }),
    {
      limit: 80,
      partialize: (state) => ({ data: state.data, theme: state.theme }),
      handleSet: (handleSet) => (state) => {
        clearTimeout(historyTimer)
        const generation = historyGeneration
        historyTimer = setTimeout(() => {
          if (generation === historyGeneration) handleSet(state)
        }, 400)
      },
    },
  ),
)

export type { ResumeState }

export const clearHistory = () => {
  historyGeneration += 1
  clearTimeout(historyTimer)
  useResumeStore.temporal.getState().clear()
}

export function undo() {
  useResumeStore.temporal.getState().undo()
}

export function redo() {
  useResumeStore.temporal.getState().redo()
}

/** Whether a failed IndexedDB write is the browser telling us it is full. */
function isQuotaError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const name = (error as { name?: unknown }).name
  const code = (error as { code?: unknown }).code
  return (
    name === 'QuotaExceededError' ||
    name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    code === 22 ||
    code === 1014
  )
}

/** Persist the live document into its saved version and write IndexedDB. */
export async function saveSnapshot(): Promise<boolean> {
  // Before the editor mounts there is no document anyone is editing: the store
  // only holds the preloaded shapes. Writing here is how a gate reload or a
  // sign-out used to recreate a workspace it had just removed, so refuse it.
  if (!editorMounted) return false

  if (!sameScope(getBootScope(), hydratedScope)) {
    console.warn(
      'Refusing to save: the open workspace no longer matches the account this page booted for.',
    )
    useUiStore.getState().setSaveState('error')
    return false
  }

  const state = useResumeStore.getState()
  const versions = state.versions.map((version) =>
    version.id === state.activeVersionId
      ? { ...version, data: state.data, theme: state.theme, updatedAt: Date.now() }
      : version,
  )
  const payload: StoredState = {
    version: 1,
    versions,
    activeVersionId: state.activeVersionId,
    seed: SEED_LAYOUT,
  }
  // 30-day cleanup happens here, after both guards above: a long-lived tab
  // otherwise keeps an expired copy forever, and cleanup before the guards
  // could touch a workspace this page never opened.
  const pruned = pruneExpiredSnapshots(payload, Date.now())
  useUiStore.getState().setSaveState('saving')
  try {
    await persistState(pruned.state)
    useUiStore.getState().setLastSaved(Date.now())
    void requestPersistentStorage()
    return true
  } catch (error) {
    console.warn('Could not save resume to IndexedDB', error)
    useUiStore.getState().setSaveState('error')
    // Storage-full is the only failure the person can act on. Anything else
    // keeps the plain "could not save" badge instead of a wrong explanation.
    useUiStore.getState().setSaveError(isQuotaError(error) ? 'quota' : null)
    return false
  }
}

/**
 * Fire-and-forget save for paths with no button to report to (boot, the
 * autosave timer, pagehide). `saveSnapshot` resolves to `false` instead of
 * rejecting, so the failure still reaches the UI through `saveState`; the
 * `.then` is here so a rejection thrown outside its try block can never surface
 * as an unhandled promise rejection.
 */
export function saveSnapshotQuietly(): void {
  void saveSnapshot().then(undefined, (error: unknown) => {
    console.warn('Could not save resume to IndexedDB', error)
  })
}

let saveTimer: ReturnType<typeof setTimeout> | undefined
let commitTimer: ReturnType<typeof setTimeout> | undefined

/**
 * Set once the editor actually renders. Until then the store is only the
 * preloaded snapshot: no document is open, so nothing may be written — and the
 * leave-page save must not exist at all, or a gate reload would write the
 * hydrated shapes into a workspace nobody opened.
 */
let editorMounted = false

export function markEditorMounted(): void {
  if (editorMounted) return
  editorMounted = true
  if (typeof window === 'undefined') return
  // pagehide/beforeunload cannot await IndexedDB; the write may not finish, but
  // an unhandled rejection during unload is worse than a lost last keystroke.
  const persistOnExit = () => {
    saveSnapshotQuietly()
  }
  window.addEventListener('pagehide', persistOnExit)
  window.addEventListener('beforeunload', persistOnExit)
}

function scheduleSave() {
  useUiStore.getState().setSaveState('dirty')
  clearTimeout(saveTimer)
  clearTimeout(commitTimer)
  saveTimer = setTimeout(() => {
    useUiStore.getState().setSaveState('saving')
    commitTimer = setTimeout(() => {
      saveSnapshotQuietly()
    }, 140)
  }, 450)
}

useResumeStore.subscribe((state, previous) => {
  if (
    state.data !== previous.data ||
    state.theme !== previous.theme ||
    state.versions !== previous.versions ||
    state.activeVersionId !== previous.activeVersionId
  ) {
    scheduleSave()
  }
})
