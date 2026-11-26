/**
 * The Worker forwards better-auth's error page here; keep the code when it is
 * well formed so the sentence can be specific.
 *
 * Kept separate from `authError.ts` so the Worker never bundles the UI
 * dictionaries: the Worker only needs this redirect helper.
 */
export function loginErrorPath(raw: string | null | undefined): string {
  if (typeof raw !== 'string') return '/login'
  const code = raw.trim().toLowerCase()
  if (!/^[a-z0-9_]{1,64}$/.test(code)) return '/login'
  return `/login?error=${code}`
}
