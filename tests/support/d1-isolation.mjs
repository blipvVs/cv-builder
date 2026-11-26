#!/usr/bin/env node
/**
 * Real-SQL isolation check for the multi-document cloud store.
 *
 * `tests/unit/cv-documents.spec.ts` pins the vocabulary (ids, routes, ceilings)
 * without a database. This script proves the other half: that the exact SQL
 * constants the Worker runs are scoped by `user_id`, so account B cannot read,
 * delete or overwrite account A's copy — and that copying the legacy row twice
 * leaves exactly one `legacy` document.
 *
 * It runs DuckDB? No — wrangler's local D1 (SQLite). No network and no remote
 * database: `--local --persist-to .wrangler/test-d1` only.
 *
 *   npm run test:d1
 */

import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import ts from 'typescript'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const PERSIST = '.wrangler/test-d1'
const DATABASE = 'cv-builder-auth'

let failures = 0

function pass(label, detail = '') {
  console.log(`PASS  ${label}${detail ? ` — ${detail}` : ''}`)
}

function fail(label, detail) {
  failures += 1
  console.error(`FAIL  ${label}${detail ? ` — ${detail}` : ''}`)
}

function expectEqual(label, actual, expected) {
  const a = JSON.stringify(actual)
  const e = JSON.stringify(expected)
  if (a === e) pass(label, a)
  else fail(label, `expected ${e}, got ${a}`)
}

function d1(sql) {
  const raw = execFileSync(
    'npx',
    [
      'wrangler',
      'd1',
      'execute',
      DATABASE,
      '--local',
      '--persist-to',
      PERSIST,
      '--json',
      '--command',
      sql,
    ],
    { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  )
  const parsed = JSON.parse(raw)
  const first = Array.isArray(parsed) ? parsed[0] : parsed
  return {
    results: first?.results ?? [],
    changes: first?.meta?.changes ?? first?.meta?.rows_written ?? 0,
  }
}

function quote(value) {
  if (value === null || value === undefined) return 'NULL'
  if (typeof value === 'number') return String(value)
  return `'${String(value).replace(/'/g, "''")}'`
}

/** Turn `?1` / `?` placeholders into literals for `wrangler d1 execute`. */
function render(sql, params) {
  let next = 0
  return sql
    .replace(/\?(\d+)/g, (_match, index) => quote(params[Number(index) - 1]))
    .replace(/\?/g, () => quote(params[next++]))
}

/**
 * The SQL lives in TypeScript because the Worker imports it. Strip the types
 * into a temp `.mjs` so this script runs the same strings, not a copy that can
 * drift.
 */
async function loadSql() {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'cv-d1-'))
  for (const name of ['backupLimits', 'cvDocuments']) {
    const source = fs.readFileSync(path.join(ROOT, 'src/lib', `${name}.ts`), 'utf8')
    const js = ts
      .transpileModule(source, {
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
        },
      })
      .outputText.replace(/from '\.\/backupLimits'/, "from './backupLimits.mjs'")
    fs.writeFileSync(path.join(out, `${name}.mjs`), js)
  }
  return import(pathToFileURL(path.join(out, 'cvDocuments.mjs')).href)
}

async function main() {
  console.log('Local D1 only: wrangler d1 execute --local --persist-to', PERSIST)
  fs.rmSync(path.join(ROOT, PERSIST), { recursive: true, force: true })

  execFileSync(
    'npx',
    ['wrangler', 'd1', 'migrations', 'apply', DATABASE, '--local', '--persist-to', PERSIST],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] },
  )
  pass('migrations apply locally', '0001 + 0002')

  const sql = await loadSql()

  const columns = d1('PRAGMA table_info(cv_backups)').results.map((row) => row.name)
  expectEqual('cv_backups gained migrated_at', columns.includes('migrated_at'), true)

  const aText = 'A'.repeat(100)
  const bText = 'B'.repeat(40)

  d1(
    `INSERT INTO cv_documents (user_id,id,ciphertext,iv,salt,name,version,created_at,updated_at)
     VALUES ${[
       ['user-a', 'doc_a', aText, 'aXY=', 'c2FsdA==', 'A copy', 1, 1, 10],
       ['user-b', 'doc_b', bText, 'aXY=', 'c2FsdA==', 'B copy', 1, 2, 20],
     ]
       .map((row) => `(${row.map(quote).join(',')})`)
       .join(',')}`,
  )

  const listA = d1(render(sql.SQL_LIST_DOCUMENTS, ['user-a'])).results
  expectEqual('A lists only its own copy', listA.map((row) => row.id), ['doc_a'])
  expectEqual('list returns metadata, never ciphertext', Object.keys(listA[0]).sort(), [
    'created_at',
    'id',
    'name',
    'size',
    'updated_at',
    'version',
  ])
  expectEqual('list size is length(ciphertext)', listA[0].size, aText.length)

  const crossRead = d1(render(sql.SQL_DOCUMENT_BY_ID, ['user-b', 'doc_a'])).results
  expectEqual('B reading A\u2019s id returns nothing', crossRead.length, 0)

  const crossDelete = d1(render(sql.SQL_DELETE_DOCUMENT, ['user-b', 'doc_a']))
  expectEqual('B deleting A\u2019s id changes nothing', crossDelete.changes, 0)
  const stillThere = d1(render(sql.SQL_DOCUMENT_BY_ID, ['user-a', 'doc_a'])).results
  expectEqual('A\u2019s row survived B\u2019s delete', stillThere.length, 1)

  // Same id under a different account must be a separate row, not a conflict.
  d1(
    render(sql.SQL_UPSERT_DOCUMENT_IF_WITHIN_LIMITS, [
      'user-b',
      'doc_a',
      'C'.repeat(7),
      'aXY=',
      'c2FsdA==',
      'B with the same id',
      30,
      30,
      10,
      8_000_000,
    ]),
  )
  const aAfter = d1(render(sql.SQL_DOCUMENT_BY_ID, ['user-a', 'doc_a'])).results[0]
  expectEqual('composite key: B writing id doc_a leaves A untouched', aAfter.ciphertext, aText)

  const usageA = d1(render(sql.SQL_DOCUMENT_USAGE, ['user-a'])).results[0]
  expectEqual('A usage counts only A', [usageA.count, usageA.characters], [1, aText.length])
  const usageB = d1(render(sql.SQL_DOCUMENT_USAGE, ['user-b'])).results[0]
  expectEqual('B usage counts only B', [usageB.count, usageB.characters], [2, 40 + 7])

  // Legacy migration: the same insert twice must leave one `legacy` row.
  d1(
    `INSERT INTO cv_backups (user_id,ciphertext,iv,salt,version,name,updated_at)
     VALUES ('user-a', '${aText}', 'aXY=', 'c2FsdA==', 3, 'Old single backup', 5)`,
  )
  const legacyInsert = `INSERT INTO cv_documents
      (user_id,id,ciphertext,iv,salt,name,version,created_at,updated_at)
    VALUES ('user-a','legacy','${aText}','aXY=','c2FsdA==','Old single backup',3,5,5)
    ON CONFLICT(user_id,id) DO NOTHING`
  d1(legacyInsert)
  d1(legacyInsert)
  const legacy = d1(
    "SELECT COUNT(*) AS count FROM cv_documents WHERE user_id='user-a' AND id='legacy'",
  ).results[0]
  expectEqual('legacy migration is idempotent', legacy.count, 1)

  const legacyMeta = d1(
    `SELECT name, version, updated_at FROM cv_documents WHERE user_id='user-a' AND id='legacy'`,
  ).results[0]
  expectEqual('legacy copy keeps name/version/updatedAt', legacyMeta, {
    name: 'Old single backup',
    version: 3,
    updated_at: 5,
  })

  const bLegacy = d1(
    "SELECT COUNT(*) AS count FROM cv_documents WHERE user_id='user-b' AND id='legacy'",
  ).results[0]
  expectEqual('B has no legacy row', bLegacy.count, 0)

  /* ---- rollback window: cv_backups ahead of cv_documents ---------------- */

  const syncRow = () => d1(render(sql.SQL_LEGACY_NEEDS_SYNC, ['user-a', 'legacy'])).results
  const upsertLegacy = (ciphertext, updatedAt) =>
    d1(
      render(sql.SQL_UPSERT_LEGACY_DOCUMENT, [
        'user-a',
        'legacy',
        ciphertext,
        'aXY=',
        'c2FsdA==',
        'Old single backup',
        4,
        updatedAt,
        updatedAt,
      ]),
    )

  // Equal timestamps: the already-migrated row is not offered again.
  d1("UPDATE cv_backups SET migrated_at = 100 WHERE user_id='user-a'")
  expectEqual('migrated row is not re-offered', syncRow().length, 0)

  // An old Worker saved during a rollback: cv_backups is newer.
  d1(
    "UPDATE cv_backups SET ciphertext = 'NEWER', updated_at = 200 WHERE user_id='user-a'",
  )
  expectEqual('a newer old-table row is offered for sync', syncRow().length, 1)
  upsertLegacy('NEWER', 200)
  const synced = d1(
    "SELECT ciphertext, created_at FROM cv_documents WHERE user_id='user-a' AND id='legacy'",
  ).results[0]
  expectEqual('sync copies the newer ciphertext', synced.ciphertext, 'NEWER')
  expectEqual('sync keeps the original created_at', synced.created_at, 5)
  expectEqual('row count is still one', d1(
    "SELECT COUNT(*) AS count FROM cv_documents WHERE user_id='user-a' AND id='legacy'",
  ).results[0].count, 1)

  // The new copy is newer again: nothing to do.
  d1("UPDATE cv_backups SET migrated_at = 300 WHERE user_id='user-a'")
  expectEqual('synced row is not offered again', syncRow().length, 0)

  // A deleted legacy copy must not come back from a leftover old-table row.
  d1("DELETE FROM cv_documents WHERE user_id='user-a' AND id='legacy'")
  expectEqual('a missing legacy row is never resurrected', syncRow().length, 0)

  if (failures) {
    console.error(`\n${failures} check(s) failed`)
    process.exit(1)
  }
  console.log('\nAll local D1 isolation checks passed.')
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
