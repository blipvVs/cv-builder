import { expect, test } from '@playwright/test'
import {
  MAX_BACKUP_REQUEST_BYTES,
  requestTooLargeMessage,
} from '../../src/lib/backupLimits'
import { readJsonWithinLimit } from '../../src/lib/requestBody'

/**
 * The CV endpoints take a JSON body that can be a megabyte of base64. This
 * reader is what stops a body being buffered and parsed before its size is
 * known, so the boundary is pinned here rather than left to the Worker.
 */

const LIMIT = 1024

function post(body: string): Request {
  return new Request('https://localcvbuilder.com/api/cv/doc_1', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body,
  })
}

test('payload object is returned, not the raw text', async () => {
  const read = await readJsonWithinLimit(post('{"ciphertext":"abc"}'), LIMIT)
  expect(read).toEqual({ ok: true, value: { ciphertext: 'abc' } })
})

test('a body exactly at the ceiling is still read', async () => {
  const json = JSON.stringify({ ciphertext: 'a'.repeat(LIMIT - 20) })
  expect(json.length).toBeLessThanOrEqual(LIMIT)
  const read = await readJsonWithinLimit(post(json), LIMIT)
  expect(read.ok).toBe(true)
})

test('a body over the ceiling is rejected without being parsed', async () => {
  const json = JSON.stringify({ ciphertext: 'a'.repeat(LIMIT) })
  const read = await readJsonWithinLimit(post(json), LIMIT)
  expect(read).toEqual({ ok: false, reason: 'too_large' })
})

test('a declared Content-Length over the ceiling short-circuits before the stream', async () => {
  // `body: null` would otherwise be "invalid_json"; if the answer is
  // "too_large" the header was consulted first and nothing was read.
  const stdin = {
    headers: new Headers({ 'content-length': String(LIMIT + 1) }),
    body: null,
  } as unknown as Request
  expect(await readJsonWithinLimit(stdin, LIMIT)).toEqual({ ok: false, reason: 'too_large' })
})

test('malformed, empty and non-object JSON are all invalid, never a crash', async () => {
  for (const body of ['', '{', 'null', '[]', '5', '"text"']) {
    expect(await readJsonWithinLimit(post(body), LIMIT)).toEqual({
      ok: false,
      reason: 'invalid_json',
    })
  }
})

test('the shared ceiling leaves room for a full ciphertext, IV, salt and label', () => {
  // 1.2 MB ciphertext + 64-byte IV + 128-byte salt + 120-char label + JSON
  expect(MAX_BACKUP_REQUEST_BYTES).toBeGreaterThan(1_200_000 + 512)
  expect(MAX_BACKUP_REQUEST_BYTES).toBeLessThan(1_400_000)
  expect(requestTooLargeMessage()).toContain('1.2 MB')
})
