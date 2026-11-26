import type { ResumeVersion } from '@/types/resume'

/**
 * Local-first persistence.
 *
 * The CV lives in IndexedDB, not localStorage:
 * - multi-megabyte payloads and photo data URLs do not hit the 5 MB string quota
 * - structured clone avoids serialising every version on every keystroke
 * - Safari is far less likely to evict a persisted IndexedDB origin than a
 *   script-writable localStorage entry.
 *
 * Older builds used `dossier.cv` / `dossier.cv.v1`. Those are migrated once on
 * boot and removed only after the new write succeeds.
 */

export const STORAGE_KEY = 'cvbuilder.cv.v1'
export const LEGACY_STORAGE_KEY = 'dossier.cv.v1'

export interface StoredState {
  version: 1
  versions: ResumeVersion[]
  activeVersionId: string
}

const DB_NAME = 'cvbuilder.cv'
const LEGACY_DB_NAME = 'dossier.cv'
const DB_VERSION = 1
const STORE_NAME = 'state'
const STATE_KEY = 'active'

let preloaded: StoredState | null = null
let backend: 'indexeddb' | 'legacy' | 'seed' = 'seed'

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

async function readDatabase(name: string): Promise<StoredState | null> {
  const database = await openDatabase(name)
  if (!database) return null

  try {
    return await new Promise<StoredState | null>((resolve) => {
      const transaction = database.transaction(STORE_NAME, 'readonly')
      const request = transaction.objectStore(STORE_NAME).get(STATE_KEY)
      request.onsuccess = () => resolve(isStoredState(request.result) ? request.result : null)
      request.onerror = () => resolve(null)
    })
  } catch {
    return null
  } finally {
    database.close()
  }
}

async function writeDatabase(payload: StoredState): Promise<void> {
  const database = await openDatabase(DB_NAME)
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

function readLegacyPayload(): StoredState | null {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    return isStoredState(parsed) ? parsed : null
  } catch {
    return null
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

export async function bootstrapStorage(): Promise<void> {
  migrateLegacyKeys()

  const stored = await readDatabase(DB_NAME)
  if (stored) {
    preloaded = stored
    backend = 'indexeddb'
    void requestPersistentStorage()
    return
  }

  const oldDatabase = await readDatabase(LEGACY_DB_NAME)
  if (oldDatabase) {
    preloaded = oldDatabase
    backend = 'legacy'
    try {
      await writeDatabase(oldDatabase)
      backend = 'indexeddb'
      indexedDB.deleteDatabase(LEGACY_DB_NAME)
    } catch {
      // Keep the old database so the user does not lose data when IndexedDB is
      // blocked (for example in a locked-down private window).
    }
    void requestPersistentStorage()
    return
  }

  const legacy = readLegacyPayload()
  if (legacy) {
    preloaded = legacy
    backend = 'legacy'
    try {
      await writeDatabase(legacy)
      backend = 'indexeddb'
      localStorage.removeItem(LEGACY_STORAGE_KEY)
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      // Keep the legacy copy so the user does not lose data.
    }
    void requestPersistentStorage()
    return
  }

  preloaded = null
  backend = 'seed'
}

/** State read during boot, before the Zustand store module is evaluated. */
export function getPreloadedState(): StoredState | null {
  return preloaded
}

export function getStorageBackend(): 'indexeddb' | 'legacy' | 'seed' {
  return backend
}

let writeQueue: Promise<void> = Promise.resolve()

/**
 * Serialise writes so a slow older snapshot cannot land after a newer one.
 */
export function persistState(payload: StoredState): Promise<void> {
  writeQueue = writeQueue.then(
    () => writeDatabase(payload),
    () => writeDatabase(payload),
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
