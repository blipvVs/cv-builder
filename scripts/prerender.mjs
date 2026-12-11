/**
 * Writes the public pages as complete HTML into `dist/`, after both Vite runs.
 *
 * `npm run build`:
 *   1. `tsc -b` and `vite build` — the normal client bundle and `dist/index.html`
 *   2. `vite build --ssr src/entry-server.tsx` — a Node-renderable bundle
 *   3. this script:
 *        - `dist/index.html` gets the landing page's markup inside `#root`
 *        - `dist/privacy.html`, `terms.html`, `contact.html`, `support.html`
 *          get theirs, with their own title / canonical / `og:url`
 *        - `dist/app.html` and `dist/login.html` keep the untouched boot shell,
 *          so the editor and sign-in pages still start from "Opening your local
 *          workspace…" instead of flashing the landing page
 *
 * Cloudflare's default `auto-trailing-slash` HTML handling serves `/privacy`
 * from `dist/privacy.html` (200, no redirect), and `vite preview` does the same
 * through its own HTML fallback, so the checks the lead asked for run against
 * exactly what production serves.
 *
 * The script fails the build when a page comes back without an `<h1>` or
 * suspiciously small, so a silent regression cannot ship.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(root, 'dist')
const ssrEntry = path.join(root, 'dist-ssr', 'entry-server.js')

const { renderStaticPage, renderNotFoundPage, staticHead, staticNotFoundHead, STATIC_PATHS } =
  await import(pathToFileURL(ssrEntry).href)

const shell = await readFile(path.join(dist, 'index.html'), 'utf8')

// The boot shell is what /app, /login and the editor deep links used to get.
// Its head is copied from the landing page, so the static `index, follow` and
// the canonical pointing at `/` would advertise them as duplicates of the home
// page before `applyPageMeta` ever runs. Mark them noindex and drop the
// canonical here; the runtime meta still keeps them out of the index.
const appShell = shell
  .replace(/<meta\s+name="robots"[^>]*>/, '<meta name="robots" content="noindex, follow" />')
  .replace(/\s*<link rel="canonical"[^>]*>/, '')

if (!appShell.includes('content="noindex, follow"') || appShell.includes('rel="canonical"')) {
  throw new Error('prerender: the app/login shell still carries the landing page index metadata')
}

for (const file of ['app.html', 'login.html']) {
  await writeFile(path.join(dist, file), appShell)
}

/** `<div id="root">…</div>` immediately before the `<noscript>` block. */
const ROOT_BLOCK = /<div id="root">[\s\S]*?<\/div>(\s*<noscript>)/

// Running this twice against the same dist/ would treat an already-prerendered
// index.html as the shell and silently copy the landing page into every route.
// The script only ever runs inside `npm run build`, after a fresh client build.
if (!ROOT_BLOCK.test(shell)) {
  throw new Error(
    'dist/index.html is already prerendered; run `npm run build` instead of the script alone',
  )
}

const origin = /<link rel="canonical" href="([^"]+)"/.exec(shell)?.[1]?.replace(/\/$/, '')
if (!origin) throw new Error('dist/index.html has no canonical URL; cannot derive the origin')

function escapeAttribute(value) {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
}

/** Replace one attribute of the first tag matched by `pattern`. */
function setAttribute(html, pattern, attribute, value) {
  const match = pattern.exec(html)
  if (!match) throw new Error(`prerender: no match for ${pattern}`)
  const attributePattern = new RegExp(`(${attribute}=")[^"]*(")`)
  if (!attributePattern.test(match[0])) {
    throw new Error(`prerender: ${pattern} has no ${attribute}`)
  }
  const replaced = match[0].replace(attributePattern, `$1${escapeAttribute(value)}$2`)
  return html.slice(0, match.index) + replaced + html.slice(match.index + match[0].length)
}

const head = {
  title: /<title>[\s\S]*?<\/title>/,
  description: /<meta\s+name="description"[\s\S]*?\/>/,
  ogDescription: /<meta\s+property="og:description"[\s\S]*?\/>/,
  twitterDescription: /<meta\s+name="twitter:description"[\s\S]*?\/>/,
  robots: /<meta\s+name="robots"[^>]*\/>/,
  canonical: /<link rel="canonical"[^>]*\/>/,
  ogUrl: /<meta\s+property="og:url"[\s\S]*?\/>/,
  ogTitle: /<meta\s+property="og:title"[\s\S]*?\/>/,
  twitterTitle: /<meta\s+name="twitter:title"[\s\S]*?\/>/,
}

const summary = []

/**
 * `dist/404.html` is what the assets layer serves for an unknown path
 * (`not_found_handling = "404-page"` in wrangler.toml). It must carry the 404
 * copy and a `noindex` head, never the landing page's `index, follow` and
 * canonical — otherwise Googlebot would count every typo as a duplicate home
 * page. It is never hydrated: its marker cannot match a real pathname.
 */
{
  const markup = renderNotFoundPage()
  if (!markup.includes('<h1')) throw new Error('prerender: the 404 page rendered without an <h1>')

  let page = shell.replace(
    ROOT_BLOCK,
    (_match, noscript) => `<div id="root" data-prerendered="/404">${markup}</div>${noscript}`,
  )
  page = page.replace(head.title, `<title>${escapeAttribute(staticNotFoundHead().title)}</title>`)
  page = page.replace(/\s*<link rel="canonical"[^>]*\/>/, '')
  page = page.replace(/\s*<meta\s+property="og:url"[\s\S]*?\/>/, '')
  page = page.replace(head.robots, '<meta name="robots" content="noindex, follow" />')

  if (!page.includes('content="noindex, follow"') || page.includes('rel="canonical"')) {
    throw new Error('prerender: the 404 page still advertises itself for the index')
  }

  await writeFile(path.join(dist, '404.html'), page)
  summary.push({ route: '/404', file: 'dist/404.html', bytes: Buffer.byteLength(page), h1: 1 })
}

for (const route of STATIC_PATHS) {
  const markup = renderStaticPage(route)
  if (!markup.includes('<h1')) {
    throw new Error(`prerender: ${route} rendered without an <h1>`)
  }

  const { title, description } = staticHead(route)
  const url = `${origin}${route}`

  let page = shell.replace(
    ROOT_BLOCK,
    (_match, noscript) =>
      `<div id="root" data-prerendered="${route}">${markup}</div>${noscript}`,
  )
  page = page.replace(head.title, `<title>${escapeAttribute(title)}</title>`)
  page = setAttribute(page, head.canonical, 'href', url)
  page = setAttribute(page, head.ogUrl, 'content', url)
  page = setAttribute(page, head.ogTitle, 'content', title)
  page = setAttribute(page, head.twitterTitle, 'content', title)
  if (description) {
    page = setAttribute(page, head.description, 'content', description)
    page = setAttribute(page, head.ogDescription, 'content', description)
    page = setAttribute(page, head.twitterDescription, 'content', description)
  }

  const isContentPage = route === '/about' || route.startsWith('/guides/')
  const isGuideIndex = route === '/guides'
  const minimum = route === '/' ? 40_000 : isContentPage ? 15_000 : isGuideIndex ? 8_000 : 0
  if (Buffer.byteLength(page) < minimum) {
    throw new Error(`prerender: ${route} is only ${Buffer.byteLength(page)} bytes (expected ${minimum})`)
  }

  const file = route === '/' ? 'index.html' : `${route.slice(1)}.html`
  const target = path.join(dist, file)
  await mkdir(path.dirname(target), { recursive: true })
  await writeFile(target, page)
  summary.push({
    route,
    file: `dist/${file}`,
    bytes: Buffer.byteLength(page),
    h1: (page.match(/<h1[\s>]/g) ?? []).length,
  })
}

for (const row of summary) {
  console.log(`[prerender] ${row.route.padEnd(9)} ${row.file.padEnd(20)} ${row.bytes} bytes  h1=${row.h1}`)
}
