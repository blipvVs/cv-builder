/**
 * Reading a JSON request body without trusting its size.
 *
 * `await request.json()` buffers whatever was sent before any limit can run, so
 * a hostile client can spend the Worker's memory on a body it could never be
 * allowed to store. This reads the stream, stops at the ceiling, and only then
 * parses.
 *
 * Keep this file dependency-free: `worker/index.ts` imports it directly and it
 * is also unit-tested under Node, where `Request` exists as a global.
 */

export type JsonBodyRead =
  | { ok: true; value: Record<string, unknown> }
  | { ok: false; reason: 'too_large' | 'invalid_json' }

export async function readJsonWithinLimit(
  request: Request,
  limit: number,
): Promise<JsonBodyRead> {
  // The cheap check first: a browser always declares the length, so most
  // oversized uploads never get their stream read at all.
  const declared = Number(request.headers.get('content-length') ?? '')
  if (Number.isFinite(declared) && declared > limit) {
    return { ok: false, reason: 'too_large' }
  }

  if (!request.body) return { ok: false, reason: 'invalid_json' }

  const reader = request.body.getReader()
  const decoder = new TextDecoder()
  let text = ''
  let total = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if (!value) continue
      total += value.byteLength
      if (total > limit) {
        await reader.cancel().catch(() => undefined)
        return { ok: false, reason: 'too_large' }
      }
      text += decoder.decode(value, { stream: true })
    }
    text += decoder.decode()
  } catch {
    return { ok: false, reason: 'invalid_json' }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { ok: false, reason: 'invalid_json' }
  }

  // A bare `null`, a number or an array is not a payload object; treating those
  // as "invalid JSON" keeps the handler from dereferencing a non-object.
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, reason: 'invalid_json' }
  }
  return { ok: true, value: parsed as Record<string, unknown> }
}
