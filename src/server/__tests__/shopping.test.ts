import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { BadRequest, Conflict, NotFound } from '../services/errors'
import { cid, flour, makeTestServices } from './helpers'

type Ctx = Awaited<ReturnType<typeof makeTestServices>>
let ctx: Ctx
beforeEach(async () => {
  ctx = await makeTestServices()
})
afterEach(() => ctx.close())

describe('shopping', () => {
  it('takes a unit word the pantry does not know, as a cook writes it on a list', async () => {
    // A level item's package word reaches the list as "package"; the whole week's add once failed on it.
    const lines = await ctx.services.shopping.add([{ name: 'Paprika', qty: 1, unit: 'package' }, { name: 'Flour', qty: 1, unit: 'bags' }])
    expect(lines.map((l) => l.unit)).toEqual(['package', 'bag'])
  })

  it('merges adds by slug and sums quantities in the same unit', async () => {
    await ctx.services.shopping.add([{ name: 'Yellow Onion', qty: 2 }])
    await ctx.services.shopping.add([{ name: 'yellow onion', qty: 3 }])
    const lines = await ctx.services.shopping.get()
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatchObject({ id: 'yellow-onion', qty: 5 })
  })

  it('markBought with restock writes a restocked adjustment of one package', async () => {
    await ctx.services.pantry.add({ ...flour, qty: 100, clientId: cid(), source: 'seed' })
    await ctx.services.shopping.add([{ name: 'Flour', pantryItemId: 'flour' }])
    const r = await ctx.services.shopping.markBought('flour', { restock: true, clientId: 'restock-1' })
    expect(r.adjustment?.adjustment).toMatchObject({ reason: 'restocked', delta: 2270 })
    expect((await ctx.services.pantry.get('flour'))?.qty).toBe(2370)
    expect(await ctx.services.shopping.get()).toHaveLength(0)
  })

  it('markBought restocks a level item to full with a note', async () => {
    await ctx.services.pantry.add({
      id: 'paprika', name: 'Paprika', category: 'spice', unit: 'jar', trackingMode: 'level', level: 'low',
      packageUnit: 'jar', packageContains: 50, clientId: cid(), source: 'ui', qty: 0, par: 0,
      location: 'pantry', tags: [], archivedAt: null,
    })
    await ctx.services.shopping.add([{ name: 'Paprika', pantryItemId: 'paprika' }])
    const r = await ctx.services.shopping.markBought('paprika', { restock: true, clientId: cid() })
    expect(r.adjustment?.item.qty).toBe(1)
    expect(r.adjustment?.adjustment.note).toBe('restocked, set to full')
  })

  it('markBought restock notes the package used, and refuses a quantity item with no package size', async () => {
    await ctx.services.pantry.add({ ...flour, qty: 100, clientId: cid(), source: 'seed' })
    await ctx.services.shopping.add([{ name: 'Flour', pantryItemId: 'flour' }])
    const r = await ctx.services.shopping.markBought('flour', { restock: true, clientId: cid() })
    expect(r.adjustment?.adjustment.note).toBe('restocked 1 bag = 2270 g')

    await ctx.services.pantry.add({
      ...flour, id: 'mystery', name: 'Mystery', packageUnit: null, packageContains: null, clientId: cid(), source: 'seed',
    })
    await ctx.services.shopping.add([{ name: 'Mystery', pantryItemId: 'mystery' }])
    await expect(
      ctx.services.shopping.markBought('mystery', { restock: true, clientId: cid() }),
    ).rejects.toThrow('No package size known for Mystery. Set one on the item first.')
    // Rolled back: the line is still open and nothing was written.
    expect((await ctx.services.shopping.get()).map((l) => l.id)).toEqual(['mystery'])
    expect(await ctx.services.pantry.history('mystery')).toHaveLength(1)
  })

  it('markBought with restock needs a client id', async () => {
    await ctx.services.pantry.add({ ...flour, clientId: cid(), source: 'seed' })
    await ctx.services.shopping.add([{ name: 'Flour', pantryItemId: 'flour' }])
    await expect(ctx.services.shopping.markBought('flour', { restock: true })).rejects.toThrow(BadRequest)
  })

  describe('one line per pantry item', () => {
    const celery = {
      id: 'celery', name: 'Celery', qty: 2, unit: 'stalk', par: 4, category: 'produce' as const,
      location: 'fridge' as const, tags: [], trackingMode: 'quantity' as const,
      packageUnit: null, packageContains: null, archivedAt: null,
    }
    beforeEach(async () => {
      await ctx.services.pantry.add({ ...celery, clientId: cid(), source: 'seed' })
    })

    it('names a linked line by the pantry item and merges it into the existing line by slug', async () => {
      await ctx.services.shopping.add([{ name: 'Celery', qty: 3, unit: 'stalk', note: 'Soup' }])
      const [line] = await ctx.services.shopping.add([
        { name: 'celery, finely minced', qty: 2, unit: 'stalk', pantryItemId: 'celery', note: 'Paprikash' },
      ])
      expect(line).toMatchObject({ id: 'celery', name: 'Celery', qty: 5, unit: 'stalk', pantryItemId: 'celery', note: 'Soup; Paprikash' })
      expect(await ctx.services.shopping.get()).toHaveLength(1)
    })

    it('merges on pantryItemId across two names, before the slug', async () => {
      await ctx.services.shopping.add([{ name: 'Celery stalks', qty: 1, unit: 'stalk', pantryItemId: 'celery' }])
      // The line is named by the item and slugged from it. Renaming the item leaves the line's id behind,
      // so the next linked add can only find it through pantryItemId.
      await ctx.services.pantry.update('celery', { name: 'Celery hearts' }, { clientId: cid(), source: 'ui' })
      const [line] = await ctx.services.shopping.add([
        { name: 'celery, finely minced', qty: 2, unit: 'stalk', pantryItemId: 'celery' },
      ])
      expect(line).toMatchObject({ id: 'celery', name: 'Celery hearts', qty: 3, pantryItemId: 'celery' })
      expect((await ctx.services.shopping.get()).map((l) => l.id)).toEqual(['celery'])
    })

    it('replace takes the larger, a plain add sums, and the note joins once', async () => {
      await ctx.services.shopping.add([{ name: 'Celery', qty: 3, unit: 'stalk', pantryItemId: 'celery', note: 'Paprikash' }])
      const [smaller] = await ctx.services.shopping.add([
        { name: 'Celery', qty: 2, unit: 'stalk', pantryItemId: 'celery', note: 'Paprikash', replace: true },
      ])
      expect(smaller).toMatchObject({ qty: 3, note: 'Paprikash' })
      const [larger] = await ctx.services.shopping.add([
        { name: 'Celery', qty: 5, unit: 'stalk', pantryItemId: 'celery', note: 'Paprikash', replace: true },
      ])
      expect(larger).toMatchObject({ qty: 5, note: 'Paprikash' })
      const [summed] = await ctx.services.shopping.add([
        { name: 'Celery', qty: 2, unit: 'stalk', pantryItemId: 'celery', note: 'Soup' },
      ])
      expect(summed).toMatchObject({ qty: 7, note: 'Paprikash; Soup' })
      const [mismatch] = await ctx.services.shopping.add([
        { name: 'Celery', qty: 100, unit: 'g', pantryItemId: 'celery', replace: true },
      ])
      expect(mismatch).toMatchObject({ qty: 7, unit: 'stalk', note: 'Paprikash; Soup; + 100 g' })
    })

    it('refuses a line linked to an unknown pantry item', async () => {
      await expect(ctx.services.shopping.add([{ name: 'Ghost', pantryItemId: 'ghost' }])).rejects.toThrow(NotFound)
    })
  })

  it('clear removes bought lines only', async () => {
    await ctx.services.shopping.add([{ name: 'Milk' }, { name: 'Eggs' }])
    await ctx.services.shopping.markBought('milk')
    expect(await ctx.services.shopping.clear()).toBe(1)
    expect((await ctx.services.shopping.get()).map((l) => l.id)).toEqual(['eggs'])
  })
})

describe('shopping loop: ordered, delivered, put away', () => {
  const paprika = {
    id: 'paprika', name: 'Paprika', category: 'spice' as const, unit: 'jar', trackingMode: 'level' as const,
    level: 'low' as const, packageUnit: 'jar', packageContains: 50, qty: 0, par: 0,
    location: 'pantry' as const, tags: [], archivedAt: null,
  }

  it('mark ordered stores the link, the time and the source, and refuses a repeat', async () => {
    await ctx.services.shopping.add([{ name: 'Celery', qty: 2 }])
    const [l] = await ctx.services.shopping.mark(['celery'], 'ordered', { url: 'https://cart.test/1', source: 'mcp' })
    expect(l).toMatchObject({ status: 'ordered', orderUrl: 'https://cart.test/1', source: 'mcp' })
    expect(l!.orderedAt).toBeTruthy()
    await expect(ctx.services.shopping.mark(['celery'], 'ordered')).rejects.toBeInstanceOf(Conflict)
    const [d] = await ctx.services.shopping.mark(['celery'], 'delivered')
    expect(d).toMatchObject({ status: 'delivered', orderUrl: 'https://cart.test/1' })
    await expect(ctx.services.shopping.mark(['celery'], 'delivered')).rejects.toThrow(/celery|Celery/)
  })

  it('mark needs ids, knows its lines, and is all or nothing', async () => {
    await ctx.services.shopping.add([{ name: 'Celery' }])
    await expect(ctx.services.shopping.mark([], 'ordered')).rejects.toBeInstanceOf(BadRequest)
    await expect(ctx.services.shopping.mark(['celery', 'nope'], 'ordered')).rejects.toBeInstanceOf(NotFound)
    expect((await ctx.services.shopping.get())[0]!.status).toBe('open')
  })

  it('an add against an ordered line is a Conflict naming it, and a bought line reopens', async () => {
    await ctx.services.shopping.add([{ name: 'Celery', qty: 2 }])
    await ctx.services.shopping.mark(['celery'], 'ordered', { url: 'https://cart.test/1' })
    await expect(ctx.services.shopping.add([{ name: 'celery', qty: 1 }])).rejects.toThrow(
      'Line is ordered: Celery. Mark it delivered and put it away first.',
    )
    await ctx.services.shopping.markBought('celery')
    expect(await ctx.services.shopping.get()).toHaveLength(0)
    expect(await ctx.services.shopping.get({ includeBought: true })).toHaveLength(1)
    const [re] = await ctx.services.shopping.add([{ name: 'Celery', qty: 1 }])
    expect(re).toMatchObject({ status: 'open', qty: 1, orderUrl: null })
  })

  it('get lists ordered and delivered lines by default and bought only on request', async () => {
    await ctx.services.shopping.add([{ name: 'A' }, { name: 'B' }, { name: 'C' }, { name: 'D' }])
    await ctx.services.shopping.mark(['b'], 'ordered')
    await ctx.services.shopping.mark(['c'], 'delivered')
    await ctx.services.shopping.markBought('d')
    expect((await ctx.services.shopping.get()).map((l) => l.status).sort()).toEqual(['delivered', 'open', 'ordered'])
    expect(await ctx.services.shopping.get({ includeBought: true })).toHaveLength(4)
    expect(await ctx.services.shopping.clear()).toBe(1)
  })

  it('records the source on lines by each path', async () => {
    const [a] = await ctx.services.shopping.add([{ name: 'A' }])
    const [b] = await ctx.services.shopping.add([{ name: 'B' }], { source: 'mcp' })
    expect([a!.source, b!.source]).toEqual(['ui', 'mcp'])
    const [a2] = await ctx.services.shopping.add([{ name: 'A', qty: 1 }], { source: 'mcp' })
    expect(a2!.source).toBe('mcp')
  })

  it('put away writes one restocked row per confirmed line, levels to full, and every delivered line to bought', async () => {
    await ctx.services.pantry.add({ ...flour, qty: 100, packageUnit: 'pack', packageContains: 200, clientId: cid(), source: 'seed' })
    await ctx.services.pantry.add({ ...paprika, clientId: cid(), source: 'seed' })
    await ctx.services.shopping.add([
      { name: 'Flour', pantryItemId: 'flour', qty: 2, unit: 'pack' },
      { name: 'Paprika', pantryItemId: 'paprika' },
      { name: 'Lemons', qty: 3 },
    ])
    await ctx.services.shopping.mark(['flour', 'paprika', 'lemons'], 'delivered')

    const plan = await ctx.services.shopping.putAwayPlan()
    expect(plan.lines).toHaveLength(1)
    expect(plan.lines[0]).toMatchObject({ pantryItemId: 'flour', suggested: 400, packages: 2, unit: 'g' })
    expect(plan.levelLines[0]).toMatchObject({ pantryItemId: 'paprika', currentLevel: 'low' })
    expect(plan.untracked.map((u) => u.lineId)).toEqual(['lemons'])

    const res = await ctx.services.shopping.putAway({
      confirmed: [{ lineId: 'flour', pantryItemId: 'flour', amount: 400, clientId: 'pa-1' }],
      levels: [{ lineId: 'paprika', pantryItemId: 'paprika', level: 'full', clientId: 'pa-2' }],
    })
    expect(res.adjustments).toHaveLength(2)
    expect(res.lines.map((l) => l.status)).toEqual(['bought', 'bought', 'bought'])
    expect((await ctx.services.pantry.get('flour'))!.qty).toBe(500)
    expect((await ctx.services.pantry.get('paprika'))!.qty).toBe(1)
    const hist = await ctx.services.pantry.history('flour')
    expect(hist[0]).toMatchObject({
      reason: 'restocked', delta: 400, unit: 'g', source: 'ui', clientId: 'pa-1',
      note: 'put away from the list: 2 packs = 400 g',
    })
    expect(await ctx.services.shopping.get()).toHaveLength(0)
  })

  it('put away is one transaction: a refused line leaves no rows and no status change', async () => {
    await ctx.services.pantry.add({ ...flour, qty: 100, clientId: cid(), source: 'seed' })
    await ctx.services.pantry.add({
      ...flour, id: 'egg', name: 'Egg', unit: '', qty: 0, packageUnit: null, packageContains: null, clientId: cid(), source: 'seed',
    })
    await ctx.services.shopping.add([
      { name: 'Flour', pantryItemId: 'flour', qty: 500, unit: 'g' },
      { name: 'Egg', pantryItemId: 'egg', qty: 6 },
    ])
    await ctx.services.shopping.mark(['flour', 'egg'], 'delivered')
    const before = (await ctx.services.pantry.history('flour')).length
    await expect(
      ctx.services.shopping.putAway({
        confirmed: [
          { lineId: 'flour', pantryItemId: 'flour', amount: 500, clientId: 'pa-ok' },
          { lineId: 'egg', pantryItemId: 'egg', amount: 1.5, clientId: 'pa-bad' },
        ],
        levels: [],
      }),
    ).rejects.toBeInstanceOf(BadRequest)
    expect(await ctx.services.pantry.history('flour')).toHaveLength(before)
    expect((await ctx.services.pantry.get('flour'))!.qty).toBe(100)
    expect((await ctx.services.shopping.get()).map((l) => l.status)).toEqual(['delivered', 'delivered'])
  })

  it('put away refuses an item not on a delivered line and a negative amount', async () => {
    await ctx.services.pantry.add({ ...flour, qty: 100, clientId: cid(), source: 'seed' })
    await ctx.services.shopping.add([{ name: 'Flour', pantryItemId: 'flour', qty: 500, unit: 'g' }])
    const c = (amount: number) => ({ confirmed: [{ lineId: 'flour', pantryItemId: 'flour', amount, clientId: cid() }], levels: [] })
    await expect(ctx.services.shopping.putAway(c(500))).rejects.toThrow('not on a delivered line')
    await ctx.services.shopping.mark(['flour'], 'delivered')
    await expect(ctx.services.shopping.putAway(c(-5))).rejects.toBeInstanceOf(BadRequest)
  })
})
