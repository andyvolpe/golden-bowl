import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { BadRequest, NotFound } from '../services/errors'
import { makeTestServices } from './helpers'

type Ctx = Awaited<ReturnType<typeof makeTestServices>>
let ctx: Ctx
beforeEach(async () => {
  ctx = await makeTestServices()
  await ctx.services.recipes.save({
    id: 'toast',
    title: 'Toast',
    subtitle: null,
    category: 'breakfast',
    cuisine: null,
    servings: 2,
    timeActive: null,
    timeTotal: null,
    timeLabel: null,
    provenance: null,
    source: null,
    tags: [],
    notes: null,
    origin: 'manual',
    ingredients: [{ position: 0, name: 'Bread', amount: 2, unit: 'slice', note: '', optional: false, group: '', pantryItemId: null }],
    steps: [{ position: 0, title: 'Toast', body: 'Toast it.', timerSeconds: null, ingredientPositions: [0] }],
  })
})
afterEach(() => ctx.close())

describe('dinners', () => {
  it('sets a recipe for a date and lists the range in date order with the title', async () => {
    await ctx.services.dinners.set({ date: '2026-12-05', recipeId: 'toast', servings: 4 })
    await ctx.services.dinners.set({ date: '2026-12-03', note: 'out' })
    const week = await ctx.services.dinners.list({ from: '2026-12-02', to: '2026-12-08' })
    expect(week.map((d) => d.date)).toEqual(['2026-12-03', '2026-12-05'])
    expect(week[0]).toMatchObject({ recipeId: null, title: null, servings: null, note: 'out' })
    expect(week[1]).toMatchObject({ recipeId: 'toast', title: 'Toast', servings: 4, note: null })
    expect(await ctx.services.dinners.list({ from: '2026-12-06', to: '2026-12-08' })).toEqual([])
  })

  it('replaces the dinner on the same date', async () => {
    await ctx.services.dinners.set({ date: '2026-12-05', recipeId: 'toast' })
    const d = await ctx.services.dinners.set({ date: '2026-12-05', note: 'leftovers' })
    expect(d).toMatchObject({ recipeId: null, note: 'leftovers' })
    expect(await ctx.services.dinners.list({ from: '2026-12-05', to: '2026-12-05' })).toHaveLength(1)
  })

  it('clears a date and says whether anything was there', async () => {
    await ctx.services.dinners.set({ date: '2026-12-05', recipeId: 'toast' })
    expect(await ctx.services.dinners.clear('2026-12-05')).toBe(true)
    expect(await ctx.services.dinners.clear('2026-12-05')).toBe(false)
    expect(await ctx.services.dinners.get('2026-12-05')).toBeNull()
  })

  it('refuses an unknown recipe, an empty dinner and a bad date', async () => {
    await expect(ctx.services.dinners.set({ date: '2026-12-05', recipeId: 'nope' })).rejects.toThrow(NotFound)
    await expect(ctx.services.dinners.set({ date: '2026-12-05' })).rejects.toThrow()
    await expect(ctx.services.dinners.set({ date: 'Friday', recipeId: 'toast' })).rejects.toThrow()
    await expect(ctx.services.dinners.list({ from: '2026-12-09', to: '2026-12-02' })).rejects.toThrow(BadRequest)
  })

  it('keeps the date with a null recipe when the recipe is deleted', async () => {
    await ctx.services.dinners.set({ date: '2026-12-05', recipeId: 'toast', note: 'with soup' })
    await ctx.services.recipes.delete('toast')
    expect(await ctx.services.dinners.get('2026-12-05')).toMatchObject({ recipeId: null, title: null, note: 'with soup' })
  })

  it('records the source by path and replaces it on a reset', async () => {
    expect((await ctx.services.dinners.set({ date: '2026-12-05', note: 'out' })).source).toBe('ui')
    expect((await ctx.services.dinners.set({ date: '2026-12-05', note: 'out' }, { source: 'mcp' })).source).toBe('mcp')
    expect((await ctx.services.dinners.get('2026-12-05'))!.source).toBe('mcp')
    expect((await ctx.services.dinners.set({ date: '2026-12-06', recipeId: 'toast' }, { source: 'seed' })).source).toBe('seed')
  })
})
