import { afterEach, beforeEach, describe, expect, it } from 'vitest'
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

  it('clear removes bought lines only', async () => {
    await ctx.services.shopping.add([{ name: 'Milk' }, { name: 'Eggs' }])
    await ctx.services.shopping.markBought('milk')
    expect(await ctx.services.shopping.clear()).toBe(1)
    expect((await ctx.services.shopping.get()).map((l) => l.id)).toEqual(['eggs'])
  })
})
