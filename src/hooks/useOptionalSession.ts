import { useEffect, useState } from 'react'

export interface SessionSummary {
  user: {
    id: string
    email: string
    name?: string | null
    image?: string | null
  }
}

/**
 * Lightweight session reader for the app shell. It deliberately does not pull
 * the Better Auth client into the editor chunk; the login page owns the full
 * client. A missing auth Worker simply resolves to `null`.
 */
export function useOptionalSession() {
  const [session, setSession] = useState<SessionSummary | null>(null)
  const [checked, setChecked] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetch('/api/auth/get-session', { credentials: 'include' })
      .then(async (response) => (response.ok ? ((await response.json()) as SessionSummary | null) : null))
      .then((result) => {
        if (cancelled) return
        setSession(result?.user ? result : null)
      })
      .catch(() => {
        if (cancelled) return
        setSession(null)
      })
      .finally(() => {
        if (!cancelled) setChecked(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  return { session, checked }
}
