/* Minimal offline shell for cv-builder. Hashed assets are cache-first; page
   navigations are network-first so a new deploy is picked up immediately.
   The few unhashed public files the document needs before the bundle runs
   (/theme-init.js, /manifest.webmanifest) are network-first with a cache
   fallback: online they always come from the network, so a deploy is picked
   up on the next visit, and offline the last copy keeps the theme and the
   manifest working.

   Cache versioning: the cache name is a version tag. Bump it whenever the
   shell's contract changes (v2: user-scoped storage, `/api/*` untouched).
   `activate` keeps only the current name and deletes every other cache, so an
   older worker's shell cannot linger and mix old and new chunks.

   No client is ever reloaded from here. A tab that is already open keeps
   running the code it loaded; its next navigation is network-first, so it
   gets the new document and new hashed assets. Nothing in this worker caches
   `/sw.js` itself: the request falls through to the browser's own handling,
   and `_headers` serves it `no-cache`, so the update check sees the new file. */
const CACHE = 'cvbuilder-shell-v2'

/* Whitelist of caches that survive `activate`. Everything else this origin
   holds was written by an older version of this worker and is stale by
   definition — v1 today, whatever comes after v2 tomorrow. */
const KEEP = [CACHE]

/* Unhashed public files: precached at install (so the very first offline visit
   has them even if the worker only gained control after they were fetched) and
   refreshed on every online request (so a deploy never pins an old copy). */
const PUBLIC_FILES = ['/theme-init.js', '/manifest.webmanifest']

function cacheFirst(request) {
  return caches.match(request).then((cached) => {
    if (cached) return cached
    return fetch(request).then((response) => {
      if (response.ok) {
        const copy = response.clone()
        void caches.open(CACHE).then((cache) => cache.put(request, copy))
      }
      return response
    })
  })
}

function networkFirst(request) {
  return fetch(request)
    .then((response) => {
      if (response.ok) {
        const copy = response.clone()
        void caches.open(CACHE).then((cache) => cache.put(request, copy))
      }
      return response
    })
    // No /index.html fallback here: an HTML body served as JavaScript would
    // break the page instead of just losing the pre-paint theme hint.
    .catch(async () => (await caches.match(request)) ?? Response.error())
}

/** The editor's own entry document, served by Cloudflare from `dist/app.html`
 *  (see scripts/prerender.mjs). Offline navigations under `/app*` and
 *  `/editor*` must use it: `/index.html` is the prerendered marketing page and
 *  would make an offline editor load request fonts the editor never cached.
 *  `isEditorPath` in src/lib/accessGate.ts accepts the same paths. */
function isEditorPath(pathname) {
  return (
    pathname === '/app' ||
    pathname.startsWith('/app/') ||
    pathname === '/editor' ||
    pathname.startsWith('/editor/')
  )
}

/** Delete every cache whose name is not on the whitelist. */
function dropStaleCaches() {
  return caches
    .keys()
    .then((keys) =>
      Promise.all(
        keys.filter((key) => !KEEP.includes(key)).map((key) => caches.delete(key)),
      ),
    )
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        // One at a time: a single missing file must not void the whole precache.
        Promise.all(
          ['/', '/index.html', '/app', ...PUBLIC_FILES].map((path) =>
            cache.add(path).catch(() => undefined),
          ),
        ),
      )
      .catch(() => undefined)
      // Take over now rather than on the next full close of every tab: open
      // tabs keep running (no reload is forced) and their next navigation is
      // network-first, so it lands on the new deploy.
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    dropStaleCaches()
      .catch(() => undefined)
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // Never intercept the worker script: it must stay a plain network request
  // so the browser's own update check always sees the deployed copy.
  if (url.pathname === '/sw.js') return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        // Editor URLs fall back to the editor shell; anything else (the
        // marketing pages, a deep link to a guide) uses the prerendered
        // `/index.html`. The second lookup keeps a cache from before `/app`
        // was precached working.
        const shell = isEditorPath(url.pathname) ? '/app' : '/index.html'
        const cached = (await caches.match(shell)) ?? (await caches.match('/index.html'))
        return cached ?? Response.error()
      }),
    )
    return
  }

  if (PUBLIC_FILES.includes(url.pathname)) {
    event.respondWith(networkFirst(request))
    return
  }

  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/fonts/')) {
    event.respondWith(cacheFirst(request))
  }
})
