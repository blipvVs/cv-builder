/**
 * Sign-in error codes → one sentence a person can act on.
 *
 * better-auth answers a failed OAuth round trip with a redirect to
 * `/api/auth/error?error=<code>`; the Worker sends that on to `/login?error=`
 * so the visitor stays on our own page. The codes below are the ones the
 * Google flow actually produces; anything unknown still gets a plain sentence
 * instead of a raw code on a public page.
 */

const MESSAGES: Record<string, string> = {
  access_denied: 'Sign-in was cancelled. You can try again whenever you are ready.',
  state_mismatch:
    'That sign-in attempt expired or was opened in another tab. Start again from this page.',
  state_not_found:
    'That sign-in attempt expired. Start again from this page — it only takes a moment.',
  please_restart_the_process:
    'That sign-in attempt expired. Start again from this page — it only takes a moment.',
  invalid_code:
    'Google could not confirm the sign-in. Try again, and pick the same account you started with.',
  oauth_code_verifier_not_found:
    'That sign-in attempt expired. Start again from this page — it only takes a moment.',
  email_not_found: 'That account did not share an email address, so it cannot be used here.',
}

export const DEFAULT_SIGN_IN_ERROR =
  'Sign-in did not finish. Try again — nothing you wrote has been lost.'

/** Codes are echoed back by the provider, so only a small, known shape reaches
 *  the page: anything else is collapsed to the default sentence. */
export function signInErrorMessage(raw: string | null | undefined): string {
  if (typeof raw !== 'string') return DEFAULT_SIGN_IN_ERROR
  const code = raw.trim().toLowerCase()
  if (!/^[a-z0-9_]{1,64}$/.test(code)) return DEFAULT_SIGN_IN_ERROR
  return MESSAGES[code] ?? DEFAULT_SIGN_IN_ERROR
}

/** The Worker forwards better-auth's error page here; keep the code when it is
 *  well formed so the sentence can be specific. */
export function loginErrorPath(raw: string | null | undefined): string {
  if (typeof raw !== 'string') return '/login'
  const code = raw.trim().toLowerCase()
  if (!/^[a-z0-9_]{1,64}$/.test(code)) return '/login'
  return `/login?error=${code}`
}
