import { and, asc, eq, isNull } from 'drizzle-orm'
import {
  type Gap,
  type Recipe,
  RecipeInput,
  type WithdrawalPlan,
  bakingWarnings,
  buildWithdrawalPlan,
  fmtAmt,
  gaps as coreGaps,
  alternatives,
  matchItem,
} from '@core/index'
import type { Db } from '../db/client'
import { pantryItems, recipeIngredients, recipeSteps, recipes } from '../db/schema'
import { BadRequest, NotFound } from './errors'
import { iso, toPantryItem } from './shared'

export type RecipeSummary = Pick<
  Recipe,
  'id' | 'title' | 'subtitle' | 'category' | 'cuisine' | 'servings' | 'timeTotal' | 'timeLabel' | 'tags' | 'origin'
> & {
  /** Gaps at the recipe's own servings against the live pantry. Only with `readiness`. */
  gaps?: Gap[]
}

async function loadRecipe(db: Db, id: string): Promise<Recipe | null> {
  const [r] = await db.select().from(recipes).where(eq(recipes.id, id))
  if (!r) return null
  const ings = await db
    .select()
    .from(recipeIngredients)
    .where(eq(recipeIngredients.recipeId, id))
    .orderBy(asc(recipeIngredients.position))
  const steps = await db
    .select()
    .from(recipeSteps)
    .where(eq(recipeSteps.recipeId, id))
    .orderBy(asc(recipeSteps.position))
  return {
    id: r.id,
    title: r.title,
    subtitle: r.subtitle,
    category: r.category as Recipe['category'],
    cuisine: r.cuisine,
    servings: r.servings,
    timeActive: r.timeActive,
    timeTotal: r.timeTotal,
    timeLabel: r.timeLabel,
    provenance: r.provenance,
    source: r.source,
    tags: r.tags,
    notes: r.notes,
    origin: r.origin as Recipe['origin'],
    ingredients: ings.map((i) => ({
      position: i.position,
      name: i.name,
      amount: i.amount,
      unit: i.unit,
      note: i.note ?? '',
      optional: i.optional,
      group: i.groupName,
      pantryItemId: i.pantryItemId,
    })),
    steps: steps.map((s) => ({
      position: s.position,
      title: s.title,
      body: s.body,
      timerSeconds: s.timerSeconds,
      ingredientPositions: s.ingredientPositions,
    })),
    createdAt: iso(r.createdAt),
    updatedAt: iso(r.updatedAt),
  }
}

export function renderMarkdown(r: Recipe): string {
  const out: string[] = [`# ${r.title}`, '']
  if (r.subtitle) out.push(`_${r.subtitle}_`, '')
  const meta = [`Serves ${r.servings}`]
  if (r.timeActive) meta.push(`Active ${r.timeActive}`)
  if (r.timeTotal) meta.push(`Total ${r.timeTotal}`)
  if (r.timeLabel) meta.push(r.timeLabel)
  out.push(meta.join(' | '), '')

  out.push('## Ingredients', '')
  let group: string | null = null
  for (const i of r.ingredients) {
    if (i.group !== group) {
      group = i.group
      if (group) out.push('', `### ${group}`, '')
    }
    const amt = fmtAmt(i.amount, i.unit)
    const note = i.note ? `, ${i.note}` : ''
    const opt = i.optional ? ' (optional)' : ''
    out.push(i.amount === null ? `- ${i.name}, ${amt}${note}${opt}` : `- ${amt} ${i.name}${note}${opt}`)
  }
  out.push('', '## Steps', '')
  r.steps.forEach((s, idx) => {
    const timer = s.timerSeconds ? ` (${Math.round(s.timerSeconds / 60)} min)` : ''
    out.push(`${idx + 1}. **${s.title}**${timer} ${s.body}`)
  })
  if (r.notes) out.push('', '## Notes', '', r.notes)
  const prov = [r.provenance, r.source].filter(Boolean).join(' | ')
  if (prov) out.push('', '## Provenance', '', prov)
  return out.join('\n') + '\n'
}

async function forCooking(db: Db, id: string, servings: number | undefined) {
  const recipe = await loadRecipe(db, id)
  if (!recipe) throw new NotFound(`Recipe not found: ${id}`)
  const count = servings ?? recipe.servings
  if (!Number.isInteger(count) || count <= 0) throw new BadRequest('servings must be a positive whole number')
  const rows = await db.select().from(pantryItems).where(isNull(pantryItems.archivedAt)).orderBy(pantryItems.name)
  return { recipe, items: rows.map(toPantryItem), count }
}

export function createRecipesService(db: Db) {
  return {
    /**
     * The library: every recipe but the candidates, unless `includeCandidates`. `cuisine` is a
     * case-insensitive match on the word; `using` keeps recipes with an ingredient linked to that
     * pantry item. Both are the pick's narrowing, done here because the summary has no lines.
     */
    async list(
      opts: {
        category?: Recipe['category']
        query?: string
        readiness?: boolean
        cuisine?: string
        using?: string
        includeCandidates?: boolean
      } = {},
    ): Promise<RecipeSummary[]> {
      const rows = await db.select().from(recipes).orderBy(asc(recipes.title))
      let out: RecipeSummary[] = rows.map((r) => ({
        id: r.id,
        title: r.title,
        subtitle: r.subtitle,
        category: r.category as Recipe['category'],
        cuisine: r.cuisine,
        servings: r.servings,
        timeTotal: r.timeTotal,
        timeLabel: r.timeLabel,
        tags: r.tags,
        origin: r.origin as Recipe['origin'],
      }))
      if (!opts.includeCandidates) out = out.filter((r) => r.origin !== 'candidate')
      if (opts.category) out = out.filter((r) => r.category === opts.category)
      if (opts.cuisine) {
        const c = opts.cuisine.trim().toLowerCase()
        out = out.filter((r) => (r.cuisine ?? '').trim().toLowerCase() === c)
      }
      if (opts.using) {
        const hits = await db
          .select({ recipeId: recipeIngredients.recipeId })
          .from(recipeIngredients)
          .where(eq(recipeIngredients.pantryItemId, opts.using))
        const ids = new Set(hits.map((h) => h.recipeId))
        out = out.filter((r) => ids.has(r.id))
      }
      if (opts.query) {
        const q = opts.query.toLowerCase()
        out = out.filter(
          (r) =>
            r.title.toLowerCase().includes(q) ||
            (r.subtitle ?? '').toLowerCase().includes(q) ||
            r.tags.some((t) => t.toLowerCase().includes(q)),
        )
      }
      if (opts.readiness && out.length > 0) {
        // One pantry read, one gap analysis per recipe, in core. The UI never computes this.
        const itemRows = await db.select().from(pantryItems).where(isNull(pantryItems.archivedAt))
        const items = itemRows.map(toPantryItem)
        const full = await Promise.all(out.map((r) => loadRecipe(db, r.id)))
        out = out.map((r, i) => {
          const recipe = full[i]
          return recipe ? { ...r, gaps: coreGaps(recipe, items, recipe.servings) } : r
        })
      }
      return out
    },

    get(id: string): Promise<Recipe | null> {
      return loadRecipe(db, id)
    },

    /** Upsert by id, replacing ingredients and steps, in one transaction. */
    async save(raw: RecipeInput): Promise<{ recipe: Recipe; warnings: string[] }> {
      const input = RecipeInput.parse(raw)
      const recipe = await db.transaction(async (t) => {
        const tx = t as unknown as Db
        const fields = {
          title: input.title,
          subtitle: input.subtitle,
          category: input.category,
          cuisine: input.cuisine,
          servings: input.servings,
          timeActive: input.timeActive,
          timeTotal: input.timeTotal,
          timeLabel: input.timeLabel,
          provenance: input.provenance,
          source: input.source,
          tags: input.tags,
          notes: input.notes,
          origin: input.origin,
        }
        await tx
          .insert(recipes)
          .values({ id: input.id, ...fields })
          .onConflictDoUpdate({ target: recipes.id, set: { ...fields, updatedAt: new Date() } })
        await tx.delete(recipeIngredients).where(eq(recipeIngredients.recipeId, input.id))
        await tx.delete(recipeSteps).where(eq(recipeSteps.recipeId, input.id))
        if (input.ingredients.length) {
          // A line with no pantry link takes the live item its name matches ("butter" finds
          // Unsalted butter, "parmesan" finds Parmigiano Reggiano), so readiness can check it.
          // A line that offers a stand-in ("lard, or neutral oil") links to the first one found.
          const liveItems = (await tx.select().from(pantryItems).where(isNull(pantryItems.archivedAt))).map(toPantryItem)
          const linked = input.ingredients.map((i) => {
            if (i.pantryItemId) return i
            for (const alt of alternatives(i.name)) {
              const hit = matchItem(liveItems, alt)
              if (hit) return { ...i, pantryItemId: hit.id }
            }
            return i
          })
          await tx.insert(recipeIngredients).values(
            linked.map((i) => ({
              recipeId: input.id,
              position: i.position,
              name: i.name,
              amount: i.amount,
              unit: i.unit,
              note: i.note,
              optional: i.optional,
              groupName: i.group,
              pantryItemId: i.pantryItemId,
            })),
          )
        }
        if (input.steps.length) {
          await tx.insert(recipeSteps).values(
            input.steps.map((s) => ({
              recipeId: input.id,
              position: s.position,
              title: s.title,
              body: s.body,
              timerSeconds: s.timerSeconds,
              ingredientPositions: s.ingredientPositions,
            })),
          )
        }
        return (await loadRecipe(tx, input.id))!
      })
      return { recipe, warnings: bakingWarnings(input) }
    },

    /**
     * The owner's yes on a candidate: it joins the library with origin claude, nothing else
     * changes. A recipe that is not a candidate is returned as it is. Null when unknown.
     */
    async keep(id: string): Promise<Recipe | null> {
      await db
        .update(recipes)
        .set({ origin: 'claude', updatedAt: new Date() })
        .where(and(eq(recipes.id, id), eq(recipes.origin, 'candidate')))
      return loadRecipe(db, id)
    },

    /** Delete a recipe. Cook log rows survive with their title (recipe_id set null). */
    async delete(id: string): Promise<boolean> {
      const rows = await db.delete(recipes).where(eq(recipes.id, id)).returning({ id: recipes.id })
      return rows.length > 0
    },

    /** Gaps at a servings count, defaulting to the recipe's own. */
    async gapReport(
      id: string,
      servings?: number,
    ): Promise<{ recipeId: string; servings: number; gaps: Gap[] }> {
      const { recipe, items, count } = await forCooking(db, id, servings)
      return { recipeId: id, servings: count, gaps: coreGaps(recipe, items, count) }
    },

    async gaps(id: string, servings?: number): Promise<Gap[]> {
      const { recipe, items, count } = await forCooking(db, id, servings)
      return coreGaps(recipe, items, count)
    },

    /** The withdrawal plan a cook would propose, defaulting to the recipe's own servings. */
    async plan(id: string, servings?: number): Promise<WithdrawalPlan> {
      const { recipe, items, count } = await forCooking(db, id, servings)
      return buildWithdrawalPlan(recipe, items, count)
    },

    async markdown(id: string): Promise<string | null> {
      const recipe = await loadRecipe(db, id)
      return recipe ? renderMarkdown(recipe) : null
    },
  }
}
export type RecipesService = ReturnType<typeof createRecipesService>
export { loadRecipe }
