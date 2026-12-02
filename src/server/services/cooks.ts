import { desc, gte, isNull } from 'drizzle-orm'
import { z } from 'zod'
import {
  type CookLogEntry,
  Level,
  type RestockLine,
  buildWithdrawalPlan,
  restockLines,
} from '@core/index'
import type { Db } from '../db/client'
import { cookLog, pantryItems } from '../db/schema'
import { type AdjustResult, applyAdjustment } from './pantry'
import { loadRecipe } from './recipes'
import { iso, toPantryItem, upsertAutoLine } from './shared'

const FinishInput = z.object({
  recipeId: z.string(),
  servings: z.number().int().positive(),
  confirmed: z
    .array(z.object({ pantryItemId: z.string(), amount: z.number().min(0), clientId: z.string() }))
    .default([]),
  levelChanges: z
    .array(z.object({ pantryItemId: z.string(), level: Level, clientId: z.string() }))
    .default([]),
})
export type FinishInput = z.input<typeof FinishInput>

const toEntry = (r: typeof cookLog.$inferSelect): CookLogEntry => ({
  id: r.id,
  recipeId: r.recipeId,
  title: r.title,
  servings: r.servings,
  at: iso(r.at),
})

export function createCooksService(db: Db) {
  return {
    /**
     * Finish a cook in ONE transaction: log entry, one `cooked` adjustment per
     * confirmed line (capped at stock), level changes, and shopping lines for the
     * items this cook drew down to par.
     */
    async finish(
      raw: FinishInput,
    ): Promise<{ cook: CookLogEntry; adjustments: AdjustResult[]; restock: RestockLine[] }> {
      const input = FinishInput.parse(raw)
      return db.transaction(async (t) => {
        const tx = t as unknown as Db
        const recipe = await loadRecipe(tx, input.recipeId)
        if (!recipe) throw new Error(`Recipe not found: ${input.recipeId}`)
        const itemRows = await tx.select().from(pantryItems).where(isNull(pantryItems.archivedAt))
        const items = itemRows.map(toPantryItem)
        const plan = buildWithdrawalPlan(recipe, items, input.servings)

        const [log] = await tx
          .insert(cookLog)
          .values({ recipeId: recipe.id, title: recipe.title, servings: input.servings })
          .returning()
        const cook = toEntry(log!)

        const adjustments: AdjustResult[] = []
        const applied: { pantryItemId: string; amount: number }[] = []
        for (const c of input.confirmed) {
          const res = await applyAdjustment(
            tx,
            {
              pantryItemId: c.pantryItemId,
              clientId: c.clientId,
              reason: 'cooked',
              source: 'ui',
              delta: -c.amount,
            },
            { cookLogId: cook.id },
          )
          adjustments.push(res)
          if (!res.duplicate) applied.push({ pantryItemId: c.pantryItemId, amount: -res.adjustment.delta })
        }
        for (const l of input.levelChanges) {
          adjustments.push(
            await applyAdjustment(
              tx,
              {
                pantryItemId: l.pantryItemId,
                clientId: l.clientId,
                reason: 'used',
                source: 'ui',
                level: l.level,
              },
              { cookLogId: cook.id },
            ),
          )
        }

        const restock = restockLines(plan, applied, items)
        for (const r of restock) {
          await upsertAutoLine(tx, { id: r.pantryItemId, name: r.name }, r.note)
        }
        return { cook, adjustments, restock }
      })
    },

    async list(opts: { since?: Date | string; limit?: number } = {}): Promise<CookLogEntry[]> {
      const since = opts.since ? new Date(opts.since) : null
      const rows = await db
        .select()
        .from(cookLog)
        .where(since ? gte(cookLog.at, since) : undefined)
        .orderBy(desc(cookLog.at), desc(cookLog.id))
        .limit(opts.limit ?? 50)
      return rows.map(toEntry)
    },
  }
}
export type CooksService = ReturnType<typeof createCooksService>
