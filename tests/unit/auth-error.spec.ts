import { expect, test } from '@playwright/test'
import { loginErrorPath, signInErrorKey, signInErrorMessage } from '../../src/lib/authError'
import { translate } from '../../src/i18n/core'

/**
 * A failed OAuth round trip comes back as a query string, so both directions
 * matter: the Worker must not pass an arbitrary code into a redirect, and the
 * page must never print a raw code where a person expects a sentence.
 *
 * The sentence is resolved with an explicit English translator so this file
 * does not depend on the machine's own language.
 */

const en = (key: Parameters<typeof translate>[1]) => translate('en', key)

test('a known code becomes an actionable sentence', () => {
  expect(signInErrorMessage('access_denied', en)).toMatch(/cancelled/i)
  expect(signInErrorMessage('state_mismatch', en)).toMatch(/expired/i)
  expect(signInErrorMessage('state_not_found', en)).toMatch(/expired/i)
  expect(signInErrorMessage('invalid_code', en)).toMatch(/try again/i)
  // Case and whitespace from the provider are normalised, not rendered.
  expect(signInErrorMessage('  INVALID_CODE ', en)).toBe(signInErrorMessage('invalid_code', en))
})

test('the sentence follows the chosen language', () => {
  expect(signInErrorMessage('access_denied', (key, vars) => translate('ja', key, vars))).toBe(
    translate('ja', 'auth.accessDenied'),
  )
})

test('an unknown or hostile code never reaches the page', () => {
  for (const raw of [
    null,
    undefined,
    '',
    'SOMETHING_NEW',
    '<script>alert(1)</script>',
    'javascript:alert(1)',
    'a'.repeat(65),
    '../../etc/passwd',
  ]) {
    expect(signInErrorKey(raw as string | null | undefined), String(raw)).toBe('auth.default')
    expect(signInErrorMessage(raw as string | null | undefined, en)).toBe(
      translate('en', 'auth.default'),
    )
  }
})

test('the error redirect stays on this origin', () => {
  expect(loginErrorPath('state_mismatch')).toBe('/login?error=state_mismatch')
  expect(loginErrorPath(null)).toBe('/login')
  expect(loginErrorPath('https://evil.com')).toBe('/login')
  expect(loginErrorPath('//evil.com')).toBe('/login')
  expect(loginErrorPath('a b')).toBe('/login')
})
