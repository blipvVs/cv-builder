import { downloadFile, safeFilename } from '@/lib/utils'
import { useResumeStore } from '@/store/useResumeStore'

/**
 * Portable JSON backup of the active CV. Deliberately contains only the
 * document and its theme — never the version list or browser metadata.
 */
export function exportActiveResumeJson(): string {
  const { data, theme, versions, activeVersionId } = useResumeStore.getState()
  const payload = {
    app: 'cv-builder',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    personal: data.personal,
    sections: data.sections,
    theme,
  }
  const versionName = versions.find((version) => version.id === activeVersionId)?.name ?? 'resume'
  const filename = `${safeFilename(data.personal.fullName).replace(/_Resume_.*$/, '')}_${versionName
    .replace(/\s+/g, '-')
    .toLowerCase()}.json`
  downloadFile(filename, JSON.stringify(payload, null, 2))
  return filename
}
