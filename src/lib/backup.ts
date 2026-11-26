import { downloadFile, safeFilename } from '@/lib/utils'
import { useResumeStore } from '@/store/useResumeStore'

/**
 * Portable JSON backup of one CV. Deliberately contains only the document and
 * its theme — never the version list or browser metadata.
 *
 * `versionId` defaults to the draft that is open. The signed-out-workspace
 * claim dialog asks for each version by id, because it offers a download
 * before deleting the only local copy.
 */
export function exportVersionJson(versionId?: string): string {
  const state = useResumeStore.getState()
  const id = versionId ?? state.activeVersionId
  const version = state.versions.find((candidate) => candidate.id === id)
  if (!version) throw new Error('That draft is not in this workspace.')

  const live = id === state.activeVersionId
  const data = live ? state.data : version.data
  const theme = live ? state.theme : version.theme

  const payload = {
    app: 'cv-builder',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    personal: data.personal,
    sections: data.sections,
    theme,
  }
  const filename = `${safeFilename(data.personal.fullName).replace(/_Resume_.*$/, '')}_${version.name
    .replace(/\s+/g, '-')
    .toLowerCase()}.json`
  downloadFile(filename, JSON.stringify(payload, null, 2))
  return filename
}

export function exportActiveResumeJson(): string {
  return exportVersionJson()
}
