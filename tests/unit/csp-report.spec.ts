import { expect, test } from '@playwright/test'
import {
  CSP_REPORT_LIMIT_BYTES,
  normalizeBlockedOrigin,
  normalizeDirective,
  parseCspReport,
} from '../../src/lib/cspReport'

/**
 * The CSP report endpoint makes a privacy promise: a path, a query string, a
 * data: URI payload or any page text can never reach D1 through it. Before
 * this module existed those rules lived in `worker/index.ts`, which imports
 * `cloudflare:workers` and therefore cannot be imported by a test — the
 * promise was checked by hand once (see docs/CSP.md) and unguarded afterwards.
 *
 * These cases are the same ones used for that manual run, now pinned.
 */

test.describe('csp report parsing', () => {
  test('a blocked-uri keeps only scheme://host', () => {
    const report = parseCspReport(
      JSON.stringify({
        'csp-report': {
          'effective-directive': 'img-src',
          'blocked-uri': 'https://tracker.example/pixel.png?uid=12345#frag',
          'document-uri': 'https://cv.example/app?token=SECRET',
          'script-sample': 'const cv = "Alice Tan, alice@example.com"',
          referrer: 'https://cv.example/app',
          'source-file': 'https://cv.example/assets/App-123.js',
          'line-number': 42,
        },
      }),
    )

    expect(report).toEqual({ directive: 'img-src', blockedOrigin: 'https://tracker.example' })
    const serialized = JSON.stringify(report)
    for (const forbidden of ['pixel.png', 'uid', 'frag', 'SECRET', 'Alice', 'example.com', 'line']) {
      expect(serialized, `leaked ${forbidden}`).not.toContain(forbidden)
    }
  })

  test('a data: URI is reduced to the scheme, so a photo cannot be stored', () => {
    const base64 = Buffer.from('not-really-a-jpeg-but-long-enough-to-matter').toString('base64')
    const report = parseCspReport(
      JSON.stringify([
        {
          type: 'csp-violation',
          body: {
            effectiveDirective: 'img-src',
            blockedURL: `data:image/jpeg;base64,${base64}`,
            sample: 'sample text',
          },
        },
      ]),
    )

    expect(report).toEqual({ directive: 'img-src', blockedOrigin: 'data:' })
    expect(JSON.stringify(report)).not.toContain(base64.slice(0, 12))
  })

  test('blob: URLs lose their origin and uuid', () => {
    expect(normalizeBlockedOrigin('blob:https://cv.example/6f1c-uuid')).toBe('blob:')
  })

  test('the Reporting API array shape parses the same as the legacy wrapper', () => {
    const arrayShape = parseCspReport(
      JSON.stringify([
        { type: 'csp-violation', body: { effectiveDirective: 'connect-src', blockedURL: 'https://api.example/v1' } },
      ]),
    )
    const legacyShape = parseCspReport(
      JSON.stringify({ 'csp-report': { 'violated-directive': 'connect-src', 'blocked-uri': 'https://api.example/v1' } }),
    )

    expect(arrayShape).toEqual({ directive: 'connect-src', blockedOrigin: 'https://api.example' })
    expect(legacyShape).toEqual(arrayShape)
  })

  test('script-sample does not change the output', () => {
    const withSample = parseCspReport(
      JSON.stringify({ 'csp-report': { 'effective-directive': 'script-src', 'blocked-uri': 'inline', 'script-sample': 'alert(1)' } }),
    )
    const withoutSample = parseCspReport(
      JSON.stringify({ 'csp-report': { 'effective-directive': 'script-src', 'blocked-uri': 'inline' } }),
    )

    expect(withSample).toEqual({ directive: 'script-src', blockedOrigin: 'inline' })
    expect(withSample).toEqual(withoutSample)
  })

  test('a long or malformed directive becomes "unknown" instead of reaching the table', () => {
    expect(normalizeDirective('a'.repeat(200))).toBe('unknown')
    expect(normalizeDirective('img-src; script-src')).toBe('unknown')
    expect(normalizeDirective("<script>alert('x')</script>")).toBe('unknown')
    expect(normalizeDirective(undefined)).toBe('unknown')

    const report = parseCspReport(
      JSON.stringify({ 'csp-report': { 'effective-directive': 'x'.repeat(300), 'blocked-uri': 'inline' } }),
    )
    expect(report).toEqual({ directive: 'unknown', blockedOrigin: 'inline' })
  })

  test('garbage input yields no row at all', () => {
    expect(parseCspReport('not json')).toBeNull()
    expect(parseCspReport('[]')).toBeNull()
    expect(parseCspReport('null')).toBeNull()
    expect(parseCspReport('{"csp-report":"nope"}')).toBeNull()
    expect(parseCspReport('{"csp-report":{}}')).toBeNull()
    expect(parseCspReport('{"unrelated":true}')).toBeNull()
  })

  test('a document-uri on its own is not a report', () => {
    // Nothing but page context: without a directive or a blocked URI there is
    // nothing safe to count, so nothing is stored.
    expect(parseCspReport(JSON.stringify({ 'csp-report': { 'document-uri': 'https://cv.example/app' } }))).toBeNull()
  })

  test('the 8 KB ceiling is the number the endpoint reads', () => {
    expect(CSP_REPORT_LIMIT_BYTES).toBe(8 * 1024)
  })
})
