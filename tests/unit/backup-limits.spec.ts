import { expect, test } from '@playwright/test'
import { checkBackupPayload, MAX_BACKUP_CIPHERTEXT_LENGTH } from '../../src/lib/backupLimits'
import { decryptBackup, encryptBackup } from '../../src/lib/crypto'

/**
 * M1 ④ — cloud backup ceiling.
 *
 * The bug in the field: a 480 px photo plus ten roles produced a ciphertext
 * over the Worker's 1,200,000-character cap, and the server answered
 * "Invalid encrypted payload" — which reads like corruption, not like a size
 * limit. These checks run the real crypto path (WebCrypto is global in Node 22)
 * and the same gate the Worker calls, so the numbers and the message are pinned
 * without needing D1 or a signed-in session.
 */

/** Deterministic pseudo-random bytes, base64 — stands in for a JPEG payload. */
function fakePhotoBase64(bytes: number): string {
  const buffer = Buffer.alloc(bytes)
  let state = 0x2f6e2b1
  for (let index = 0; index < bytes; index += 1) {
    state = (state * 1103515245 + 12345) & 0x7fffffff
    buffer[index] = (state >> 16) & 0xff
  }
  return buffer.toString('base64')
}

function resumeWithPhoto(photoBytes: number) {
  return {
    schemaVersion: 1,
    name: 'Backup Size Candidate',
    exportedAt: new Date('2026-11-24T00:00:00.000Z').toISOString(),
    personal: {
      fullName: 'Backup Size Candidate',
      headline: 'Staff Engineer',
      email: 'size@example.com',
      // A 480 px portrait JPEG lands around 40–70 KB; 60 KB is representative.
      photo: `data:image/jpeg;base64,${fakePhotoBase64(photoBytes)}`,
    },
    sections: Array.from({ length: 10 }, (_, sectionIndex) => ({
      id: `section-${sectionIndex}`,
      type: 'experience',
      title: `Role ${sectionIndex + 1}`,
      items: Array.from({ length: 3 }, (_, itemIndex) => ({
        id: `item-${sectionIndex}-${itemIndex}`,
        title: `Engineer ${itemIndex + 1}`,
        subtitle: 'Somewhere Ltd',
        startDate: '2020-01',
        endDate: '',
        current: true,
        description: `<ul>${'<li>Shipped a thing that mattered to real users.</li>'.repeat(4)}</ul>`,
      })),
    })),
    theme: {},
  }
}

test('480px 照片 + 10 段經歷的備份可以往返，且在 1.2 MB 之內', async () => {
  const document = resumeWithPhoto(60 * 1024)
  const encrypted = await encryptBackup(document, 'correct horse battery staple')

  expect(encrypted.ciphertext.length).toBeLessThan(MAX_BACKUP_CIPHERTEXT_LENGTH)
  expect(checkBackupPayload(encrypted)).toEqual({ ok: true })

  const restored = await decryptBackup<typeof document>(encrypted, 'correct horse battery staple')
  expect(restored.personal.fullName).toBe('Backup Size Candidate')
  expect(restored.sections).toHaveLength(10)
  expect(restored.personal.photo).toBe(document.personal.photo)
})

test('超限的備份回可行動訊息，而且分得出「太大」與「格式壞」', () => {
  const tooLarge = fakePhotoBase64(1_600 * 1024) // one oversized photo
  const payload = {
    ciphertext: tooLarge,
    iv: fakePhotoBase64(12),
    salt: fakePhotoBase64(16),
  }

  const tooBig = checkBackupPayload(payload)
  expect(tooBig.ok).toBe(false)
  if (tooBig.ok) return
  expect(tooBig.status).toBe(413)
  expect(tooBig.error).toMatch(/1\.2 MB cloud backup limit/)
  expect(tooBig.error).toMatch(/photo/i)
  expect(tooBig.error).toMatch(/JSON backup/)

  const wrongFormat = checkBackupPayload({
    ciphertext: 'not base64 at all!',
    iv: fakePhotoBase64(12),
    salt: fakePhotoBase64(16),
  })
  expect(wrongFormat.ok).toBe(false)
  if (wrongFormat.ok) return
  expect(wrongFormat.status).toBe(400)
  expect(wrongFormat.error).toBe('Invalid encrypted payload.')
})

test('剛好在上限內外的邊界', () => {
  const payload = (length: number) => ({
    ciphertext: 'A'.repeat(length),
    iv: fakePhotoBase64(12),
    salt: fakePhotoBase64(16),
  })

  expect(checkBackupPayload(payload(MAX_BACKUP_CIPHERTEXT_LENGTH))).toEqual({ ok: true })
  const over = checkBackupPayload(payload(MAX_BACKUP_CIPHERTEXT_LENGTH + 1))
  expect(over.ok).toBe(false)
  if (!over.ok) expect(over.status).toBe(413)
})
