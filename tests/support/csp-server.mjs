/**
 * Serves the built site with the *enforced* Content-Security-Policy taken
 * verbatim from `public/_headers`.
 *
 * The point is to exercise the production policy as a real response header
 * (Cloudflare Pages sends it that way), not as a `<meta>` tag and not as a
 * hand-copied string that can drift. Playwright starts this as a second
 * webServer; see `playwright.config.ts` and `tests/security/csp.spec.ts`.
 *
 * Run `npm run build` first: this serves `dist/`, exactly like `vite preview`.
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { preview } from 'vite'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const headerFile = readFileSync(path.join(root, 'public/_headers'), 'utf8')
const policyLine = headerFile
  .split(/\r?\n/)
  .find((line) => /^\s*Content-Security-Policy:/i.test(line))

if (!policyLine) {
  throw new Error('public/_headers has no enforced Content-Security-Policy line')
}

// `Content-Security-Policy: <policy>` → `<policy>`; the Report-Only line is
// intentionally not served here so violations come from the enforced policy.
const policy = policyLine.slice(policyLine.indexOf(':') + 1).trim()
const port = Number(process.env.CSP_PORT ?? 4174)

await preview({
  root,
  logLevel: 'warn',
  preview: {
    host: '127.0.0.1',
    port,
    strictPort: true,
    headers: { 'Content-Security-Policy': policy },
  },
})
