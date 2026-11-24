/* Minimal offline shell for cv-builder. Hashed assets are cache-first; page
   navigations are network-first so a new deploy is picked up immediately.
   The few unhashed public files the document needs before the bundle runs
   (/theme-init.js, /manifest.webmanifest) are network-first with a cache
   fallback: online they always come from the network, so a deploy is picked
   up on the next visit, and offline the last copy keeps the theme and the
   manifest working. */
const CACHE = 'cvbuilder-shell-v1'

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

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        // One at a time: a single missing file must not void the whole precache.
        Promise.all(
          ['/', '/index.html', ...PUBLIC_FILES].map((path) =>
            cache.add(path).catch(() => undefined),
          ),
        ),
      )
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const cached = await caches.match('/index.html')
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
