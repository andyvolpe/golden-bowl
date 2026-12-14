import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { pantryAdjustments, shoppingList } from '../db/schema'
import { BadRequest, Conflict, NotFound } from '../services/errors'
import { applyAdjustment } from '../services/pantry'
import { cid, flour, makeTestServices } from './helpers'

type Ctx = Awaited<ReturnType<typeof makeTestServices>>
let ctx: Ctx
beforeEach(async () => {
  ctx = await makeTestServices()
  await ctx.services.pantry.add({ ...flour, clientId: cid(), source: 'seed' })
})
afterEach(() => ctx.close())

describe('pantry.add', () => {
  it('writes the item and an initial adjustment', async () => {
    const hist = await ctx.services.pantry.history('flour')
    expect(hist).toHaveLength(1)
    expect(hist[0]).toMatchObject({ reason: 'initial', delta: 1000, source: 'seed', unit: 'g' })
    expect((await ctx.services.pantry.get('flour'))?.qty).toBe(1000)
  })

  it('multiplies packagesOnHand by the package size', async () => {
    const { item } = await ctx.services.pantry.add({
      ...flour,
      id: 'sugar',
      name: 'Sugar',
      packageContains: 1800,
      qty: 0,
      packagesOnHand: 0.5,
      clientId: cid(),
      source: 'ui',
    })
    expect(item.qty).toBe(900)
  })

  it('resolves tracking mode and a typical package, noting the assumption', async () => {
    const { item, adjustment } = await ctx.services.pantry.add({
      id: 'rice-vinegar', name: 'Rice vinegar', category: 'condiment', unit: 'ml',
      clientId: cid(), source: 'mcp', location: 'pantry', tags: [], packageUnit: null,
      packageContains: null, archivedAt: null,
    })
    expect(item.trackingMode).toBe('level')
    expect(item.qty).toBe(1)
    expect(item.par).toBe(0.25)
    expect(adjustment.note).toContain('assumed')
    const g = await ctx.services.pantry.add({
      id: 'yellow-onion', name: 'Yellow onion', category: 'produce', unit: '',
      qty: 3, clientId: cid(), source: 'ui', location: 'fridge', tags: [], packageUnit: null,
      packageContains: null, archivedAt: null,
    })
    expect(g.item.trackingMode).toBe('quantity')
    expect(g.item.qty).toBe(3)
  })
})

describe('pantry.add level items', () => {
  it('keeps a provided packageContains and stays in packages', async () => {
    const { item } = await ctx.services.pantry.add({
      id: 'paprika', name: 'Paprika', category: 'spice', unit: 'jar', trackingMode: 'level',
      packageUnit: 'jar', packageContains: 50, level: 'full', clientId: cid(), source: 'ui',
      qty: 0, par: 0, location: 'pantry', tags: [], archivedAt: null,
    })
    expect(item).toMatchObject({ qty: 1, par: 0.25, packageUnit: 'jar', packageContains: 50 })
  })

  it('leaves packageContains null when none is known', async () => {
    const { item } = await ctx.services.pantry.add({
      id: 'odd', name: 'Odd thing', category: 'other', unit: 'jar', trackingMode: 'level',
      level: 'half', clientId: cid(), source: 'ui',
      qty: 0, par: 0, location: 'pantry', tags: [], packageUnit: null, packageContains: null, archivedAt: null,
    })
    expect(item).toMatchObject({ qty: 0.5, packageUnit: 'jar', packageContains: null })
  })
})

describe('pantry.adjust', () => {
  it('writes the item and the ledger row together', async () => {
    const r = await ctx.services.pantry.adjust({
      pantryItemId: 'flour', clientId: cid(), reason: 'used', source: 'ui', delta: -250,
    })
    expect(r.item.qty).toBe(750)
    expect(r.adjustment.delta).toBe(-250)
    expect(await ctx.services.pantry.history('flour')).toHaveLength(2)
  })

  it('writes neither when the transaction fails', async () => {
    await expect(
      ctx.db.transaction(async (tx) => {
        await applyAdjustment(tx as never, {
          pantryItemId: 'flour', clientId: 'will-roll-back', reason: 'used', source: 'ui', delta: -100,
        })
        throw new Error('boom')
      }),
    ).rejects.toThrow('boom')
    expect((await ctx.services.pantry.get('flour'))?.qty).toBe(1000)
    const rows = await ctx.db.select().from(pantryAdjustments).where(eq(pantryAdjustments.clientId, 'will-roll-back'))
    expect(rows).toHaveLength(0)
  })

  it('is idempotent on client id', async () => {
    const input = { pantryItemId: 'flour', clientId: 'dup-1', reason: 'used' as const, source: 'ui' as const, delta: -100 }
    const first = await ctx.services.pantry.adjust(input)
    const second = await ctx.services.pantry.adjust(input)
    expect(first.duplicate).toBe(false)
    expect(second.duplicate).toBe(true)
    expect((await ctx.services.pantry.get('flour'))?.qty).toBe(900)
    expect(await ctx.services.pantry.history('flour')).toHaveLength(2)
  })

  it('converts an absolute qty to a delta and keeps the reason', async () => {
    const r = await ctx.services.pantry.adjust({
      pantryItemId: 'flour', clientId: cid(), reason: 'correction', source: 'mcp', qty: 640,
    })
    expect(r.adjustment).toMatchObject({ delta: -360, reason: 'correction', source: 'mcp' })
  })

  it('cannot take qty below zero', async () => {
    const r = await ctx.services.pantry.adjust({
      pantryItemId: 'flour', clientId: cid(), reason: 'used', source: 'ui', delta: -5000,
    })
    expect(r.item.qty).toBe(0)
    expect(r.adjustment.delta).toBe(-1000)
    expect(r.adjustment.note).toContain('capped at stock')
  })

  it('sets a level item to the level value', async () => {
    await ctx.services.pantry.add({
      id: 'paprika', name: 'Paprika', category: 'spice', unit: 'jar', trackingMode: 'level',
      packageUnit: 'jar', packageContains: 1, level: 'full', clientId: cid(), source: 'ui',
      qty: 0, par: 0, location: 'pantry', tags: [], archivedAt: null,
    })
    const r = await ctx.services.pantry.adjust({
      pantryItemId: 'paprika', clientId: cid(), reason: 'used', source: 'ui', level: 'half',
    })
    expect(r.item.qty).toBe(0.5)
    expect(r.adjustment.delta).toBe(-0.5)
  })

  it('adds a Running low line when a manual drop reaches par, in the same transaction', async () => {
    await ctx.services.pantry.adjust({
      pantryItemId: 'flour', clientId: cid(), reason: 'correction', source: 'ui', qty: 150,
    })
    const lines = await ctx.db.select().from(shoppingList)
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatchObject({ id: 'flour', autoAdded: true, pantryItemId: 'flour', status: 'open' })
    expect(lines[0]!.note).toContain('Running low')
  })

  it('removes the Running low line once a restock lifts the item above par', async () => {
    await ctx.services.pantry.adjust({ pantryItemId: 'flour', clientId: cid(), reason: 'correction', source: 'ui', qty: 150 })
    expect(await ctx.db.select().from(shoppingList)).toHaveLength(1)
    await ctx.services.pantry.adjust({ pantryItemId: 'flour', clientId: cid(), reason: 'restocked', source: 'ui', delta: 2270 })
    expect(await ctx.db.select().from(shoppingList)).toHaveLength(0)
  })

  it('adds a level line when low and removes it when raised to half', async () => {
    await ctx.services.pantry.add({
      id: 'paprika', name: 'Paprika', category: 'spice', unit: 'jar', trackingMode: 'level',
      packageUnit: 'jar', packageContains: 1, level: 'full', clientId: cid(), source: 'ui',
      qty: 0, par: 0, location: 'pantry', tags: [], archivedAt: null,
    })
    await ctx.services.pantry.adjust({ pantryItemId: 'paprika', clientId: cid(), reason: 'used', source: 'ui', level: 'low' })
    expect(await ctx.db.select().from(shoppingList)).toHaveLength(1)
    await ctx.services.pantry.adjust({ pantryItemId: 'paprika', clientId: cid(), reason: 'restocked', source: 'ui', level: 'half' })
    expect(await ctx.db.select().from(shoppingList)).toHaveLength(0)
  })
})

describe('pantry.update', () => {
  const meta = () => ({ clientId: cid(), source: 'ui' as const })

  it('changes par without writing an adjustment', async () => {
    const item = await ctx.services.pantry.update('flour', { par: 500 }, meta())
    expect(item.par).toBe(500)
    expect(await ctx.services.pantry.history('flour')).toHaveLength(1)
  })

  it('persists a name change', async () => {
    await ctx.services.pantry.update('flour', { name: 'Bread flour' }, meta())
    expect((await ctx.services.pantry.get('flour'))?.name).toBe('Bread flour')
    expect(await ctx.services.pantry.history('flour')).toHaveLength(1)
  })

  it('carries quantity to a level with one correction and par 0.25', async () => {
    const item = await ctx.services.pantry.update('flour', { trackingMode: 'level' }, meta())
    // 1000 g of a 2270 g bag is 0.44 packages, nearest level is half.
    expect(item).toMatchObject({ trackingMode: 'level', qty: 0.5, unit: 'bag', par: 0.25 })
    const hist = await ctx.services.pantry.history('flour')
    expect(hist).toHaveLength(2)
    expect(hist[0]).toMatchObject({ reason: 'correction', delta: -999.5, unit: 'bag', source: 'ui' })
    expect(hist[0]!.note).toBe('switched to level tracking (was 1000 g, 1 bag = 2270 g)')
  })

  it('carries a level back to quantity using the package contents', async () => {
    await ctx.services.pantry.update('flour', { trackingMode: 'level' }, meta())
    const item = await ctx.services.pantry.update('flour', { trackingMode: 'quantity', unit: 'g' }, meta())
    expect(item).toMatchObject({ trackingMode: 'quantity', qty: 1135, unit: 'g', par: 0 })
    const hist = await ctx.services.pantry.history('flour')
    expect(hist[0]!.note).toBe('switched to quantity tracking (was half bag, 1 bag = 2270 g)')
  })

  it('refuses level to quantity when no base unit is known', async () => {
    await ctx.services.pantry.add({
      id: 'mystery', name: 'Mystery sauce', category: 'other', unit: 'bottle', trackingMode: 'level',
      packageUnit: 'bottle', level: 'full', clientId: cid(), source: 'ui',
      qty: 0, par: 0, location: 'pantry', tags: [], packageContains: null, archivedAt: null,
    })
    await expect(
      ctx.services.pantry.update('mystery', { trackingMode: 'quantity' }, meta()),
    ).rejects.toThrow(/unit/)
  })

  it('refuses a removed item and says how to restore it', async () => {
    await ctx.services.pantry.archive('flour')
    await expect(ctx.services.pantry.update('flour', { par: 1 }, meta())).rejects.toThrow(
      'Pantry item is removed: Flour. Restore it first (pantry_restore).',
    )
    await expect(ctx.services.pantry.update('flour', { par: 1 }, meta())).rejects.toThrow(Conflict)
  })
})

describe('pantry.changeUnit', () => {
  const celery = {
    id: 'celery', name: 'Celery', qty: 450, unit: 'g', par: 100, category: 'produce' as const,
    location: 'fridge' as const, tags: [], trackingMode: 'quantity' as const,
    packageUnit: 'bunch', packageContains: 500, archivedAt: null,
  }
  beforeEach(async () => {
    await ctx.services.pantry.add({ ...celery, clientId: cid(), source: 'seed' })
  })

  it('sets the unit and qty, clears par and package, and writes exactly one correction with the note', async () => {
    const item = await ctx.services.pantry.changeUnit('celery', { unit: 'stalk', qty: 6, clientId: cid(), source: 'ui' })
    expect(item).toMatchObject({ unit: 'stalk', qty: 6, par: 0, packageUnit: null, packageContains: null })
    const hist = await ctx.services.pantry.history('celery')
    expect(hist).toHaveLength(2)
    expect(hist[0]).toMatchObject({ reason: 'correction', delta: -444, unit: 'stalk', source: 'ui' })
    expect(hist[0]!.note).toBe('unit changed from g to stalk (was 450 g)')
  })

  it('names the bare unit count in the note and is idempotent on client id', async () => {
    const clientId = cid()
    await ctx.services.pantry.changeUnit('celery', { unit: '', qty: 2, clientId, source: 'ui' })
    const again = await ctx.services.pantry.changeUnit('celery', { unit: 'stalk', qty: 9, clientId, source: 'ui' })
    expect(again).toMatchObject({ unit: '', qty: 2 })
    const hist = await ctx.services.pantry.history('celery')
    expect(hist).toHaveLength(2)
    expect(hist[0]!.note).toBe('unit changed from g to count (was 450 g)')
    const back = await ctx.services.pantry.changeUnit('celery', { unit: 'g', qty: 300, clientId: cid(), source: 'ui' })
    expect(back.qty).toBe(300)
    expect((await ctx.services.pantry.history('celery'))[0]!.note).toBe('unit changed from count to g (was 2)')
  })

  it('refuses a fractional count and writes nothing', async () => {
    await expect(
      ctx.services.pantry.changeUnit('celery', { unit: 'stalk', qty: 2.5, clientId: cid(), source: 'ui' }),
    ).rejects.toThrow(BadRequest)
    expect(await ctx.services.pantry.get('celery')).toMatchObject({ unit: 'g', qty: 450, par: 100, packageUnit: 'bunch' })
    expect(await ctx.services.pantry.history('celery')).toHaveLength(1)
  })

  it('refuses a removed item with the restore hint, and an unknown one', async () => {
    await ctx.services.pantry.archive('celery')
    await expect(
      ctx.services.pantry.changeUnit('celery', { unit: 'stalk', qty: 6, clientId: cid(), source: 'ui' }),
    ).rejects.toThrow('Pantry item is removed: Celery. Restore it first (pantry_restore).')
    await expect(
      ctx.services.pantry.changeUnit('nope', { unit: 'stalk', qty: 6, clientId: cid(), source: 'ui' }),
    ).rejects.toThrow(NotFound)
  })
})

describe('pantry.add inference and whole counts', () => {
  const base = { location: 'pantry' as const, tags: [], archivedAt: null, source: 'mcp' as const }

  it('infers level mode from a supplied level, with a default package and no contents', async () => {
    const { item } = await ctx.services.pantry.add({
      ...base, id: 'sumac', name: 'Sumac', category: 'spice', unit: '', level: 'half',
      packageUnit: null, packageContains: null, clientId: cid(),
    })
    expect(item).toMatchObject({ trackingMode: 'level', qty: 0.5, unit: 'jar', packageUnit: 'jar', packageContains: null, par: 0.25 })
    const other = await ctx.services.pantry.add({
      ...base, id: 'gizmo', name: 'Gizmo', category: 'other', unit: '', level: 'full',
      packageUnit: null, packageContains: null, clientId: cid(),
    })
    expect(other.item).toMatchObject({ trackingMode: 'level', unit: 'package', packageUnit: 'package' })
  })

  it('rejects a fractional count on add, and rounds packagesOnHand with a note', async () => {
    await expect(
      ctx.services.pantry.add({
        ...base, id: 'tomato', name: 'Tomato', category: 'produce', unit: '', qty: 2.5,
        packageUnit: null, packageContains: null, clientId: cid(),
      }),
    ).rejects.toThrow(BadRequest)
    const { item, adjustment } = await ctx.services.pantry.add({
      ...base, id: 'garlic', name: 'Garlic', category: 'produce', unit: 'clove', packageUnit: 'head',
      packageContains: 10, packagesOnHand: 0.25, clientId: cid(),
    })
    expect(item.qty).toBe(3)
    expect(adjustment.note).toContain('rounded to 3')
  })

  it('rejects a fractional count delta or resulting qty, and leaves grams and levels alone', async () => {
    await ctx.services.pantry.add({
      ...base, id: 'lemon', name: 'Lemon', category: 'produce', unit: '', qty: 3,
      packageUnit: null, packageContains: null, clientId: cid(),
    })
    await expect(
      ctx.services.pantry.adjust({ pantryItemId: 'lemon', clientId: cid(), reason: 'used', source: 'mcp', delta: -1.5 }),
    ).rejects.toThrow(BadRequest)
    await expect(
      ctx.services.pantry.adjust({ pantryItemId: 'lemon', clientId: cid(), reason: 'correction', source: 'mcp', qty: 1.2 }),
    ).rejects.toThrow(/whole/)
    expect((await ctx.services.pantry.get('lemon'))?.qty).toBe(3)
    const g = await ctx.services.pantry.adjust({ pantryItemId: 'flour', clientId: cid(), reason: 'used', source: 'mcp', delta: -0.5 })
    expect(g.item.qty).toBe(999.5)
    await ctx.services.pantry.add({
      ...base, id: 'cumin', name: 'Cumin', category: 'spice', unit: '', level: 'full',
      packageUnit: null, packageContains: null, clientId: cid(),
    })
    const l = await ctx.services.pantry.adjust({ pantryItemId: 'cumin', clientId: cid(), reason: 'used', source: 'mcp', level: 'half' })
    expect(l.item.qty).toBe(0.5)
  })

  it('an MCP style cooked drop to par adds a shopping line', async () => {
    await ctx.services.pantry.adjust({ pantryItemId: 'flour', clientId: cid(), reason: 'cooked', source: 'mcp', delta: -850 })
    const lines = await ctx.db.select().from(shoppingList)
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatchObject({ id: 'flour', autoAdded: true })
  })
})

describe('pantry typed errors', () => {
  it('throws NotFound, Conflict and BadRequest', async () => {
    await expect(
      ctx.services.pantry.adjust({ pantryItemId: 'nope', clientId: cid(), reason: 'used', source: 'ui', delta: 1 }),
    ).rejects.toThrow(NotFound)
    await expect(ctx.services.pantry.add({ ...flour, clientId: cid(), source: 'ui' })).rejects.toThrow(Conflict)
  })
})

describe('pantry.archive and restore', () => {
  it('hides the item from list and keeps its history', async () => {
    await ctx.services.pantry.archive('flour')
    expect(await ctx.services.pantry.list()).toHaveLength(0)
    expect(await ctx.services.pantry.list({ includeArchived: true })).toHaveLength(1)
    expect(await ctx.services.pantry.history('flour')).toHaveLength(1)
  })

  it('refuses an adjustment on a removed item, naming pantry_restore', async () => {
    await ctx.services.pantry.archive('flour')
    await expect(
      ctx.services.pantry.adjust({ pantryItemId: 'flour', clientId: cid(), reason: 'used', source: 'mcp', delta: -1 }),
    ).rejects.toThrow('Pantry item is removed: Flour. Restore it first (pantry_restore).')
    expect(await ctx.services.pantry.history('flour')).toHaveLength(1)
  })

  it('restore round trip: removed, shown with includeArchived, restored, listed again', async () => {
    await ctx.services.pantry.archive('flour')
    expect(await ctx.services.pantry.list()).toHaveLength(0)
    const removed = await ctx.services.pantry.list({ includeArchived: true })
    expect(removed).toHaveLength(1)
    expect(removed[0]!.archivedAt).not.toBeNull()
    const item = await ctx.services.pantry.restore('flour')
    expect(item.archivedAt).toBeNull()
    expect(await ctx.services.pantry.list()).toHaveLength(1)
    expect(await ctx.services.pantry.history('flour')).toHaveLength(1)
    await expect(ctx.services.pantry.restore('nope')).rejects.toThrow(NotFound)
  })

  it('adding a removed item again brings it back with the new unit and one correction row', async () => {
    await ctx.services.pantry.archive('flour')
    const { item, adjustment, duplicate } = await ctx.services.pantry.add({
      ...flour, unit: 'bag', qty: 2, par: 0, packageUnit: null, packageContains: null, clientId: cid(), source: 'ui',
    })
    expect(duplicate).toBe(false)
    expect(item).toMatchObject({ id: 'flour', archivedAt: null, unit: 'bag', qty: 2, par: 0 })
    expect(adjustment).toMatchObject({ reason: 'correction', delta: 2, unit: 'bag', note: 're-added, was removed at 1000 g' })
    expect(await ctx.services.pantry.list()).toHaveLength(1)
    expect(await ctx.services.pantry.history('flour')).toHaveLength(2)
  })

  it('adding a removed item again in the same unit writes the difference', async () => {
    await ctx.services.pantry.archive('flour')
    const { adjustment } = await ctx.services.pantry.add({ ...flour, qty: 1500, clientId: cid(), source: 'ui' })
    expect(adjustment).toMatchObject({ reason: 'correction', delta: 500, unit: 'g' })
    expect((await ctx.services.pantry.get('flour'))?.qty).toBe(1500)
  })

  it('still refuses a twin of a live item', async () => {
    await expect(ctx.services.pantry.add({ ...flour, clientId: cid(), source: 'ui' })).rejects.toThrow('already exists')
  })
})
