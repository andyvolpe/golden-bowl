import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cookLog, pantryAdjustments } from '../db/schema'
import { BadRequest, NotFound } from '../services/errors'
import { loadFixtures } from '../../../scripts/seed-lib'
import { cid, makeTestServices } from './helpers'

type Ctx = Awaited<ReturnType<typeof makeTestServices>>
let ctx: Ctx
beforeEach(async () => {
  ctx = await makeTestServices()
  const log = console.log
  console.log = () => {}
  try {
    await loadFixtures(ctx.services)
  } finally {
    console.log = log
  }
})
afterEach(() => ctx.close())

const finish = async (over: Record<string, unknown> = {}) =>
  ctx.services.cooks.finish({
    clientId: cid(),
    recipeId: 'chicken-paprikash',
    servings: 10,
    confirmed: [],
    levelChanges: [],
    ...over,
  } as never)

describe('cooks.finish validation against the plan', () => {
  it('refuses a confirmed line for a level item, and writes nothing', async () => {
    const before = await ctx.db.select().from(cookLog)
    await expect(
      finish({ confirmed: [{ pantryItemId: 'paprika-sweet', amount: 1, clientId: cid() }] }),
    ).rejects.toThrow(BadRequest)
    expect(await ctx.db.select().from(cookLog)).toHaveLength(before.length)
    expect((await ctx.services.pantry.get('paprika-sweet'))?.qty).toBe(0)
  })

  it('refuses an item the recipe does not use, and a level change for a quantity item', async () => {
    await expect(
      finish({ confirmed: [{ pantryItemId: 'ap-flour', amount: 1, clientId: cid() }, { pantryItemId: 'apple', amount: 1, clientId: cid() }] }),
    ).rejects.toThrow(/not a quantity line/)
    await expect(
      finish({ levelChanges: [{ pantryItemId: 'chicken-thigh', level: 'low', clientId: cid() }] }),
    ).rejects.toThrow(/not a level line/)
  })

  it('caps a confirmed amount at stock', async () => {
    const before = (await ctx.services.pantry.get('chicken-thigh'))!.qty
    const r = await finish({ confirmed: [{ pantryItemId: 'chicken-thigh', amount: before + 5000, clientId: cid() }] })
    expect(r.adjustments[0]!.adjustment.delta).toBe(-before)
    expect((await ctx.services.pantry.get('chicken-thigh'))?.qty).toBe(0)
  })

  it('accepts level changes for level lines and rejects an unknown recipe', async () => {
    const r = await finish({ levelChanges: [{ pantryItemId: 'paprika-sweet', level: 'half', clientId: cid() }] })
    expect(r.adjustments[0]!.adjustment).toMatchObject({ reason: 'used', delta: 0.5 })
    await expect(finish({ recipeId: 'nope' })).rejects.toThrow(NotFound)
  })
})

describe('cooks.finish idempotency', () => {
  it('records a cook with no withdrawals', async () => {
    const r = await finish()
    expect(r.adjustments).toEqual([])
    expect(r.restock).toEqual([])
    expect(await ctx.services.cooks.list()).toHaveLength(1)
  })

  it('a repeated client id returns the same cook and writes nothing more', async () => {
    const input = {
      clientId: 'cook-once',
      confirmed: [{ pantryItemId: 'chicken-thigh', amount: 500, clientId: 'line-1' }],
      levelChanges: [{ pantryItemId: 'paprika-sweet', level: 'half' as const, clientId: 'line-2' }],
    }
    const first = await finish(input)
    const ledger = (await ctx.db.select().from(pantryAdjustments)).length
    const second = await finish(input)
    expect(second.cook).toEqual(first.cook)
    expect(second.restock).toEqual([])
    expect(second.adjustments).toHaveLength(2)
    expect(second.adjustments.every((a) => a.duplicate)).toBe(true)
    expect(second.adjustments.map((a) => a.adjustment.id).sort()).toEqual(
      first.adjustments.map((a) => a.adjustment.id).sort(),
    )
    expect(await ctx.db.select().from(cookLog).where(eq(cookLog.clientId, 'cook-once'))).toHaveLength(1)
    expect((await ctx.db.select().from(pantryAdjustments)).length).toBe(ledger)
  })
})
