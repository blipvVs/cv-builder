import type { ResumeVersion } from '@/types/resume'
import { pruneExpiredSnapshots } from '@/lib/versionSnapshots'
import {
  databaseNameForScope,
  readSchemaMarker,
  NAMESPACE_SCHEMA_VERSION,
  type StorageScope,
} from '@/lib/storageScope'

/**
 * Local-first persistence.
 *
 * The CV lives in IndexedDB, not localStorage:
 * - multi-megabyte payloads and photo data URLs do not hit the 5 MB string quota
 * - structured clone avoids serialising every version on every keystroke
 * - Safari is far less likely to evict a persisted IndexedDB origin than a
 *   script-writable localStorage entry.
 *
 * One database per signed-in account (`cvbuilder.cv.u.<id>`), one for the
 * signed-out workspace (`cvbuilder.cv.guest`). The database is chosen once at
 * boot and never changes while the page runs: every sign-in, sign-out or
 * account switch reloads the document.
 *
 * Older builds used one shared database (`cvbuilder.cv`, before that
 * `dossier.cv`) and localStorage (`cvbuilder.cv.v1` / `dossier.cv.v1`). Those
 * are adopted once into whichever scope is booting, and the source is removed
 * only after the copy has been read back and compared.
 */

export const STORAGE_KEY = 'cvbuilder.cv.v1'
export const LEGACY_STORAGE_KEY = 'dossier.cv.v1'

/** The database older builds wrote to, before per-account scoping. */
const UNSCOPED_DB_NAME = 'cvbuilder.cv'
const DOSSIER_DB_NAME = 'dossier.cv'
const DB_VERSION = 1
const STORE_NAME = 'state'
const STATE_KEY = 'active'

export interface StoredState {
  version: 1
  versions: ResumeVersion[]
  activeVersionId: string
  /** Which seeded layout this workspace was last upgraded to (see the store's
   *  `SEED_LAYOUT`). Older payloads have no marker and are upgraded once. */
  seed?: number
  /** Set when the payload was copied out of the pre-scoping database. */
  origin?: 'unscoped-migration'
  migratedAt?: number
}

export type StorageBackend = 'indexeddb' | 'legacy' | 'seed'

export type BootResult =
  | {
      status: 'ready'
      scope: StorageScope
      backend: StorageBackend
      migratedFrom?: 'unscoped-db' | 'dossier-db' | 'localStorage'
    }
  | { status: 'unavailable'; scope: StorageScope }

type ReadResult =
  | { status: 'ok'; state: StoredState | null }
  | { status: 'unavailable' }

let preloaded: StoredState | null = null
let backend: StorageBackend = 'seed'
let bootScope: StorageScope = { kind: 'guest' }
let targetDatabase = databaseNameForScope({ kind: 'guest' })
let bootOrigin: StoredState['origin']
let bootMigratedAt: number | undefined

function isStoredState(value: unknown): value is StoredState {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<StoredState>
  return (
    Array.isArray(candidate.versions) &&
    candidate.versions.length > 0 &&
    typeof candidate.activeVersionId === 'string' &&
    candidate.versions.every(
      (version) =>
        version &&
        typeof version === 'object' &&
        typeof (version as ResumeVersion).id === 'string' &&
        Boolean((version as ResumeVersion).data) &&
        Array.isArray((version as ResumeVersion).data?.sections),
    )
  )
}

function openDatabase(name: string): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)

  return new Promise((resolve) => {
    let settled = false
    const finish = (database: IDBDatabase | null) => {
      if (settled) return
      settled = true
      resolve(database)
    }
    const timer = window.setTimeout(() => finish(null), 2500)
    try {
      const request = indexedDB.open(name, DB_VERSION)
      request.onupgradeneeded = () => {
        const database = request.result
        if (!database.objectStoreNames.contains(STORE_NAME)) {
          database.createObjectStore(STORE_NAME)
        }
      }
      request.onsuccess = () => {
        window.clearTimeout(timer)
        finish(request.result)
      }
      request.onerror = () => {
        window.clearTimeout(timer)
        finish(null)
      }
      request.onblocked = () => {
        window.clearTimeout(timer)
        finish(null)
      }
    } catch {
      window.clearTimeout(timer)
      finish(null)
    }
  })
}

/**
 * Whether `name` already exists, without opening it.
 *
 * `null` means the browser has no `indexedDB.databases()`; the caller then has
 * to open the database, which creates it if missing.
 */
async function databaseExists(name: string): Promise<boolean | null> {
  if (typeof indexedDB === 'undefined') return null
  const factory = indexedDB as IDBFactory & {
    databases?: () => Promise<IDBDatabaseInfo[]>
  }
  if (typeof factory.databases !== 'function') return null
  try {
    const databases = await factory.databases()
    return databases.some((database) => database.name === name)
  } catch {
    return null
  }
}

async function readByName(name: string): Promise<ReadResult> {
  // Opening a database creates it. A read of "the old shared database" on a
  // first visit must not leave two empty databases behind, so check the name
  // list first where the browser supports it.
  const existed = await databaseExists(name)
  if (existed === false) return { status: 'ok', state: null }

  const database = await openDatabase(name)
  if (!database) return { status: 'unavailable' }

  let state: StoredState | null
  try {
    state = await new Promise<StoredState | null>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, 'readonly')
      const request = transaction.objectStore(STORE_NAME).get(STATE_KEY)
      request.onsuccess = () => resolve(isStoredState(request.result) ? request.result : null)
      request.onerror = () => reject(request.error ?? new Error('IndexedDB read failed.'))
    })
  } catch {
    // A read that fails is not the same as an empty database: seeding here
    // could overwrite a document we simply could not see.
    return { status: 'unavailable' }
  } finally {
    database.close()
  }

  if (state === null && existed === null) {
    // No `databases()`: the open above may have just created an empty shell.
    // Remove it (best effort — a failure leaves an empty database, not data).
    void deleteByName(name).catch(() => undefined)
  }
  return { status: 'ok', state }
}

async function writeByName(name: string, payload: StoredState): Promise<void> {
  const database = await openDatabase(name)
  if (!database) throw new Error('IndexedDB is unavailable in this browser.')

  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, 'readwrite')
      transaction.objectStore(STORE_NAME).put(payload, STATE_KEY)
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error('IndexedDB write failed.'))
      transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB write was aborted.'))
    })
  } finally {
    database.close()
  }
}

function deleteByName(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      resolve()
      return
    }
    try {
      const request = indexedDB.deleteDatabase(name)
      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error ?? new Error('IndexedDB delete failed.'))
      request.onblocked = () =>
        reject(new Error('The local database is open in another tab.'))
    } catch (error) {
      reject(error)
    }
  })
}

function readLegacyLocalPayload(): StoredState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    return isStoredState(parsed) ? parsed : null
  } catch {
    return null
  }
}

function clearLegacyLocalPayload(): void {
  try {
    localStorage.removeItem(LEGACY_STORAGE_KEY)
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* private mode: the copy stays, which is the safe side */
  }
}

/** Copy old preference keys to their cvbuilder.* names exactly once. */
export function migrateLegacyKeys(): void {
  try {
    const pairs = [
      ['dossier.ui.v1', 'cvbuilder.ui.v1'],
      ['dossier.storage-notice.v1', 'cvbuilder.storage-notice.v1'],
    ] as const
    for (const [oldKey, newKey] of pairs) {
      const oldValue = localStorage.getItem(oldKey)
      if (oldValue && !localStorage.getItem(newKey)) {
        localStorage.setItem(newKey, oldValue)
      }
      if (oldValue) localStorage.removeItem(oldKey)
    }
  } catch {
    /* private mode */
  }
}

function adopt(
  scope: StorageScope,
  state: StoredState,
  target: string,
  source: 'unscoped-db' | 'dossier-db' | 'localStorage',
): Promise<BootResult> {
  // Any stored document is worth keeping. The sample is deliberately included:
  // a person can edit it without renaming the draft, and guessing "this is only
  // the demo" is how a real CV gets left behind.
  const payload: StoredState = {
    ...state,
    origin: 'unscoped-migration',
    migratedAt: Date.now(),
  }
  // Carry old drafts over, but not snapshots that are already past 30 days.
  const pruned = pruneExpiredSnapshots(payload, Date.now()).state

  return (async (): Promise<BootResult> => {
    try {
      await writeByName(target, pruned)
      const readBack = await readByName(target)
      if (readBack.status !== 'ok' || !readBack.state) {
        throw new Error('The copied document could not be read back.')
      }
      if (JSON.stringify(readBack.state) !== JSON.stringify(pruned)) {
        throw new Error('The copied document did not match what was written.')
      }
    } catch (error) {
      // Keep the source; open this session from it so nothing looks lost.
      console.warn('Local CV migration will be retried on the next load', error)
      preloaded = pruned
      backend = 'legacy'
      return { status: 'ready', scope, backend: 'legacy', migratedFrom: source }
    }

    if (source === 'localStorage') {
      clearLegacyLocalPayload()
    } else {
      const fromName = source === 'unscoped-db' ? UNSCOPED_DB_NAME : DOSSIER_DB_NAME
      void deleteByName(fromName).catch((error: unknown) => {
        console.warn('The old local database could not be removed', error)
      })
    }

    preloaded = pruned
    bootOrigin = pruned.origin
    bootMigratedAt = pruned.migratedAt
    backend = 'indexeddb'
    return { status: 'ready', scope, backend: 'indexeddb', migratedFrom: source }
  })()
}

function ready(scope: StorageScope, mode: StorageBackend): BootResult {
  return { status: 'ready', scope, backend: mode }
}

/**
 * Open the workspace for `scope` and, on the first scoped boot, adopt whatever
 * an older build left behind. Must resolve before the store module is
 * imported: the store hydrates synchronously from `getPreloadedState()`.
 */
export async function bootstrapStorage(scope: StorageScope): Promise<BootResult> {
  migrateLegacyKeys()
  bootScope = scope
  targetDatabase = databaseNameForScope(scope)
  preloaded = null
  backend = 'seed'
  bootOrigin = undefined
  bootMigratedAt = undefined

  const current = await readByName(targetDatabase)
  if (current.status === 'unavailable') {
    return { status: 'unavailable', scope }
  }
  if (current.state) {
    // Boot cleanup: the page starts from state with no expired snapshots, and
    // the next save writes that cleaner payload back.
    preloaded = pruneExpiredSnapshots(current.state, Date.now()).state
    bootOrigin = current.state.origin
    bootMigratedAt = current.state.migratedAt
    backend = 'indexeddb'
    void requestPersistentStorage()
    return ready(scope, 'indexeddb')
  }

  if (readSchemaMarker() >= NAMESPACE_SCHEMA_VERSION) {
    // Scoped storage has been in use on this origin. An unscoped database that
    // appears now can only come from a cached older build writing its sample
    // document again; adopting it would resurrect that noise for the account.
    void requestPersistentStorage()
    return ready(scope, 'seed')
  }

  const unscoped = await readByName(UNSCOPED_DB_NAME)
  if (unscoped.status === 'ok' && unscoped.state) {
    const result = await adopt(scope, unscoped.state, targetDatabase, 'unscoped-db')
    if (result.status === 'ready') {
      void requestPersistentStorage()
      return result
    }
  }

  const dossier = await readByName(DOSSIER_DB_NAME)
  if (dossier.status === 'ok' && dossier.state) {
    const result = await adopt(scope, dossier.state, targetDatabase, 'dossier-db')
    if (result.status === 'ready') {
      void requestPersistentStorage()
      return result
    }
  }

  const legacyLocal = readLegacyLocalPayload()
  if (legacyLocal) {
    const result = await adopt(scope, legacyLocal, targetDatabase, 'localStorage')
    if (result.status === 'ready') {
      void requestPersistentStorage()
      return result
    }
  }

  return ready(scope, 'seed')
}

/** State read during boot, before the Zustand store module is evaluated. */
export function getPreloadedState(): StoredState | null {
  return preloaded
}

export function getStorageBackend(): StorageBackend {
  return backend
}

export function getBootScope(): StorageScope {
  return bootScope
}

/** Whether a scope's database already holds a document (used by the claim
 *  dialog to decide whether offering a move makes sense). */
export async function scopeHasData(scope: StorageScope): Promise<boolean> {
  const result = await readByName(databaseNameForScope(scope))
  return result.status === 'ok' && result.state !== null
}

export async function readScopeState(scope: StorageScope): Promise<ReadResult> {
  return readByName(databaseNameForScope(scope))
}

export async function writeScopeState(scope: StorageScope, payload: StoredState): Promise<void> {
  await writeByName(databaseNameForScope(scope), payload)
}

/**
 * Remove one account's whole local workspace: drafts, theme and (later) import
 * snapshots live in the same database. Copy and theme preferences in
 * localStorage are deliberately not touched.
 */
export function deleteScopeDatabase(scope: StorageScope): Promise<void> {
  return deleteByName(databaseNameForScope(scope))
}

let writeQueue: Promise<void> = Promise.resolve()

/** Keep the migration marker on every later save, or the next boot would stop
 *  treating this payload as "copied out of the old shared database". */
function withOrigin(payload: StoredState): StoredState {
  if (!bootOrigin || payload.origin) return payload
  return { ...payload, origin: bootOrigin, migratedAt: payload.migratedAt ?? bootMigratedAt }
}

/**
 * Serialise writes so a slow older snapshot cannot land after a newer one.
 * The target database was fixed at boot; it is never read from the store.
 */
export function persistState(payload: StoredState): Promise<void> {
  const next = withOrigin(payload)
  writeQueue = writeQueue.then(
    () => writeByName(targetDatabase, next),
    () => writeByName(targetDatabase, next),
  )
  return writeQueue.then(() => {
    backend = 'indexeddb'
  })
}

/**
 * Ask the browser not to evict this origin. Chrome grants it based on
 * engagement; Safari may ignore the request, which is why the UI still asks
 * people to export a backup.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persisted || !navigator.storage?.persist) return false
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch {
    return false
  }
}

export async function storageEstimate(): Promise<{
  usage: number
  quota: number
  persisted: boolean
} | null> {
  try {
    if (!navigator.storage?.estimate) return null
    const [estimate, persisted] = await Promise.all([
      navigator.storage.estimate(),
      navigator.storage.persisted?.() ?? Promise.resolve(false),
    ])
    return {
      usage: estimate.usage ?? 0,
      quota: estimate.quota ?? 0,
      persisted,
    }
  } catch {
    return null
  }
}
