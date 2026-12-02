import { desc, eq, gte, isNull } from 'drizzle-orm'
import { z } from 'zod'
import {
  type CookLogEntry,
  Level,
  type RestockLine,
  buildWithdrawalPlan,
  restockLines,
} from '@core/index'
import type { Db } from '../db/client'
import { cookLog, pantryAdjustments, pantryItems } from '../db/schema'
import { BadRequest, NotFound } from './errors'
import { type AdjustResult, applyAdjustment } from './pantry'
import { loadRecipe } from './recipes'
import { iso, toAdjustment, toPantryItem } from './shared'

const FinishInput = z.object({
  /** Client-generated, unique per cook: finishing twice with it records one cook. */
  clientId: z.string().min(1),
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

        // Replay: same client id returns the recorded cook and writes nothing.
        const [prior] = await tx.select().from(cookLog).where(eq(cookLog.clientId, input.clientId))
        if (prior) {
          const rows = await tx
            .select()
            .from(pantryAdjustments)
            .where(eq(pantryAdjustments.cookLogId, prior.id))
            .orderBy(pantryAdjustments.id)
          const adjustments: AdjustResult[] = []
          for (const r of rows) {
            const [it] = await tx.select().from(pantryItems).where(eq(pantryItems.id, r.pantryItemId))
            adjustments.push({ item: toPantryItem(it!), adjustment: toAdjustment(r), duplicate: true })
          }
          return { cook: toEntry(prior), adjustments, restock: [] }
        }

        const recipe = await loadRecipe(tx, input.recipeId)
        if (!recipe) throw new NotFound(`Recipe not found: ${input.recipeId}`)
        const itemRows = await tx.select().from(pantryItems).where(isNull(pantryItems.archivedAt))
        const items = itemRows.map(toPantryItem)
        const plan = buildWithdrawalPlan(recipe, items, input.servings)

        // The client confirms against the plan; it never widens it.
        const planned = new Map(plan.lines.map((l) => [l.pantryItemId, l]))
        for (const c of input.confirmed) {
          if (!planned.has(c.pantryItemId)) {
            throw new BadRequest(`${c.pantryItemId} is not a quantity line of this cook's plan`)
          }
        }
        const levelIds = new Set(plan.levelLines.map((l) => l.pantryItemId))
        for (const l of input.levelChanges) {
          if (!levelIds.has(l.pantryItemId)) {
            throw new BadRequest(`${l.pantryItemId} is not a level line of this cook's plan`)
          }
        }

        const [log] = await tx
          .insert(cookLog)
          .values({
            recipeId: recipe.id,
            title: recipe.title,
            servings: input.servings,
            clientId: input.clientId,
          })
          .returning()
        const cook = toEntry(log!)

        const adjustments: AdjustResult[] = []
        const applied: { pantryItemId: string; amount: number }[] = []
        for (const c of input.confirmed) {
          const amount = Math.min(c.amount, planned.get(c.pantryItemId)!.inStock)
          if (amount <= 0) continue
          // applyAdjustment writes the Running low shopping line when this draws the item to par.
          const res = await applyAdjustment(
            tx,
            {
              pantryItemId: c.pantryItemId,
              clientId: c.clientId,
              reason: 'cooked',
              source: 'ui',
              delta: -amount,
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

        return { cook, adjustments, restock: restockLines(plan, applied, items) }
      })
    },

    async list(opts: { since?: Date | string; limit?: number } = {}): Promise<CookLogEntry[]> {
      const since = opts.since ? new Date(opts.since) : null
      if (since && Number.isNaN(since.getTime())) throw new BadRequest(`Invalid since date: ${String(opts.since)}`)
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
