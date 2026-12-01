/**
 * Serves the built site with the *enforced* Content-Security-Policy taken
 * verbatim from `public/_headers`.
 *
 * The point is to exercise the production policy as a real response header
 * (the assets layer sends it that way), not as a `<meta>` tag and not as a
 * hand-copied string that can drift. Playwright starts this as a second
 * webServer; see `playwright.config.ts` and `tests/security/csp.spec.ts`.
 *
 * `public/_headers` now has two policies (site vs. editor) selected by path,
 * and Cloudflare joins the values of a header that two matching rules both
 * set — a comma-joined CSP is the intersection, i.e. the strictest wins. That
 * is why the `/app*` rule detaches the broad policy with `! Header` before
 * setting its own. This server implements the same rules in file order so the
 * test sees exactly what production sees; if the order or a detach is wrong,
 * the startup check below fails before Playwright runs a single test.
 *
 * Run `npm run build` first: this serves `dist/`, exactly like `vite preview`.
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { preview } from 'vite'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const headerFile = readFileSync(path.join(root, 'public/_headers'), 'utf8')

/**
 * `_headers` grammar: a rule line starts in column 0, its headers are indented,
 * a blank line closes the block, `#` starts a comment.
 */
function parseRules(text) {
  const rules = []
  let current = null
  for (const raw of text.split(/\r?\n/)) {
    if (/^\s*$/.test(raw)) {
      current = null
      continue
    }
    if (/^\s*#/.test(raw)) continue
    if (!/^\s/.test(raw)) {
      current = { pattern: raw.trim(), headers: [] }
      rules.push(current)
      continue
    }
    if (!current) throw new Error(`public/_headers: indented header without a rule: ${raw}`)
    const trimmed = raw.trim()
    if (trimmed.startsWith('!')) {
      // Detach: `! Header-Name`, no colon and no value.
      current.headers.push({ name: trimmed, value: '' })
      continue
    }
    const separator = raw.indexOf(':')
    if (separator === -1) throw new Error(`public/_headers: header without a colon: ${raw}`)
    current.headers.push({
      name: raw.slice(0, separator).trim(),
      value: raw.slice(separator + 1).trim(),
    })
  }
  return rules
}

const rules = parseRules(headerFile)

/** `*` is a greedy splat and may match nothing, so `/app*` also matches `/app`. */
function matches(pattern, pathname) {
  const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\*/g, '.*')
  return new RegExp(`^${escaped}$`).test(pathname)
}

/**
 * Headers for one pathname, in file order. A later rule that sets the same
 * header is joined with a comma (Cloudflare's behaviour); `! Name` removes what
 * earlier rules added.
 */
function headersFor(pathname) {
  const applied = new Map()
  for (const rule of rules) {
    if (!matches(rule.pattern, pathname)) continue
    for (const { name, value } of rule.headers) {
      const key = name.toLowerCase()
      if (key.startsWith('!')) {
        applied.delete(key.slice(1).trim())
        continue
      }
      const previous = applied.get(key)
      applied.set(key, previous ? `${previous}, ${value}` : value)
    }
  }
  return applied
}

const AD_ORIGIN = 'pagead2.googlesyndication.com'

// Every path that renders the editor with a CV in the DOM. `isEditorPath` in
// src/lib/accessGate.ts accepts both aliases, and a path missing here would
// silently fall back to the ad policy: the loader would run above the resume.
// Keep this list in sync with src/lib/accessGate.ts (tests/unit/access-gate.spec.ts
// pins the same paths).
const EDITOR_PATHS = ['/app', '/app/', '/app/doc/1', '/editor', '/editor/', '/editor/doc/1']

// Fail fast instead of letting the suite pass against the wrong policy.
const sitePolicy = headersFor('/').get('content-security-policy') ?? ''
if (!sitePolicy) throw new Error('public/_headers: / has no enforced CSP')
if (!sitePolicy.includes(AD_ORIGIN)) {
  throw new Error('public/_headers: / does not allow AdSense — check the /* policy')
}
for (const editorPath of EDITOR_PATHS) {
  const editorPolicy = headersFor(editorPath).get('content-security-policy') ?? ''
  if (!editorPolicy) throw new Error(`public/_headers: ${editorPath} has no enforced CSP`)
  if (editorPolicy.includes(AD_ORIGIN)) {
    throw new Error(
      `public/_headers: ${editorPath} inherits the AdSense policy — its rule must come after /* and detach it with "! Content-Security-Policy"`,
    )
  }
}

const port = Number(process.env.CSP_PORT ?? 4174)

/** Applies the matching `_headers` CSP to every response, before the static files. */
const cspFromHeaders = {
  name: 'csp-from-public-headers',
  configurePreviewServer(server) {
    server.middlewares.use((request, response, next) => {
      const pathname = decodeURIComponent((request.url ?? '/').split('?')[0])
      for (const [name, value] of headersFor(pathname)) {
        // Only the enforced policy: the Report-Only line exists in `_headers`
        // for the production edge, but serving it here would fire
        // `report-uri /api/csp-report` at the preview server (no Worker, 500).
        if (name === 'content-security-policy') response.setHeader(name, value)
      }
      next()
    })
  },
}

await preview({
  root,
  logLevel: 'warn',
  plugins: [cspFromHeaders],
  preview: {
    host: '127.0.0.1',
    port,
    strictPort: true,
  },
})
