import type { Context } from '@netlify/functions'

export default async (_req: Request, _context: Context): Promise<Response> =>
  Response.json({ error: 'not implemented' }, { status: 501 })
