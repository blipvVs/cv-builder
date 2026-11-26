import { downloadFile, safeFilename } from '@/lib/utils'
import { useResumeStore } from '@/store/useResumeStore'
import type { PersonalDetails, ResumeSection, ThemeConfig } from '@/types/resume'

export interface PortableResume {
  app: 'cv-builder'
  schemaVersion: 1
  exportedAt: string
  personal: PersonalDetails
  sections: ResumeSection[]
  theme: ThemeConfig
}

function readDraft(versionId?: string) {
  const state = useResumeStore.getState()
  const id = versionId ?? state.activeVersionId
  const version = state.versions.find((candidate) => candidate.id === id)
  if (!version) throw new Error('That draft is not in this workspace.')
  const live = id === state.activeVersionId
  return {
    name: version.name,
    data: live ? state.data : version.data,
    theme: live ? state.theme : version.theme,
  }
}

/**
 * The portable JSON for one draft. Picks fields explicitly on purpose: a
 * `previous` snapshot lives inside the version, and spreading the version here
 * would put someone's replaced content into every backup. `tests/unit/
 * version-snapshots.spec.ts` pins that it stays out.
 */
export function portableResume(versionId?: string): PortableResume {
  const draft = readDraft(versionId)
  return {
    app: 'cv-builder',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    personal: draft.data.personal,
    sections: draft.data.sections,
    theme: draft.theme,
  }
}

/**
 * Portable JSON backup of one CV. Deliberately contains only the document and
 * its theme — never the version list or browser metadata.
 *
 * `versionId` defaults to the draft that is open. The signed-out-workspace
 * claim dialog asks for each version by id, because it offers a download
 * before deleting the only local copy.
 */
export function exportVersionJson(versionId?: string): string {
  const draft = readDraft(versionId)
  const filename = `${safeFilename(draft.data.personal.fullName).replace(/_Resume_.*$/, '')}_${draft.name
    .replace(/\s+/g, '-')
    .toLowerCase()}.json`
  downloadFile(filename, JSON.stringify(portableResume(versionId), null, 2))
  return filename
}

export function exportActiveResumeJson(): string {
  return exportVersionJson()
}
