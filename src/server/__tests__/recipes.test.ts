import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cookLog, recipeIngredients, recipeSteps } from '../db/schema'
import { cid, flour, makeTestServices } from './helpers'

type Ctx = Awaited<ReturnType<typeof makeTestServices>>
let ctx: Ctx
beforeEach(async () => {
  ctx = await makeTestServices()
})
afterEach(() => ctx.close())

const recipe = (over: Record<string, unknown> = {}) => ({
  id: 'toast',
  title: 'Toast',
  subtitle: null,
  category: 'breakfast' as const,
  servings: 2,
  timeActive: null,
  timeTotal: null,
  timeLabel: null,
  provenance: null,
  source: null,
  tags: [],
  notes: null,
  origin: 'manual' as const,
  ingredients: [
    { position: 0, name: 'Bread', amount: 2, unit: 'slice', note: '', optional: false, group: '', pantryItemId: null },
    { position: 1, name: 'Butter', amount: 10, unit: 'g', note: '', optional: false, group: '', pantryItemId: null },
  ],
  steps: [
    { position: 0, title: 'Toast', body: 'Toast the bread.', timerSeconds: 120, ingredientPositions: [0] },
    { position: 1, title: 'Butter', body: 'Butter it.', timerSeconds: null, ingredientPositions: [1] },
  ],
  ...over,
})

describe('recipes.save', () => {
  it('upserts and replaces ingredients and steps without orphans', async () => {
    await ctx.services.recipes.save(recipe())
    const { recipe: saved } = await ctx.services.recipes.save(
      recipe({
        title: 'Better Toast',
        ingredients: [
          { position: 0, name: 'Sourdough', amount: 2, unit: 'slice', note: '', optional: false, group: '', pantryItemId: null },
        ],
        steps: [{ position: 0, title: 'Toast', body: 'Toast.', timerSeconds: null, ingredientPositions: [0] }],
      }) as never,
    )
    expect(saved.title).toBe('Better Toast')
    expect(saved.ingredients.map((i) => i.name)).toEqual(['Sourdough'])
    expect(await ctx.db.select().from(recipeIngredients)).toHaveLength(1)
    expect(await ctx.db.select().from(recipeSteps)).toHaveLength(1)
    expect(await ctx.services.recipes.list()).toHaveLength(1)
  })

  it('links an unlinked ingredient to the live pantry item its name matches', async () => {
    await ctx.services.pantry.add({ ...flour, clientId: cid(), source: 'seed' })
    await ctx.services.pantry.add({ ...flour, id: 'unsalted-butter', name: 'Unsalted butter', unit: 'g', qty: 250, packageUnit: null, packageContains: null, category: 'dairy', location: 'fridge', clientId: cid(), source: 'seed' })
    await ctx.services.pantry.add({ ...flour, id: 'old-butter', name: 'Butter', archivedAt: null, clientId: cid(), source: 'seed' })
    await ctx.services.pantry.archive('old-butter')
    const { recipe: saved } = await ctx.services.recipes.save(
      recipe({
        ingredients: [
          { position: 0, name: 'Bread', amount: 2, unit: 'slice', note: '', optional: false, group: '', pantryItemId: null },
          { position: 1, name: 'butter, softened', amount: 10, unit: 'g', note: '', optional: false, group: '', pantryItemId: null },
          { position: 2, name: 'flour', amount: 10, unit: 'g', note: '', optional: false, group: '', pantryItemId: 'flour' },
        ],
      }),
    )
    const links = saved.ingredients.map((i) => i.pantryItemId)
    // Bread has no item. Butter finds the live Unsalted butter, never the removed Butter. An explicit link is kept.
    expect(links).toEqual([null, 'unsalted-butter', 'flour'])
  })

  it('links a line that offers a stand-in to the first one the pantry holds', async () => {
    await ctx.services.pantry.add({ ...flour, id: 'neutral-oil', name: 'Neutral oil', unit: 'ml', qty: 950, packageUnit: null, packageContains: null, clientId: cid(), source: 'seed' })
    const { recipe: saved } = await ctx.services.recipes.save(
      recipe({
        ingredients: [
          { position: 0, name: 'lard, or neutral oil', amount: 55, unit: 'g', note: '', optional: false, group: '', pantryItemId: null },
          { position: 1, name: 'ground pork, shoulder or belly', amount: 500, unit: 'g', note: '', optional: false, group: '', pantryItemId: null },
        ],
      }),
    )
    // No lard in the pantry, so the oil. The "or" inside the pork note links nothing.
    expect(saved.ingredients.map((i) => i.pantryItemId)).toEqual(['neutral-oil', null])
  })

  it('returns ingredients and steps ordered by position', async () => {
    const r = recipe()
    r.ingredients.reverse()
    await ctx.services.recipes.save(r as never)
    const got = await ctx.services.recipes.get('toast')
    expect(got?.ingredients.map((i) => i.position)).toEqual([0, 1])
  })

  it('renders markdown', async () => {
    await ctx.services.recipes.save(recipe())
    const md = await ctx.services.recipes.markdown('toast')
    expect(md).toContain('# Toast')
    expect(md).toContain('Serves 2')
    expect(md).toContain('1. **Toast**')
  })
})

describe('recipes.delete', () => {
  it('keeps cook_log rows with their title', async () => {
    await ctx.services.recipes.save(recipe())
    await ctx.db.insert(cookLog).values({ recipeId: 'toast', title: 'Toast', servings: 2 })
    expect(await ctx.services.recipes.delete('toast')).toBe(true)
    const log = await ctx.services.cooks.list()
    expect(log).toHaveLength(1)
    expect(log[0]).toMatchObject({ recipeId: null, title: 'Toast' })
    void cid
  })
})

describe('cooks.finish', () => {
  it('writes the log, one cooked adjustment per line capped at stock, and low shopping lines', async () => {
    const mk = (id: string, name: string, qty: number, par: number) =>
      ctx.services.pantry.add({
        id, name, qty, par, unit: 'g', category: 'pantry', clientId: cid(), source: 'seed',
        location: 'pantry', tags: [], trackingMode: 'quantity', packageUnit: 'bag', packageContains: 500,
        archivedAt: null,
      })
    await mk('butter', 'Butter', 12, 5)
    await mk('flour', 'Flour', 1000, 100)
    await ctx.services.recipes.save(
      recipe({
        ingredients: [
          { position: 0, name: 'Butter', amount: 30, unit: 'g', note: '', optional: false, group: '', pantryItemId: 'butter' },
          { position: 1, name: 'Flour', amount: 100, unit: 'g', note: '', optional: false, group: '', pantryItemId: 'flour' },
        ],
      }) as never,
    )
    const r = await ctx.services.cooks.finish({
      clientId: cid(),
      recipeId: 'toast',
      servings: 2,
      confirmed: [
        { pantryItemId: 'butter', amount: 30, clientId: cid() },
        { pantryItemId: 'flour', amount: 100, clientId: cid() },
      ],
      levelChanges: [],
    })
    expect(r.adjustments).toHaveLength(2)
    expect(r.adjustments[0]!.adjustment).toMatchObject({ delta: -12, reason: 'cooked', cookLogId: r.cook.id })
    expect((await ctx.services.pantry.get('flour'))?.qty).toBe(900)
    const lines = await ctx.services.shopping.get()
    expect(lines.map((l) => l.id)).toEqual(['butter'])
    expect(lines[0]!.qty).toBeNull()
    expect(lines[0]!.autoAdded).toBe(true)
    expect(await ctx.services.cooks.list()).toHaveLength(1)
  })
})
