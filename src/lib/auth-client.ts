import { createAuthClient } from 'better-auth/react'
import { magicLinkClient } from 'better-auth/client/plugins'

/**
 * Better Auth client. When the Worker is routed on `/api/*` of the same
 * origin, no baseURL is needed. Set VITE_AUTH_URL only for a split-origin
 * deployment (and add that origin to CSP connect-src).
 */
export const authClient = createAuthClient({
  baseURL: import.meta.env.VITE_AUTH_URL || undefined,
  plugins: [magicLinkClient()],
})

export const { useSession, signIn, signOut } = authClient

export type SocialProvider = 'google' | 'github' | 'linkedin'

export interface AuthCapabilities {
  providers: Record<SocialProvider, boolean>
  magicLink: boolean
}
