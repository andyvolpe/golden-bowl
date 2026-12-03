import { createHash, createHmac, timingSafeEqual } from 'node:crypto'

export const SESSION_COOKIE = 'gb_session'
export const SESSION_MAX_AGE_SECONDS = 180 * 24 * 60 * 60

/** Constant-time string equality that never throws on a length mismatch. */
function safeEqual(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest()
  const hb = createHash('sha256').update(b).digest()
  return timingSafeEqual(ha, hb) && a.length === b.length
}

export function checkPassphrase(given: string, expected: string): boolean {
  if (!expected) return false
  return safeEqual(given, expected)
}

/** Authorization header value against the expected MCP token. Accepts "Bearer <token>". */
export function checkBearer(header: string | null | undefined, expected: string): boolean {
  if (!header || !expected) return false
  const m = /^Bearer (.+)$/.exec(header.trim())
  return m ? safeEqual(m[1]!, expected) : false
}

/** `x-api-key` header value against the expected MCP token: the bare token, no scheme. */
export function checkApiKey(header: string | null | undefined, expected: string): boolean {
  if (!header || !expected) return false
  return safeEqual(header.trim(), expected)
}

/** Either way of presenting the MCP token: `Authorization: Bearer <token>` or `x-api-key: <token>`. */
export function checkMcpToken(headers: Headers, expected: string): boolean {
  return checkBearer(headers.get('authorization'), expected) || checkApiKey(headers.get('x-api-key'), expected)
}

const mac = (secret: string, payload: string) =>
  createHmac('sha256', secret).update(payload).digest('hex')

/** Token is `<expiry epoch ms>.<hmac hex>`. `now` is epoch ms. */
export function signSession(secret: string, now: number): string {
  const expiry = String(now + SESSION_MAX_AGE_SECONDS * 1000)
  return `${expiry}.${mac(secret, expiry)}`
}

export function verifySession(secret: string, token: string | null | undefined, now: number): boolean {
  if (!token || !secret) return false
  const dot = token.indexOf('.')
  if (dot < 1) return false
  const expiry = token.slice(0, dot)
  const sig = token.slice(dot + 1)
  if (!/^\d+$/.test(expiry)) return false
  if (!safeEqual(sig, mac(secret, expiry))) return false
  return Number(expiry) > now
}

export function sessionCookie(token: string): string {
  return `${SESSION_COOKIE}=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${SESSION_MAX_AGE_SECONDS}`
}

export function clearSessionCookie(): string {
  return `${SESSION_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`
}

export function readCookie(header: string | null | undefined, name: string): string | null {
  if (!header) return null
  for (const part of header.split(';')) {
    const eq = part.indexOf('=')
    if (eq < 0) continue
    if (part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim()
  }
  return null
}
