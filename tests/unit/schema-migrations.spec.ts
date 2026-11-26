import { expect, test } from '@playwright/test'
import {
  CURRENT_SCHEMA_VERSION,
  MAX_JSON_DEPTH,
  maxNestingDepth,
  migrateResumeRecord,
  readResumeDocumentJson,
} from '../../src/lib/schemaMigrations'

/**
 * Pure checks on the JSON import pipeline (no page). The E2E spec proves the
 * dialog shows these messages; this one pins the contract, including the parts
 * that are hard to see through the UI (migration keeps content, depth cap).
 */

const LEGACY = {
  app: 'cv-builder',
  personal: { fullName: 'Legacy Candidate', headline: 'Old Format' },
  sections: [
    {
      id: 'legacy-experience',
      type: 'experience',
      title: 'Experience',
      items: [{ id: 'legacy-item', title: 'Analyst', description: '<p>Kept.</p>' }],
    },
  ],
}

test('migration: 沒有 schemaVersion 的舊檔升級後內容不變', () => {
  const before = structuredClone(LEGACY)
  const document = readResumeDocumentJson(JSON.stringify(LEGACY))

  expect(document.importedVersion).toBe(0)
  expect(document.schemaVersion).toBe(CURRENT_SCHEMA_VERSION)
  expect(document.format).toBe('native')
  expect(document.record.schemaVersion).toBe(CURRENT_SCHEMA_VERSION)
  // Nothing but the version marker changed.
  expect(document.record.personal).toEqual(before.personal)
  expect(document.record.sections).toEqual(before.sections)
  expect(LEGACY).toEqual(before) // input not mutated
})

test('migration: schemaVersion 0 視為舊檔，同樣升級', () => {
  const document = readResumeDocumentJson(JSON.stringify({ ...LEGACY, schemaVersion: 0 }))
  expect(document.importedVersion).toBe(0)
  expect(document.record.schemaVersion).toBe(CURRENT_SCHEMA_VERSION)
  expect(document.record.personal).toEqual(LEGACY.personal)
})

test('migration: 現行版本原樣通過', () => {
  const document = readResumeDocumentJson(JSON.stringify({ ...LEGACY, schemaVersion: 1 }))
  expect(document.importedVersion).toBe(1)
  expect(document.record.sections).toEqual(LEGACY.sections)
})

test('深度上限：忽略字串內的括號，超過 64 層就拒絕', () => {
  expect(maxNestingDepth('{"a":["[[[",{"b":1}]}')).toBe(3)
  expect(maxNestingDepth('["\\"["]')).toBe(1)

  const bomb = `${'['.repeat(MAX_JSON_DEPTH + 1)}${']'.repeat(MAX_JSON_DEPTH + 1)}`
  expect(() => readResumeDocumentJson(bomb)).toThrow(/nests data too deeply/)
})

test('JSON Resume 格式（basics）不受 schemaVersion 限制', () => {
  const document = readResumeDocumentJson(
    JSON.stringify({ basics: { name: 'Public Schema' }, work: [{ position: 'Dev' }] }),
  )
  expect(document.format).toBe('json-resume')
  expect(document.record.basics).toEqual({ name: 'Public Schema' })
})

test('migrateResumeRecord 對未知版本給出可行動訊息', () => {
  expect(() => migrateResumeRecord({ ...LEGACY }, 999)).toThrow(/format version 999/)
})
