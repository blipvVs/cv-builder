import { expect, test } from '@playwright/test'
import {
  DEFAULT_SIGN_IN_ERROR,
  loginErrorPath,
  signInErrorMessage,
} from '../../src/lib/authError'

/**
 * A failed OAuth round trip comes back as a query string, so both directions
 * matter: the Worker must not pass an arbitrary code into a redirect, and the
 * page must never print a raw code where a person expects a sentence.
 */

test('a known code becomes an actionable sentence', () => {
  expect(signInErrorMessage('access_denied')).toMatch(/cancelled/i)
  expect(signInErrorMessage('state_mismatch')).toMatch(/expired/i)
  expect(signInErrorMessage('state_not_found')).toMatch(/expired/i)
  expect(signInErrorMessage('invalid_code')).toMatch(/try again/i)
  // Case and whitespace from the provider are normalised, not rendered.
  expect(signInErrorMessage('  INVALID_CODE ')).toBe(signInErrorMessage('invalid_code'))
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
    expect(signInErrorMessage(raw as string | null | undefined), String(raw)).toBe(
      DEFAULT_SIGN_IN_ERROR,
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
