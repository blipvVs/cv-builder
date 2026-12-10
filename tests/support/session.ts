import type { BrowserContext, Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

/**
 * Session stubs for the local suite.
 *
 * `npm run preview` serves `dist/` only: there is no auth Worker, so the real
 * `/api/auth/get-session` returns nothing and every editor test would land on
 * the sign-in wall. These helpers answer the two auth endpoints the way the
 * Worker would, so the editor flows keep exercising the app instead of the
 * gate. Production keeps using the real session.
 */

const pkg = JSON.parse(
  readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
) as { version: string }

/** The release the suite is running against, from `package.json`. */
export const RELEASE_VERSION = pkg.version

/** Where the editor records which release bulletin has been dismissed. */
export const WHATS_NEW_KEY = 'cvbuilder.whats-new.v1'

/**
 * The one-per-release bulletin has its own spec (`tests/e2e/whats-new.spec.ts`).
 * Every other editor test starts with the current version already read, so a
 * dialog that appears on a fresh browser can never block a click mid-flow.
 * A spec that wants to see it adds an init script after these helpers, which
 * runs later and wins.
 */
export async function seedReadRelease(target: Page | BrowserContext) {
  await target.addInitScript(
    ({ key, version }) => {
      try {
        window.localStorage.setItem(key, version)
      } catch {
        /* storage blocked: the editor's own path already handles that */
      }
    },
    { key: WHATS_NEW_KEY, version: RELEASE_VERSION },
  )
}

const future = () => new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
const past = () => new Date(Date.now() - 60 * 1000).toISOString()

export interface FakeSessionOptions {
  userId?: string
  email?: string
  name?: string
}

/**
 * A session payload for any account. The local workspace is keyed by
 * `user.id`, so the account-switch tests need more than the one default.
 */
export function fakeSession({
  userId = 'stub-user',
  email = 'qa@localcvbuilder.test',
  name = 'QA Tester',
}: FakeSessionOptions = {}) {
  return {
    session: {
      id: `stub-session-${userId}`,
      token: `stub-token-${userId}`,
      userId,
      expiresAt: future(),
      createdAt: past(),
      updatedAt: past(),
      ipAddress: '127.0.0.1',
      userAgent: 'playwright',
    },
    user: {
      id: userId,
      email,
      name,
      emailVerified: true,
      image: null,
      createdAt: past(),
      updatedAt: past(),
    },
  }
}

export const FAKE_SESSION = fakeSession()

/**
 * The IndexedDB database the editor uses for the default stub account. The
 * suite reads it directly in a few places; it is derived the same way the app
 * derives it (`cvbuilder.cv.u.<user id>`).
 */
export const STUB_DATABASE = `cvbuilder.cv.u.${FAKE_SESSION.user.id}`

export interface AuthCapabilitiesStub {
  providers: { google: boolean; github: boolean; linkedin: boolean }
  magicLink: boolean
}

type RouteTarget = Page | BrowserContext

async function json(target: RouteTarget, url: string, body: unknown) {
  await target.route(url, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'cache-control': 'no-store' },
      body: JSON.stringify(body),
    })
  })
}

/** A signed-in session, so the editor route renders the workspace. */
export async function stubSignedInSession(
  target: RouteTarget,
  session: ReturnType<typeof fakeSession> = FAKE_SESSION,
  { seedRelease = true }: { seedRelease?: boolean } = {},
) {
  if (seedRelease) await seedReadRelease(target)
  await json(target, '**/api/auth/get-session*', session)
}

/** Explicitly signed out, so the wall is the only thing that can render. */
export async function stubSignedOutSession(target: RouteTarget) {
  await seedReadRelease(target)
  await json(target, '**/api/auth/get-session*', null)
}

/** Pin what the Worker would report, so the wall's buttons are deterministic. */
export async function stubAuthCapabilities(
  target: RouteTarget,
  capabilities: AuthCapabilitiesStub,
) {
  await json(target, '**/api/auth/capabilities*', capabilities)
}

/**
 * Same session, but answered inside the page instead of through the network
 * layer. Playwright's routing does not reach every request on a page that a
 * service worker controls, and the offline spec reloads exactly such a page
 * with the network off — there the session check has to be answered before it
 * leaves the page. Applies to every page in the context, now and later.
 */
export async function installSignedInSession(
  context: BrowserContext,
  session: typeof FAKE_SESSION = FAKE_SESSION,
) {
  await seedReadRelease(context)
  await context.addInitScript((payload) => {
    const original = window.fetch.bind(window)
    window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
      const raw =
        typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
      let pathname = ''
      try {
        pathname = new URL(raw, window.location.origin).pathname
      } catch {
        pathname = ''
      }
      if (pathname === '/api/auth/get-session') {
        return Promise.resolve(
          new Response(JSON.stringify(payload), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          }),
        )
      }
      return original(input, init)
    }) as typeof fetch
  }, session)
}
