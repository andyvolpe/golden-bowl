import type { Context } from '@netlify/functions'
import { z } from 'zod'
import {
  AdjustInput,
  CalendarDate,
  DinnerInput,
  PantryCategory,
  PantryItemInput,
  PantryItemPatch,
  PantryUnitChange,
  PutAwayBody,
  RecipeCategory,
  RecipeInput,
  ShoppingLineInput,
  ShoppingMarkBody,
  TrackingMode,
} from '@core/index'
import type { Db } from '@server/db/client'
import {
  BadRequest,
  Conflict,
  NotFound,
  type Services,
  checkPassphrase,
  clearSessionCookie,
  createServices,
  sessionCookie,
  signSession,
} from '@server/services'
import { withDb } from './lib/db'
import { type Env, readEnv } from './lib/env'
import { HttpError, error, hasSession, json, parseJson, text } from './lib/http'

type ApiEnv = Pick<Env, 'APP_PASSPHRASE' | 'SESSION_SECRET'> & Partial<Pick<Env, 'DATABASE_URL'>>

export type HandlerOptions = {
  /** Fixed services (tests). Wins over `withServices`. */
  services?: Services
  /** Production: build services per invocation. Defaults to a fresh neon Pool per request. */
  withServices?: <T>(run: (services: Services) => Promise<T>) => Promise<T>
  /** Environment. Defaults to `readEnv`, evaluated per request. */
  env?: ApiEnv
  /** Delay before a wrong passphrase answers. Default 400. */
  failDelayMs?: number
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

// Body envelopes, composed from the shared schemas.
const SessionBody = z.object({ passphrase: z.string() })
const PantryAddBody = PantryItemInput.omit({ trackingMode: true }).extend({
  id: z.string().default(''),
  archivedAt: z.string().nullable().default(null),
  trackingMode: TrackingMode.optional(),
  clientId: z.string().min(1),
})
const PantryPatchBody = PantryItemPatch.extend({ clientId: z.string().min(1) })
const ShoppingAddBody = z.object({ lines: z.array(ShoppingLineInput) })
const BoughtBody = z
  .object({ restock: z.boolean().optional(), clientId: z.string().min(1).optional() })
  .refine((b) => !b.restock || b.clientId, { message: 'clientId is required when restock is true', path: ['clientId'] })
const ClearBody = z.object({ ids: z.array(z.string()).optional() })
const RecipePutBody = RecipeInput.extend({ id: z.string().optional() })
const DinnerPutBody = z.object({
  recipeId: z.string().nullable().optional(),
  servings: z.number().int().positive().nullable().optional(),
  note: z.string().nullable().optional(),
})

function query<S extends z.ZodType>(url: URL, name: string, schema: S): z.output<S> | undefined {
  const v = url.searchParams.get(name)
  if (v === null || v === '') return undefined
  const res = schema.safeParse(v)
  if (!res.success) throw new HttpError(400, `Invalid ${name}`)
  return res.data
}
const posInt = z.coerce.number().int().positive()
const flag = z.enum(['true', 'false', '1', '0']).transform((v) => v === 'true' || v === '1')

function routePath(pathname: string): string[] {
  const p = pathname
    .replace(/^\/\.netlify\/functions\/api(?=\/|$)/, '')
    .replace(/^\/api(?=\/|$)/, '')
  return p.split('/').filter(Boolean).map(decodeURIComponent)
}

async function route(
  req: Request,
  url: URL,
  seg: string[],
  s: Services,
): Promise<Response> {
  const m = req.method
  const [a, b, c] = seg
  const n = seg.length

  // ---- pantry
  if (a === 'pantry') {
    if (n === 1 && m === 'GET') {
      return json(
        await s.pantry.list({
          category: query(url, 'category', PantryCategory),
          lowOnly: query(url, 'lowOnly', flag),
          query: query(url, 'query', z.string()),
          includeArchived: query(url, 'includeArchived', flag),
        }),
      )
    }
    if (n === 1 && m === 'POST') {
      const body = await parseJson(req, PantryAddBody)
      return json(await s.pantry.add({ ...body, source: 'ui' }), 201)
    }
    if (n === 2 && m === 'GET') {
      const item = await s.pantry.get(b!)
      return item ? json(item) : error(404, `Pantry item not found: ${b}`)
    }
    if (n === 2 && m === 'PATCH') {
      const { clientId, ...patch } = await parseJson(req, PantryPatchBody)
      return json(await s.pantry.update(b!, patch, { clientId, source: 'ui' }))
    }
    if (n === 3 && b && c === 'archive' && m === 'POST') return json(await s.pantry.archive(b))
    if (n === 3 && b && c === 'restore' && m === 'POST') return json(await s.pantry.restore(b))
    if (n === 3 && b && c === 'unit' && m === 'POST') {
      const body = await parseJson(req, PantryUnitChange)
      return json(await s.pantry.changeUnit(b, { ...body, source: 'ui' }))
    }
    if (n === 3 && b && c === 'history' && m === 'GET') {
      return json(await s.pantry.history(b, query(url, 'limit', posInt)))
    }
    if (n === 3 && b && c === 'adjust' && m === 'POST') {
      const input = await parseJson(req, AdjustInput, { pantryItemId: b, source: 'ui' })
      return json(await s.pantry.adjust(input))
    }
  }

  // ---- recipes
  if (a === 'recipes') {
    if (n === 1 && m === 'GET') {
      return json(
        await s.recipes.list({
          category: query(url, 'category', RecipeCategory),
          query: query(url, 'query', z.string()),
          readiness: url.searchParams.get('readiness') === '1',
          cuisine: query(url, 'cuisine', z.string()),
          using: query(url, 'using', z.string()),
          includeCandidates: url.searchParams.get('includeCandidates') === '1',
        }),
      )
    }
    if (n === 2 && m === 'GET') {
      const r = await s.recipes.get(b!)
      return r ? json(r) : error(404, `Recipe not found: ${b}`)
    }
    if (n === 2 && m === 'PUT') {
      const body = await parseJson(req, RecipePutBody)
      if (body.id && body.id !== b) throw new HttpError(400, 'Recipe id does not match the path')
      return json(await s.recipes.save({ ...body, id: b! }))
    }
    if (n === 2 && m === 'DELETE') {
      return (await s.recipes.delete(b!)) ? json({ ok: true }) : error(404, `Recipe not found: ${b}`)
    }
    if (n === 3 && b && c === 'keep' && m === 'POST') {
      const r = await s.recipes.keep(b)
      return r ? json(r) : error(404, `Recipe not found: ${b}`)
    }
    if (n === 3 && b && c === 'gaps' && m === 'GET') {
      return json(await s.recipes.gaps(b, query(url, 'servings', posInt)))
    }
    if (n === 3 && b && c === 'markdown' && m === 'GET') {
      const md = await s.recipes.markdown(b)
      return md === null ? error(404, `Recipe not found: ${b}`) : text(md, 'text/markdown; charset=utf-8')
    }
    if (n === 3 && b && c === 'plan' && m === 'GET') {
      return json(await s.recipes.plan(b, query(url, 'servings', posInt)))
    }
  }

  // ---- cooks
  if (a === 'cooks') {
    if (n === 2 && b === 'finish' && m === 'POST') {
      // The service validates the body with its own Zod schema; a ZodError becomes a 400.
      const body = (await parseJson(req, z.looseObject({}))) as Parameters<Services['cooks']['finish']>[0]
      return json(await s.cooks.finish(body), 201)
    }
    if (n === 1 && m === 'GET') {
      return json(await s.cooks.list({ since: query(url, 'since', z.string()), limit: query(url, 'limit', posInt) }))
    }
  }

  // ---- shopping
  if (a === 'shopping') {
    if (n === 1 && m === 'GET') {
      return json(await s.shopping.get({ includeBought: query(url, 'includeBought', flag) }))
    }
    if (n === 1 && m === 'POST') {
      const { lines } = await parseJson(req, ShoppingAddBody)
      return json(await s.shopping.add(lines, { source: 'ui' }), 201)
    }
    if (n === 2 && b === 'clear' && m === 'POST') {
      const { ids } = await parseJson(req, ClearBody)
      return json({ removed: await s.shopping.clear(ids) })
    }
    if (n === 2 && b === 'mark' && m === 'POST') {
      const { ids, status, url: link } = await parseJson(req, ShoppingMarkBody)
      return json(await s.shopping.mark(ids, status, { url: link, source: 'ui' }))
    }
    if (n === 2 && b === 'put-away' && m === 'GET') return json(await s.shopping.putAwayPlan())
    if (n === 2 && b === 'put-away' && m === 'POST') {
      const body = await parseJson(req, PutAwayBody)
      return json(await s.shopping.putAway({ ...body, source: 'ui' }))
    }
    if (n === 3 && b && c === 'bought' && m === 'POST') {
      return json(await s.shopping.markBought(b, await parseJson(req, BoughtBody)))
    }
  }

  // ---- dinners
  if (a === 'dinners') {
    if (n === 1 && m === 'GET') {
      const from = query(url, 'from', CalendarDate)
      const to = query(url, 'to', CalendarDate)
      if (!from || !to) throw new HttpError(400, 'from and to are required, as YYYY-MM-DD')
      return json(await s.dinners.list({ from, to }))
    }
    if (n === 2 && b && m === 'GET') {
      const d = await s.dinners.get(b)
      return d ? json(d) : error(404, `No dinner on ${b}`)
    }
    if (n === 2 && b && m === 'PUT') {
      const body = await parseJson(req, DinnerPutBody)
      return json(await s.dinners.set(DinnerInput.parse({ ...body, date: b }), { source: 'ui' }))
    }
    if (n === 2 && b && m === 'DELETE') {
      return json({ ok: true, cleared: await s.dinners.clear(b) })
    }
  }

  return error(404, 'Not found')
}

function failure(e: unknown): Response {
  if (e instanceof HttpError) {
    return json(e.details ? { error: e.message, issues: e.details } : { error: e.message }, e.status)
  }
  if (e instanceof z.ZodError) return json({ error: 'Invalid request', issues: e.issues }, 400)
  if (e instanceof NotFound) return error(404, e.message)
  if (e instanceof Conflict) return error(409, e.message)
  if (e instanceof BadRequest) return error(400, e.message)
  // Regex fallback for untyped errors, kept for one release. Prefer the typed classes.
  const msg = e instanceof Error ? e.message : ''
  if (/not found/i.test(msg)) return error(404, msg)
  if (/already exists/i.test(msg)) return error(409, msg)
  if (/tracked by (quantity|level)|needs a package size/i.test(msg)) return error(400, msg)
  console.error('api error', e)
  return error(500, 'Something went wrong')
}

export function createHandler(opts: HandlerOptions = {}) {
  return async (req: Request, _context?: Context): Promise<Response> => {
    try {
      const url = new URL(req.url)
      const seg = routePath(url.pathname)
      const env: ApiEnv = opts.env ?? readEnv(['APP_PASSPHRASE', 'SESSION_SECRET', 'DATABASE_URL'])

      if (seg[0] === 'session' && seg.length === 1) {
        if (req.method === 'POST') {
          const { passphrase } = await parseJson(req, SessionBody)
          if (!checkPassphrase(passphrase, env.APP_PASSPHRASE)) {
            await wait(opts.failDelayMs ?? 400)
            return error(401, 'Wrong passphrase')
          }
          return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(signSession(env.SESSION_SECRET, Date.now())) })
        }
        if (req.method === 'DELETE') return json({ ok: true }, 200, { 'Set-Cookie': clearSessionCookie() })
        if (req.method === 'GET') return hasSession(req, env) ? json({ ok: true }) : error(401, 'Sign in')
        return error(405, 'Method not allowed')
      }

      if (!hasSession(req, env)) return error(401, 'Sign in')

      const run = (s: Services) => route(req, url, seg, s)
      if (opts.services) return await run(opts.services)
      if (opts.withServices) return await opts.withServices(run)
      const dbUrl = env.DATABASE_URL ?? readEnv(['DATABASE_URL']).DATABASE_URL
      return await withDb(dbUrl, (db: Db) => run(createServices(db)))
    } catch (e) {
      return failure(e)
    }
  }
}

const handler = createHandler()
export default async (req: Request, context: Context): Promise<Response> => handler(req, context)
