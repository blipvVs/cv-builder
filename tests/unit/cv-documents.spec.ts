import { expect, test } from '@playwright/test'
import {
  checkDocumentQuota,
  documentLimitMessage,
  MAX_BACKUP_CIPHERTEXT_LENGTH,
  MAX_DOCUMENTS_PER_USER,
  MAX_TOTAL_CIPHERTEXT_LENGTH,
  totalTooLargeMessage,
} from '../../src/lib/backupLimits'
import {
  CV_ERROR_STATUS,
  cvErrorBody,
  isDocumentId,
  normalizeDocumentName,
  parseCvRoute,
} from '../../src/lib/cvDocuments'
import { VERSION_SOFT_CAP, wouldExceedVersionCap } from '../../src/lib/versionLimits'
import { restoreCloudDocument } from '../../src/lib/backup-client'
import { useResumeStore } from '../../src/store/useResumeStore'

/**
 * The cloud document contract, pinned without D1 or a session. The real SQL is
 * proven by `npm run test:d1`; here we lock the vocabulary both sides share:
 * what counts as an id, which route wins, where each ceiling starts.
 */

test('document id: 只收一段安全字元，保留字與過長字串一律不是 id', () => {
  expect(isDocumentId('legacy')).toBe(true)
  expect(isDocumentId('doc_3f9a2c1e-88b0-4d0e-9c2f-41a1b2c3d4e5')).toBe(true)
  expect(isDocumentId('A_b-9')).toBe(true)

  expect(isDocumentId('')).toBe(false)
  expect(isDocumentId('a/b')).toBe(false)
  expect(isDocumentId('%2F')).toBe(false)
  expect(isDocumentId('.')).toBe(false)
  expect(isDocumentId('..')).toBe(false)
  expect(isDocumentId('a'.repeat(65))).toBe(false)
  expect(isDocumentId('list')).toBe(false)
  expect(isDocumentId('download')).toBe(false)
  expect(isDocumentId(42)).toBe(false)
})

test('route 優先序：list 與 download 不會被當成 id；非法 id 是 invalid 不是 400', () => {
  expect(parseCvRoute('/api/cv')).toEqual({ kind: 'legacy' })
  expect(parseCvRoute('/api/cv/download')).toEqual({ kind: 'legacy-download' })
  expect(parseCvRoute('/api/cv/list')).toEqual({ kind: 'list' })
  expect(parseCvRoute('/api/cv/doc_1')).toEqual({ kind: 'document', id: 'doc_1' })
  expect(parseCvRoute('/api/cv/doc_1/download')).toEqual({ kind: 'download', id: 'doc_1' })
  // Reserved words only mean something at the exact path.
  expect(parseCvRoute('/api/cv/list/download')).toEqual({ kind: 'invalid' })
  expect(parseCvRoute('/api/cv/download/download')).toEqual({ kind: 'invalid' })
  expect(parseCvRoute('/api/cv/%2F')).toEqual({ kind: 'invalid' })
  expect(parseCvRoute('/api/cv/a/b')).toEqual({ kind: 'invalid' })
  expect(parseCvRoute('/api/health')).toBeNull()
})

test('份數上限：10 份後新增回 409，更新既有第 10 份不受影響', () => {
  const base = {
    totalCharacters: 100_000,
    existingCharacters: 0,
    incomingCharacters: 10_000,
  }
  expect(checkDocumentQuota({ ...base, documentCount: 9, isUpdate: false })).toEqual({
    ok: true,
    documents: 10,
    characters: 110_000,
  })

  const full = checkDocumentQuota({ ...base, documentCount: MAX_DOCUMENTS_PER_USER, isUpdate: false })
  expect(full.ok).toBe(false)
  if (full.ok) return
  expect(full.status).toBe(409)
  expect(full.code).toBe('document_limit')
  expect(full.error).toContain(`${MAX_DOCUMENTS_PER_USER} cloud copies`)
  expect(full.error).toMatch(/Delete a cloud copy/)

  // Replacing one of the ten keeps the count at ten.
  expect(
    checkDocumentQuota({
      documentCount: MAX_DOCUMENTS_PER_USER,
      isUpdate: true,
      totalCharacters: 100_000,
      existingCharacters: 10_000,
      incomingCharacters: 12_000,
    }),
  ).toEqual({ ok: true, documents: 10, characters: 102_000 })
})

test('合計上限：以密文字元計，替換時先扣掉舊的一份', () => {
  const atLimit = checkDocumentQuota({
    documentCount: 3,
    isUpdate: false,
    totalCharacters: MAX_TOTAL_CIPHERTEXT_LENGTH - 1_000,
    existingCharacters: 0,
    incomingCharacters: 1_000,
  })
  expect(atLimit).toEqual({
    ok: true,
    documents: 4,
    characters: MAX_TOTAL_CIPHERTEXT_LENGTH,
  })

  const over = checkDocumentQuota({
    documentCount: 3,
    isUpdate: false,
    totalCharacters: MAX_TOTAL_CIPHERTEXT_LENGTH,
    existingCharacters: 0,
    incomingCharacters: 1,
  })
  expect(over.ok).toBe(false)
  if (over.ok) return
  expect(over.status).toBe(413)
  expect(over.code).toBe('total_too_large')
  expect(over.error).toContain('8 MB account limit')
  expect(over.error).toMatch(/Delete a cloud copy/)
  expect(over.error).toMatch(/photo/)

  // Replacing a full-size copy at the total limit still fits when the new one
  // is not larger: the old characters are subtracted first.
  expect(
    checkDocumentQuota({
      documentCount: 6,
      isUpdate: true,
      totalCharacters: MAX_TOTAL_CIPHERTEXT_LENGTH,
      existingCharacters: MAX_BACKUP_CIPHERTEXT_LENGTH,
      incomingCharacters: MAX_BACKUP_CIPHERTEXT_LENGTH,
    }),
  ).toEqual({
    ok: true,
    documents: 6,
    characters: MAX_TOTAL_CIPHERTEXT_LENGTH,
  })
})

test('訊息帶得動下一步，而且前後端用的是同一句', () => {
  expect(documentLimitMessage()).toContain('Nothing on this device was changed')
  expect(totalTooLargeMessage(8_400_000)).toContain('8.4 MB')
  expect(totalTooLargeMessage(8_400_000)).toContain('480 px')
})

test('code → status 對照固定；404 不區分「不存在」與「別人的」', () => {
  expect(CV_ERROR_STATUS.invalid_payload).toBe(400)
  expect(CV_ERROR_STATUS.unauthorized).toBe(401)
  expect(CV_ERROR_STATUS.not_found).toBe(404)
  expect(CV_ERROR_STATUS.document_limit).toBe(409)
  expect(CV_ERROR_STATUS.document_too_large).toBe(413)
  expect(CV_ERROR_STATUS.total_too_large).toBe(413)
  expect(CV_ERROR_STATUS.storage_not_ready).toBe(503)
  expect(cvErrorBody('not_found', 'No such document.')).toEqual({
    error: 'No such document.',
    code: 'not_found',
  })
})

test('名稱是明文標籤：trim、空字串轉 null、過長截斷', () => {
  expect(normalizeDocumentName('  Backup 2026-11-26  ')).toBe('Backup 2026-11-26')
  expect(normalizeDocumentName('   ')).toBeNull()
  expect(normalizeDocumentName(undefined)).toBeNull()
  expect(normalizeDocumentName('x'.repeat(500))).toHaveLength(120)
})

test('T2 缺口：雲端還原在 30 份時先擋下，連請求都不發', async () => {
  const before = useResumeStore.getState()
  const versions = Array.from({ length: VERSION_SOFT_CAP }, (_, index) => ({
    id: `cap_${index}`,
    name: `Draft ${index}`,
    updatedAt: Date.now() - index,
    data: before.data,
    theme: before.theme,
  }))
  useResumeStore.setState({ versions, activeVersionId: versions[0].id })

  const originalFetch = globalThis.fetch
  let called = false
  globalThis.fetch = (async () => {
    called = true
    throw new Error('restore must not reach the network at the draft cap')
  }) as typeof fetch

  try {
    await expect(restoreCloudDocument('doc_any', 'a passphrase')).rejects.toMatchObject({
      code: 'draft_limit',
    })
    expect(called).toBe(false)
  } finally {
    globalThis.fetch = originalFetch
    useResumeStore.setState({ versions: before.versions, activeVersionId: before.activeVersionId })
  }
})

test('T2 缺口：訪客併入的份數檢查是純函式，超過就整批不動', () => {
  expect(wouldExceedVersionCap(29, 1)).toBe(false)
  expect(wouldExceedVersionCap(30, 0)).toBe(false)
  expect(wouldExceedVersionCap(30, 1)).toBe(true)
  expect(wouldExceedVersionCap(0, VERSION_SOFT_CAP)).toBe(false)
  expect(wouldExceedVersionCap(0, VERSION_SOFT_CAP + 1)).toBe(true)
})
