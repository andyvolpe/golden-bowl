import { describe, expect, it } from 'vitest'
import {
  checkApiKey,
  checkBearer,
  checkMcpToken,
  checkPassphrase,
  readCookie,
  sessionCookie,
  signSession,
  verifySession,
} from '../services/session'

const DAY = 86_400_000

describe('session', () => {
  it('signs and verifies a round trip', () => {
    const t = signSession('secret', 1_000)
    expect(verifySession('secret', t, 2_000)).toBe(true)
  })
  it('rejects an expired token', () => {
    const t = signSession('secret', 0)
    expect(verifySession('secret', t, 181 * DAY)).toBe(false)
    expect(verifySession('secret', t, 179 * DAY)).toBe(true)
  })
  it('rejects the wrong secret and a tampered expiry', () => {
    const t = signSession('secret', 0)
    expect(verifySession('other', t, 1)).toBe(false)
    const [, sig] = t.split('.')
    expect(verifySession('secret', `${99999999999999}.${sig}`, 1)).toBe(false)
    expect(verifySession('secret', 'garbage', 1)).toBe(false)
  })
  it('checkPassphrase handles a different length without throwing', () => {
    expect(checkPassphrase('short', 'a much longer passphrase')).toBe(false)
    expect(checkPassphrase('same', 'same')).toBe(true)
    expect(checkPassphrase('', '')).toBe(false)
  })
  it('checkBearer compares the token', () => {
    expect(checkBearer('Bearer abc', 'abc')).toBe(true)
    expect(checkBearer('Bearer abd', 'abc')).toBe(false)
    expect(checkBearer('Bearer ab', 'abc')).toBe(false)
    expect(checkBearer(undefined, 'abc')).toBe(false)
  })
  it('checkApiKey takes the bare token, checkMcpToken takes either header', () => {
    expect(checkApiKey('abc', 'abc')).toBe(true)
    expect(checkApiKey(' abc ', 'abc')).toBe(true)
    expect(checkApiKey('Bearer abc', 'abc')).toBe(false)
    expect(checkApiKey(undefined, 'abc')).toBe(false)
    expect(checkApiKey('abc', '')).toBe(false)
    expect(checkMcpToken(new Headers({ authorization: 'Bearer abc' }), 'abc')).toBe(true)
    expect(checkMcpToken(new Headers({ 'x-api-key': 'abc' }), 'abc')).toBe(true)
    expect(checkMcpToken(new Headers({ 'x-api-key': 'abd' }), 'abc')).toBe(false)
    expect(checkMcpToken(new Headers(), 'abc')).toBe(false)
  })
  it('builds and reads cookies', () => {
    const c = sessionCookie('tok')
    expect(c).toContain('HttpOnly')
    expect(c).toContain('Secure')
    expect(c).toContain('SameSite=Lax')
    expect(c).toContain('Path=/')
    expect(c).toContain(`Max-Age=${180 * 86400}`)
    expect(readCookie('a=1; gb_session=tok; b=2', 'gb_session')).toBe('tok')
    expect(readCookie(null, 'x')).toBeNull()
  })
})
