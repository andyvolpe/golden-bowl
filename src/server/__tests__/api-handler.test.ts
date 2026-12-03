import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createHandler } from '../../../netlify/functions/api'
import { cid, flour, makeTestServices } from './helpers'

const env = { APP_PASSPHRASE: 'open sesame', SESSION_SECRET: 'test-secret' }
let ctx: Awaited<ReturnType<typeof makeTestServices>>
let handle: ReturnType<typeof createHandler>
let cookie = ''

const call = (method: string, path: string, body?: unknown, signedIn = true) =>
  handle(
    new Request(`https://example.test/api/${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(signedIn && cookie ? { cookie } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  )

beforeAll(async () => {
  ctx = await makeTestServices()
  handle = createHandler({ services: ctx.services, env, failDelayMs: 0 })
})
afterAll(() => ctx.close())

describe('rest api', () => {
  it('rejects a wrong passphrase and requires the cookie', async () => {
    const bad = await call('POST', 'session', { passphrase: 'nope' }, false)
    expect(bad.status).toBe(401)
    expect((await call('GET', 'pantry', undefined, false)).status).toBe(401)
    expect((await call('GET', 'session', undefined, false)).status).toBe(401)
  })

  it('signs in and sets the cookie', async () => {
    const res = await call('POST', 'session', { passphrase: env.APP_PASSPHRASE }, false)
    expect(res.status).toBe(200)
    const set = res.headers.get('set-cookie')!
    expect(set).toContain('gb_session=')
    expect(res.headers.get('cache-control')).toBe('no-store')
    cookie = set.split(';')[0]!
    expect((await call('GET', 'session')).status).toBe(200)
  })

  it('adds, adjusts, and shows two ledger rows; repeated client id is a duplicate', async () => {
    const add = await call('POST', 'pantry', { ...flour, clientId: cid() })
    expect(add.status).toBe(201)
    const clientId = cid()
    const body = { clientId, reason: 'used', delta: -100 }
    const first = await (await call('POST', 'pantry/flour/adjust', { ...body, source: 'mcp' })).json()
    expect(first.duplicate).toBe(false)
    expect(first.adjustment.source).toBe('ui')
    const again = await (await call('POST', 'pantry/flour/adjust', body)).json()
    expect(again.duplicate).toBe(true)
    const history = await (await call('GET', 'pantry/flour/history')).json()
    expect(history).toHaveLength(2)
    expect((await call('PATCH', 'pantry/flour', { par: 5, clientId: cid() })).status).toBe(200)
    expect((await call('PATCH', 'pantry/flour', { par: 6 })).status).toBe(400)
    expect((await call('GET', 'nothing/here')).status).toBe(404)
  })

  it('warns when a baking recipe uses cups', async () => {
    const recipe = {
      id: 'cake',
      title: 'Cake',
      subtitle: null,
      category: 'baking',
      servings: 8,
      timeActive: null,
      timeTotal: null,
      timeLabel: null,
      provenance: null,
      source: null,
      notes: null,
      ingredients: [
        { position: 0, name: 'Flour', amount: 2, unit: 'cup', pantryItemId: 'flour' },
      ],
      steps: [{ position: 0, title: 'Mix', body: 'Mix it.', timerSeconds: null }],
    }
    const res = await call('PUT', 'recipes/cake', recipe)
    expect(res.status).toBe(200)
    const out = await res.json()
    expect(out.warnings.length).toBeGreaterThan(0)
    expect((await call('GET', 'recipes/cake/plan?servings=8')).status).toBe(200)
    expect((await call('GET', 'recipes/cake/plan')).status).toBe(200)
    expect((await call('GET', 'recipes/cake/gaps')).status).toBe(200)
    expect((await call('GET', 'recipes/nope/gaps')).status).toBe(404)
    expect((await call('GET', 'recipes/cake/gaps?servings=0')).status).toBe(400)
    expect((await call('GET', 'cooks?since=garbage')).status).toBe(400)
    expect((await call('PUT', 'recipes/other', recipe)).status).toBe(400)
  })

  it('requires a client id for restock and maps typed errors', async () => {
    await call('POST', 'shopping', { lines: [{ name: 'Flour', pantryItemId: 'flour' }] })
    expect((await call('POST', 'shopping/flour/bought', { restock: true })).status).toBe(400)
    const ok = await call('POST', 'shopping/flour/bought', { restock: true, clientId: cid() })
    expect(ok.status).toBe(200)
    expect((await call('POST', 'pantry', { ...flour, clientId: cid() })).status).toBe(409)
    expect((await call('POST', 'pantry/nope/adjust', { clientId: cid(), reason: 'used', delta: 1 })).status).toBe(404)
    expect((await call('POST', 'pantry/flour/adjust', { clientId: cid(), reason: 'used', delta: 0.5 })).status).toBe(200)
  })

  it('sets, reads, lists and clears dinners by date', async () => {
    expect((await call('PUT', 'dinners/2026-12-05', { note: 'out' })).status).toBe(200)
    expect((await call('PUT', 'dinners/2026-12-06', { recipeId: 'nope' })).status).toBe(404)
    expect((await call('PUT', 'dinners/2026-12-06', {})).status).toBe(400)
    expect((await call('GET', 'dinners?from=2026-12-01')).status).toBe(400)
    const week = await (await call('GET', 'dinners?from=2026-12-01&to=2026-12-07')).json()
    expect(week).toHaveLength(1)
    expect(week[0]).toMatchObject({ date: '2026-12-05', note: 'out', recipeId: null })
    expect((await call('GET', 'dinners/2026-12-05')).status).toBe(200)
    expect(await (await call('DELETE', 'dinners/2026-12-05')).json()).toEqual({ ok: true, cleared: true })
    expect((await call('GET', 'dinners/2026-12-05')).status).toBe(404)
  })
})
