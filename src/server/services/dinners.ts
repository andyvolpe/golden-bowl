import { and, asc, eq, gte, lte } from 'drizzle-orm'
import { CalendarDate, type Dinner, DinnerInput, type Source } from '@core/index'
import type { Db } from '../db/client'
import { dinners, recipes } from '../db/schema'
import { BadRequest, NotFound } from './errors'
import { iso } from './shared'

type Row = { dinner: typeof dinners.$inferSelect; title: string | null }

const toDinner = (r: Row): Dinner => ({
  date: r.dinner.date,
  recipeId: r.dinner.recipeId,
  title: r.title,
  servings: r.dinner.servings,
  note: r.dinner.note,
  source: r.dinner.source as Source,
  updatedAt: iso(r.dinner.updatedAt),
})

/** Dates are plain YYYY-MM-DD strings, so string order is date order. */
const select = (db: Db) =>
  db
    .select({ dinner: dinners, title: recipes.title })
    .from(dinners)
    .leftJoin(recipes, eq(dinners.recipeId, recipes.id))

export function createDinnersService(db: Db) {
  return {
    /** Dinners from one date to another, both inclusive, in date order. */
    async list(range: { from: string; to: string }): Promise<Dinner[]> {
      const from = CalendarDate.parse(range.from)
      const to = CalendarDate.parse(range.to)
      if (from > to) throw new BadRequest('from must not be after to')
      const rows = await select(db)
        .where(and(gte(dinners.date, from), lte(dinners.date, to)))
        .orderBy(asc(dinners.date))
      return rows.map(toDinner)
    },

    async get(date: string): Promise<Dinner | null> {
      const [row] = await select(db).where(eq(dinners.date, CalendarDate.parse(date)))
      return row ? toDinner(row) : null
    },

    /** Set the dinner for a date, replacing whatever was there. A recipe id must exist. */
    async set(input: DinnerInput, opts: { source?: Source } = {}): Promise<Dinner> {
      const parsed = DinnerInput.parse(input)
      const recipeId = parsed.recipeId ?? null
      if (recipeId) {
        const [r] = await db.select({ id: recipes.id }).from(recipes).where(eq(recipes.id, recipeId))
        if (!r) throw new NotFound(`Recipe not found: ${recipeId}`)
      }
      const values = {
        date: parsed.date,
        recipeId,
        servings: recipeId ? (parsed.servings ?? null) : null,
        note: parsed.note ?? null,
        source: opts.source ?? 'ui',
        updatedAt: new Date(),
      }
      await db.insert(dinners).values(values).onConflictDoUpdate({ target: dinners.date, set: values })
      return (await this.get(parsed.date))!
    },

    /** Clear a date. True when something was there. */
    async clear(date: string): Promise<boolean> {
      const rows = await db
        .delete(dinners)
        .where(eq(dinners.date, CalendarDate.parse(date)))
        .returning({ date: dinners.date })
      return rows.length > 0
    },
  }
}
export type DinnersService = ReturnType<typeof createDinnersService>
