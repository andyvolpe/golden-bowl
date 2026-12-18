import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { createMcpServer } from '../../../netlify/functions/mcp-server'
import { createHandler } from '../../../netlify/functions/mcp'
import { makeTestServices } from './helpers'

type Ctx = Awaited<ReturnType<typeof makeTestServices>>
let ctx: Ctx
let client: Client

beforeEach(async () => {
  ctx = await makeTestServices()
  const server = createMcpServer(ctx.services)
  const [a, b] = InMemoryTransport.createLinkedPair()
  client = new Client({ name: 'test', version: '1.0.0' })
  await Promise.all([server.connect(a), client.connect(b)])
})
afterEach(async () => {
  await client.close()
  await ctx.close()
})

const call = async (name: string, args: Record<string, unknown> = {}) => {
  const res = await client.callTool({ name, arguments: args })
  const text = (res.content as { text: string }[])[0]!.text
  return { isError: res.isError, text, json: res.isError ? null : JSON.parse(text) }
}

const bakingRecipe = {
  id: 'cookies',
  title: 'Cookies',
  subtitle: null,
  category: 'baking',
  servings: 12,
  timeActive: null,
  timeTotal: null,
  timeLabel: null,
  provenance: null,
  source: null,
  tags: [],
  notes: null,
  origin: 'claude',
  ingredients: [
    { position: 0, name: 'Flour', amount: 2, unit: 'cup', note: '', optional: false, group: '', pantryItemId: 'flour' },
  ],
  steps: [{ position: 0, title: 'Mix', body: 'Mix it.', timerSeconds: null, ingredientPositions: [0] }],
}

describe('mcp server', () => {
  it('lists all 19 tools', async () => {
    const { tools } = await client.listTools()
    expect(tools.map((t) => t.name).sort()).toEqual(
      [
        'pantry_list', 'pantry_history', 'recipe_list', 'recipe_get', 'recipe_gaps',
        'shopping_list_get', 'cook_log_list', 'pantry_add', 'pantry_adjust', 'pantry_archive', 'pantry_restore', 'pantry_change_unit', 'pantry_update',
        'recipe_save', 'shopping_list_add', 'shopping_list_clear', 'shopping_list_mark',
        'dinner_list', 'dinner_set', 'dinner_clear',
      ].sort(),
    )
  })

  it('recipe_list leaves candidates out unless asked, and recipe_save keeps a cuisine', async () => {
    const base = {
      id: 'larb', title: 'Larb', subtitle: null, category: 'dinner', cuisine: 'Thai', servings: 4,
      timeActive: null, timeTotal: null, timeLabel: null, provenance: null, source: null, tags: [], notes: null,
      ingredients: [{ position: 0, name: 'Pork', amount: 500, unit: 'g', note: '', optional: false, group: '', pantryItemId: null }],
      steps: [{ position: 0, title: 'Cook', body: 'Cook it.', timerSeconds: null, ingredientPositions: [0] }],
    }
    expect((await call('recipe_save', { recipe: { ...base, origin: 'candidate' } })).isError).toBeFalsy()
    expect((await call('recipe_save', { recipe: { ...base, id: 'ragu', title: 'Ragu', cuisine: 'Italian' } })).isError).toBeFalsy()
    expect((await call('recipe_list')).json.map((r: { id: string }) => r.id)).toEqual(['ragu'])
    expect((await call('recipe_list', { includeCandidates: true })).json.map((r: { id: string }) => r.id)).toEqual(['larb', 'ragu'])
    expect((await call('recipe_list', { cuisine: 'thai', includeCandidates: true })).json).toHaveLength(1)
    expect((await call('recipe_get', { id: 'larb' })).json).toMatchObject({ origin: 'candidate', cuisine: 'Thai' })
  })

  it('adds a level item and lists its level', async () => {
    const add = await call('pantry_add', { name: 'Paprika', category: 'spice', level: 'half' })
    expect(add.isError).toBeFalsy()
    const list = await call('pantry_list', { query: 'paprika' })
    expect(list.json[0]).toMatchObject({ trackingMode: 'level', level: 'half' })
  })

  it('changes the unit, clears par, and refuses a fractional count', async () => {
    await call('pantry_add', { name: 'Onions', category: 'produce', unit: 'g', qty: 900, par: 300 })
    const changed = await call('pantry_change_unit', { item: 'onions', unit: '', qty: 5 })
    expect(changed.isError).toBeFalsy()
    expect(changed.json).toMatchObject({ unit: '', qty: 5, par: 0 })
    const hist = await call('pantry_history', { item: 'onions' })
    expect(hist.json[0]).toMatchObject({ reason: 'correction', source: 'mcp', unit: '', delta: -895 })
    const bad = await call('pantry_change_unit', { item: 'onions', unit: 'head', qty: 1.5 })
    expect(bad.isError).toBe(true)
  })

  it('updates the low mark and location without a ledger row', async () => {
    await call('pantry_add', { name: 'Carrot', category: 'produce', unit: '', qty: 6 })
    const up = await call('pantry_update', { item: 'carrot', par: 2, location: 'fridge' })
    expect(up.isError).toBeFalsy()
    expect(up.json).toMatchObject({ id: 'carrot', par: 2, location: 'fridge', qty: 6 })
    const hist = await call('pantry_history', { item: 'carrot' })
    expect(hist.json).toHaveLength(1)
    const gone = await call('pantry_archive', { item: 'carrot' })
    expect(gone.isError).toBeFalsy()
    const refused = await call('pantry_update', { item: 'carrot', par: 3 })
    expect(refused.isError).toBe(true)
  })

  it('brings a removed item back under its own id when the name comes back plural', async () => {
    await call('pantry_add', { name: 'Carrot', category: 'produce', unit: '', qty: 6 })
    await call('pantry_archive', { item: 'carrot' })
    const again = await call('pantry_add', { name: 'Carrots', category: 'produce', unit: '', qty: 6, par: 2 })
    expect(again.isError).toBeFalsy()
    expect(again.json.item).toMatchObject({ id: 'carrot', par: 2, qty: 6, archivedAt: null })
    const list = await call('pantry_list', { query: 'carrot', includeArchived: true })
    expect(list.json.map((i: { id: string }) => i.id)).toEqual(['carrot'])
  })

  it('adjusts by delta and records source mcp', async () => {
    await call('pantry_add', { name: 'Rice', category: 'pantry', unit: 'g', qty: 1000, par: 200 })
    const adj = await call('pantry_adjust', { item: 'rice', delta: -250, reason: 'used' })
    expect(adj.json.item.qty).toBe(750)
    const hist = await call('pantry_history', { item: 'rice' })
    expect(hist.json[0]).toMatchObject({ delta: -250, source: 'mcp', reason: 'used' })
  })

  it('infers level mode from a level, with a default jar and no contents', async () => {
    const add = await call('pantry_add', { name: 'Sumac', category: 'spice', level: 'full' })
    expect(add.json.item).toMatchObject({ trackingMode: 'level', package: { unit: 'jar', contains: null } })
    const other = await call('pantry_add', { name: 'Gizmo', category: 'other', level: 'half' })
    expect(other.json.item).toMatchObject({ trackingMode: 'level', level: 'half', package: { unit: 'package' } })
  })

  it('adds a shopping line when a cooked adjustment reaches par', async () => {
    await call('pantry_add', { name: 'Rice', category: 'pantry', unit: 'g', qty: 1000, par: 200 })
    await call('pantry_adjust', { item: 'rice', delta: -850, reason: 'cooked' })
    const list = await call('shopping_list_get')
    expect(list.json.map((l: { id: string }) => l.id)).toEqual(['rice'])
  })

  it('surfaces typed service errors as isError messages', async () => {
    const r = await call('recipe_get', { id: 'nope' })
    expect(r).toMatchObject({ isError: true, text: 'Recipe not found: nope' })
    const c = await call('cook_log_list', { since: 'garbage' })
    expect(c).toMatchObject({ isError: true })
    expect(c.text).toContain('Invalid since date')
  })

  it('defaults recipe origin to claude when omitted, and keeps an explicit one', async () => {
    await call('pantry_add', { name: 'Flour', category: 'baking', unit: 'g', qty: 100, par: 50 })
    const { origin: _omit, ...noOrigin } = bakingRecipe
    const saved = await call('recipe_save', { recipe: noOrigin })
    expect(saved.isError).toBeFalsy()
    expect(((await ctx.services.recipes.get('cookies'))!).origin).toBe('claude')
    await call('recipe_save', { recipe: { ...bakingRecipe, id: 'mine', origin: 'manual' } })
    expect(((await ctx.services.recipes.get('mine'))!).origin).toBe('manual')
  })

  it('returns errors as isError results', async () => {
    const r = await call('pantry_adjust', { item: 'nope', delta: 1, reason: 'used' })
    expect(r.isError).toBe(true)
  })

  it('removes an item, refuses an adjustment naming pantry_restore, lists it on request and restores it', async () => {
    await call('pantry_add', { name: 'Rice', category: 'pantry', unit: 'g', qty: 1000, par: 200 })
    const gone = await call('pantry_archive', { item: 'rice' })
    expect(gone.json.archivedAt).not.toBeNull()
    const refused = await call('pantry_adjust', { item: 'rice', delta: -100, reason: 'used' })
    expect(refused).toMatchObject({ isError: true, text: 'Pantry item is removed: Rice. Restore it first (pantry_restore).' })
    expect((await call('pantry_list')).json).toHaveLength(0)
    const shown = await call('pantry_list', { includeArchived: true })
    expect(shown.json.map((i: { id: string }) => i.id)).toEqual(['rice'])
    const back = await call('pantry_restore', { item: 'rice' })
    expect(back.isError).toBeFalsy()
    expect(back.json).toMatchObject({ id: 'rice', archivedAt: null })
    expect((await call('pantry_list')).json).toHaveLength(1)
    expect((await call('pantry_adjust', { item: 'rice', delta: -100, reason: 'used' })).json.item.qty).toBe(900)
    expect((await call('pantry_restore', { item: 'nope' })).isError).toBe(true)
  })

  it('shopping_list_add merges by pantry item and replace takes the larger', async () => {
    await call('pantry_add', { name: 'Rice', category: 'pantry', unit: 'g', qty: 1000, par: 200 })
    await call('shopping_list_add', { items: [{ name: 'rice, rinsed', qty: 300, unit: 'g', pantryItemId: 'rice', note: 'Pilaf', replace: true }] })
    const again = await call('shopping_list_add', { items: [{ name: 'rice', qty: 200, unit: 'g', pantryItemId: 'rice', note: 'Pilaf', replace: true }] })
    expect(again.json[0]).toMatchObject({ id: 'rice', name: 'Rice', qty: 300, note: 'Pilaf' })
    const summed = await call('shopping_list_add', { items: [{ name: 'Rice', qty: 200, unit: 'g' }] })
    expect(summed.json[0]).toMatchObject({ qty: 500 })
    expect((await call('shopping_list_get')).json).toHaveLength(1)
  })

  it('saves a baking recipe with a warning and url, then reports gaps', async () => {
    await call('pantry_add', { name: 'Flour', category: 'baking', unit: 'g', qty: 100, par: 50 })
    const saved = await call('recipe_save', { recipe: bakingRecipe })
    expect(saved.isError).toBeFalsy()
    expect(saved.json.url).toMatch(/\/recipes\/cookies$/)
    expect(saved.json.warnings.length).toBeGreaterThan(0)
    const gaps = await call('recipe_gaps', { id: 'cookies' })
    expect(gaps.json.servings).toBe(12)
    expect(Array.isArray(gaps.json.gaps)).toBe(true)
    expect(gaps.json.gaps.length).toBeGreaterThan(0)
  })

  it('reads the pantry snapshot and recipe resource', async () => {
    await call('pantry_add', { name: 'Rice', category: 'pantry', unit: 'g', qty: 1000, par: 200 })
    const res = await client.readResource({ uri: 'pantry://current' })
    expect((res.contents[0] as { text: string }).text).toContain('Rice')
    await call('pantry_add', { name: 'Flour', category: 'baking', unit: 'g', qty: 100, par: 50 })
    const saved = await call('recipe_save', { recipe: bakingRecipe })
    expect(saved.isError).toBeFalsy()
    const md = await client.readResource({ uri: 'recipe://cookies' })
    expect(md.contents[0]!.mimeType).toBe('text/markdown')
  })

  it('serves the cook_tonight prompt', async () => {
    const p = await client.getPrompt({ name: 'cook_tonight' })
    expect(p.messages.length).toBe(1)
    expect((p.messages[0]!.content as { text: string }).text).toContain('recipe_gaps')
  })
})

describe('mcp shopping loop', () => {
  it('lists five prompts and serves order_list that never checks out', async () => {
    const { prompts } = await client.listPrompts()
    expect(prompts.map((p) => p.name).sort()).toEqual(['cook_tonight', 'order_list', 'pick_more', 'plan_and_shop_week', 'plan_week'])
    const pick = await client.getPrompt({ name: 'pick_more', arguments: { category: 'dinner', cuisine: 'Thai', count: '5' } })
    const pickText = (pick.messages[0]!.content as { text: string }).text
    expect(pickText).toContain('5 dinner recipes from Thai cooking')
    expect(pickText).toContain('origin "candidate" and cuisine "Thai"')
    expect(pickText).toContain('Set no dinner')
    const p = await client.getPrompt({ name: 'order_list', arguments: { retailer: 'Costco' } })
    const text = (p.messages[0]!.content as { text: string }).text
    expect(text).toContain('shopping_list_mark')
    expect(text).toContain('Costco')
  })

  it('marks lines ordered with the link, records source mcp, and refuses an add to an ordered line', async () => {
    await call('shopping_list_add', { items: [{ name: 'Celery', qty: 2 }] })
    const marked = await call('shopping_list_mark', { ids: ['celery'], status: 'ordered', url: 'https://cart.test/1' })
    expect(marked.json[0]).toMatchObject({ status: 'ordered', orderUrl: 'https://cart.test/1', source: 'mcp' })
    expect(marked.json[0].orderedAt).toBeTruthy()
    const again = await call('shopping_list_add', { items: [{ name: 'Celery', qty: 1 }] })
    expect(again.isError).toBe(true)
    expect(again.text).toContain('Line is ordered: Celery')
    expect((await call('shopping_list_get')).json).toHaveLength(1)
    await call('shopping_list_mark', { ids: ['celery'], status: 'delivered' })
    expect((await call('shopping_list_get')).json[0].status).toBe('delivered')
  })

  it('sets dinners with source mcp', async () => {
    const d = await call('dinner_set', { date: '2026-12-05', note: 'out' })
    expect(d.json.source).toBe('mcp')
  })
})

describe('mcp handler auth', () => {
  it('answers GET and DELETE with 405 before the bearer check', async () => {
    const handler = createHandler({ services: ctx.services, token: 'secret' })
    for (const method of ['GET', 'DELETE']) {
      const bare = await handler(new Request('http://x/mcp', { method }))
      expect(bare.status).toBe(405)
      expect(bare.headers.get('allow')).toBe('POST')
      const authed = await handler(new Request('http://x/mcp', { method, headers: { authorization: 'Bearer secret' } }))
      expect(authed.status).toBe(405)
    }
  })

  it('rejects a missing or wrong bearer and a GET', async () => {
    const handler = createHandler({ services: ctx.services, token: 'secret' })
    const none = await handler(new Request('http://x/mcp', { method: 'POST', body: '{}' }))
    expect(none.status).toBe(401)
    expect(none.headers.get('www-authenticate')).toBe('Bearer')
    const bad = await handler(new Request('http://x/mcp', { method: 'POST', headers: { authorization: 'Bearer nope' }, body: '{}' }))
    expect(bad.status).toBe(401)
    const get = await handler(new Request('http://x/mcp', { headers: { authorization: 'Bearer secret' } }))
    expect(get.status).toBe(405)
  })

  it('accepts the token as x-api-key, the bare value, and rejects a wrong one', async () => {
    const handler = createHandler({ services: ctx.services, token: 'secret' })
    const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' })
    const ok = await handler(
      new Request('http://x/mcp', {
        method: 'POST',
        headers: { 'x-api-key': 'secret', 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
        body,
      }),
    )
    expect(ok.status).toBe(200)
    expect((await ok.json()).result.tools).toHaveLength(20)
    const bad = await handler(new Request('http://x/mcp', { method: 'POST', headers: { 'x-api-key': 'Bearer secret' }, body }))
    expect(bad.status).toBe(401)
  })

  it('answers a JSON tools/list over HTTP', async () => {
    const handler = createHandler({ services: ctx.services, token: 'secret' })
    const res = await handler(
      new Request('http://x/mcp', {
        method: 'POST',
        headers: { authorization: 'Bearer secret', 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
      }),
    )
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toContain('application/json')
    expect((await res.json()).result.tools).toHaveLength(20)
  })

  it('sets, lists and clears a dinner, refusing an unknown recipe', async () => {
    await call('pantry_add', { name: 'Flour', category: 'baking', unit: 'g', qty: 1000 })
    await call('recipe_save', { recipe: bakingRecipe })
    const set = await call('dinner_set', { date: '2026-12-05', recipeId: 'cookies', servings: 24 })
    expect(set.json).toMatchObject({ date: '2026-12-05', recipeId: 'cookies', title: 'Cookies', servings: 24 })
    const bad = await call('dinner_set', { date: '2026-12-06', recipeId: 'nope' })
    expect(bad.isError).toBe(true)
    expect(bad.text).toContain('Recipe not found')
    const week = await call('dinner_list', { from: '2026-12-01', to: '2026-12-07' })
    expect(week.json.map((d: { date: string }) => d.date)).toEqual(['2026-12-05'])
    expect((await call('dinner_clear', { date: '2026-12-05' })).json).toEqual({ cleared: true })
  })
})
