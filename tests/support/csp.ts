/**
 * Shared facts about the CSP preview server. `playwright.config.ts` starts the
 * server, `tests/security/csp.spec.ts` points at it.
 */
export const CSP_PORT = Number(process.env.CSP_PORT ?? 4174)
export const CSP_URL = `http://127.0.0.1:${CSP_PORT}`

/** A CSP test only makes sense against a locally built dist/. */
export const CSP_RUNNABLE = !process.env.PLAYWRIGHT_BASE_URL

export interface CspViolation {
  directive: string
  blockedURI: string
  sourceFile: string
  lineNumber: number
  sample: string
}

declare global {
  interface Window {
    __cspViolations?: CspViolation[]
  }
}

/**
 * Records every securitypolicyviolation in the page, from document start.
 * Must be called before the first goto.
 */
export function collectCspViolations(page: import('@playwright/test').Page) {
  return page.addInitScript(() => {
    const bucket: CspViolation[] = []
    Object.defineProperty(window, '__cspViolations', { value: bucket, configurable: true })
    document.addEventListener('securitypolicyviolation', (event) => {
      bucket.push({
        directive: event.effectiveDirective || event.violatedDirective || 'unknown',
        blockedURI: event.blockedURI || '',
        sourceFile: event.sourceFile || '',
        lineNumber: event.lineNumber || 0,
        sample: event.sample || '',
      })
    })
  })
}

export async function readCspViolations(page: import('@playwright/test').Page) {
  return page.evaluate(() => window.__cspViolations ?? [])
}

/**
 * Cloudflare injects RUM (`/cdn-cgi/...`, static.cloudflareinsights.com) and a
 * challenge-platform bootstrap into pages served from its edge. The product
 * policy allows the RUM origins (see docs/CSP.md §9) and deliberately does not
 * allow the inline challenge bootstrap, so a report about those injected
 * resources is Cloudflare's, not a regression in our code. Local runs never
 * see them; this filter is what keeps a production run from failing on them.
 */
export function isCloudflareInjected(violation: CspViolation): boolean {
  const uri = violation.blockedURI || ''
  const sample = violation.sample || ''
  const file = violation.sourceFile || ''
  return (
    /cloudflareinsights\.com/i.test(uri) ||
    /cloudflareinsights\.com/i.test(sample) ||
    /cloudflareinsights\.com/i.test(file) ||
    /\/cdn-cgi\/challenge-platform\//i.test(uri) ||
    /\/cdn-cgi\/challenge-platform\//i.test(sample) ||
    /\/cdn-cgi\/challenge-platform\//i.test(file) ||
    /static\.cloudflareinsights\.com/i.test(uri) ||
    /static\.cloudflareinsights\.com/i.test(file)
  )
}

export function describeViolation(violation: CspViolation): string {  return [
    `directive=${violation.directive || 'unknown'}`,
    `blockedURI=${violation.blockedURI || '(empty)'}`,
    `sourceFile=${violation.sourceFile || '(empty)'}`,
    violation.lineNumber ? `line=${violation.lineNumber}` : '',
    violation.sample ? `sample=${violation.sample.slice(0, 80)}` : '',
  ]
    .filter(Boolean)
    .join(' ')
}
