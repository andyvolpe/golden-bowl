import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { BadRequest } from '../services/errors'
import { cid, flour, makeTestServices } from './helpers'

type Ctx = Awaited<ReturnType<typeof makeTestServices>>
let ctx: Ctx
beforeEach(async () => {
  ctx = await makeTestServices()
})
afterEach(() => ctx.close())

describe('shopping', () => {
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

  it('clear removes bought lines only', async () => {
    await ctx.services.shopping.add([{ name: 'Milk' }, { name: 'Eggs' }])
    await ctx.services.shopping.markBought('milk')
    expect(await ctx.services.shopping.clear()).toBe(1)
    expect((await ctx.services.shopping.get()).map((l) => l.id)).toEqual(['eggs'])
  })
})
