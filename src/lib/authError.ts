import { getLocale, translatorFor } from '@/i18n/core'
import type { MessageKey, Translator } from '@/i18n/core'
import { loginErrorPath } from './loginErrorPath'

export { loginErrorPath }

/**
 * Sign-in error codes → one sentence a person can act on.
 *
 * better-auth answers a failed OAuth round trip with a redirect to
 * `/api/auth/error?error=<code>`; the Worker sends that on to `/login?error=`
 * so the visitor stays on our own page. The codes below are the ones the
 * Google flow actually produces; anything unknown still gets a plain sentence
 * instead of a raw code on a public page.
 */

const MESSAGE_KEYS: Record<string, MessageKey> = {
  access_denied: 'auth.accessDenied',
  state_mismatch: 'auth.stateMismatch',
  state_not_found: 'auth.expired',
  please_restart_the_process: 'auth.expired',
  invalid_code: 'auth.invalidCode',
  oauth_code_verifier_not_found: 'auth.expired',
  email_not_found: 'auth.emailNotFound',
}

/** Codes are echoed back by the provider, so only a small, known shape is
 *  accepted: anything else collapses to the default sentence's key. */
export function signInErrorKey(raw: string | null | undefined): MessageKey {
  if (typeof raw !== 'string') return 'auth.default'
  const code = raw.trim().toLowerCase()
  if (!/^[a-z0-9_]{1,64}$/.test(code)) return 'auth.default'
  return MESSAGE_KEYS[code] ?? 'auth.default'
}

/**
 * One sentence for a provider code. Callers that re-render on a language
 * change should resolve the key with their own translator (`useT()`), so the
 * sentence follows the reader instead of being frozen at import time.
 */
export function signInErrorMessage(
  raw: string | null | undefined,
  t: Translator = translatorFor(getLocale()),
): string {
  return t(signInErrorKey(raw))
}
