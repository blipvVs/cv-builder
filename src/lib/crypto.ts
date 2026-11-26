/**
 * Client-side encryption for optional cloud backup.
 *
 * The passphrase never leaves this tab. PBKDF2-SHA-256 derives an AES-GCM key
 * from a per-backup random salt; the server only receives ciphertext, the IV and
 * the salt. Forgetting the passphrase makes the backup unrecoverable by design.
 */

const PBKDF2_ITERATIONS = 310_000
const encoder = new TextEncoder()
const decoder = new TextDecoder()

export interface EncryptedPayload {
  ciphertext: string
  iv: string
  salt: string
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return bytes
}

function randomBytes(length: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(length))
}

async function deriveKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  )
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export async function encryptBackup(
  value: unknown,
  passphrase: string,
): Promise<EncryptedPayload> {
  if (passphrase.length < 10) {
    throw new Error('Use a passphrase of at least 10 characters.')
  }
  const salt = randomBytes(16)
  const iv = randomBytes(12)
  const key = await deriveKey(passphrase, salt)
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    encoder.encode(JSON.stringify(value)),
  )
  return {
    ciphertext: bytesToBase64(new Uint8Array(ciphertext)),
    iv: bytesToBase64(iv),
    salt: bytesToBase64(salt),
  }
}

export async function decryptBackup<T>(
  payload: EncryptedPayload,
  passphrase: string,
): Promise<T> {
  const key = await deriveKey(passphrase, base64ToBytes(payload.salt))
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: base64ToBytes(payload.iv) as BufferSource },
    key,
    base64ToBytes(payload.ciphertext) as BufferSource,
  )
  return JSON.parse(decoder.decode(plaintext)) as T
}
