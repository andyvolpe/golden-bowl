import type { z } from 'zod'
import { SESSION_COOKIE, readCookie, verifySession } from '@server/services'

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details?: unknown,
  ) {
    super(message)
  }
}

export function json(data: unknown, status = 200, headers: HeadersInit = {}): Response {
  const h = new Headers(headers)
  h.set('Content-Type', 'application/json; charset=utf-8')
  h.set('Cache-Control', 'no-store')
  return new Response(JSON.stringify(data), { status, headers: h })
}

export function text(body: string, type: string, status = 200): Response {
  return new Response(body, { status, headers: { 'Content-Type': type, 'Cache-Control': 'no-store' } })
}

export function error(status: number, message: string, headers: HeadersInit = {}): Response {
  return json({ error: message }, status, headers)
}

/**
 * Parse the JSON body with a shared Zod schema. An empty body counts as `{}`.
 * `force` is merged over the body before validation (path params, forced source).
 * Throws HttpError(400) with the Zod issues on failure.
 */
export async function parseJson<S extends z.ZodType>(
  req: Request,
  schema: S,
  force: Record<string, unknown> = {},
): Promise<z.output<S>> {
  let raw: unknown = {}
  const body = await req.text()
  if (body.trim()) {
    try {
      raw = JSON.parse(body)
    } catch {
      throw new HttpError(400, 'Body is not valid JSON')
    }
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    if (Object.keys(force).length === 0 && schema.safeParse(raw).success) return schema.parse(raw)
    throw new HttpError(400, 'Body must be a JSON object')
  }
  const res = schema.safeParse({ ...raw, ...force })
  if (!res.success) throw new HttpError(400, 'Invalid request', res.error.issues)
  return res.data
}

export function hasSession(req: Request, env: { SESSION_SECRET: string }, now = Date.now()): boolean {
  const token = readCookie(req.headers.get('cookie'), SESSION_COOKIE)
  return verifySession(env.SESSION_SECRET, token, now)
}

/** Returns a 401 Response when the cookie is missing or invalid, else null. */
export function requireSession(req: Request, env: { SESSION_SECRET: string }): Response | null {
  return hasSession(req, env) ? null : error(401, 'Sign in')
}
