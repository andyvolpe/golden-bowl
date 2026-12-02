import { asc, eq, inArray } from 'drizzle-orm'
import { type ShoppingLine, ShoppingLineInput, slugify } from '@core/index'
import type { Db } from '../db/client'
import { pantryItems, shoppingList } from '../db/schema'
import { applyAdjustment, type AdjustResult } from './pantry'
import { BadRequest, NotFound } from './errors'
import { toShoppingLine } from './shared'

export function createShoppingService(db: Db) {
  return {
    /** Open lines by default, oldest first. */
    async get(opts: { includeDone?: boolean } = {}): Promise<ShoppingLine[]> {
      const q = db.select().from(shoppingList)
      const rows = await (opts.includeDone ? q : q.where(eq(shoppingList.done, false))).orderBy(
        asc(shoppingList.addedAt),
        asc(shoppingList.id),
      )
      return rows.map(toShoppingLine)
    },

    /** Upsert by slug of the name. Quantities merge when both are present and the unit matches. */
    async add(lines: ShoppingLineInput[]): Promise<ShoppingLine[]> {
      const parsed = lines.map((l) => ShoppingLineInput.parse(l))
      return db.transaction(async (t) => {
        const tx = t as unknown as Db
        const out: ShoppingLine[] = []
        for (const l of parsed) {
          const id = slugify(l.name)
          const unit = l.unit ?? ''
          const [existing] = await tx.select().from(shoppingList).where(eq(shoppingList.id, id))
          if (!existing) {
            const [row] = await tx
              .insert(shoppingList)
              .values({
                id,
                name: l.name,
                qty: l.qty ?? null,
                unit,
                note: l.note ?? null,
                pantryItemId: l.pantryItemId ?? null,
              })
              .returning()
            out.push(toShoppingLine(row!))
            continue
          }
          let qty = existing.qty
          let eunit = existing.unit
          let note = l.note ?? existing.note
          if (existing.done) {
            qty = l.qty ?? null
            eunit = unit
          } else if (l.qty != null) {
            if (existing.qty == null) {
              qty = l.qty
              eunit = unit
            } else if (existing.unit === unit) {
              qty = existing.qty + l.qty
            } else {
              const extra = `+ ${l.qty} ${unit}`.trim()
              note = note ? `${note}; ${extra}` : extra
            }
          }
          const [row] = await tx
            .update(shoppingList)
            .set({
              qty,
              unit: eunit,
              note,
              pantryItemId: l.pantryItemId ?? existing.pantryItemId,
              done: false,
              // An owner or Claude adding the line claims it.
              autoAdded: false,
              ...(existing.done ? { addedAt: new Date() } : {}),
            })
            .where(eq(shoppingList.id, id))
            .returning()
          out.push(toShoppingLine(row!))
        }
        return out
      })
    },

    /** Mark bought; with restock and a linked item, write a `restocked` adjustment of one package. */
    async markBought(
      id: string,
      opts: { restock?: boolean; clientId?: string } = {},
    ): Promise<{ line: ShoppingLine; adjustment: AdjustResult | null }> {
      return db.transaction(async (t) => {
        const tx = t as unknown as Db
        const [existing] = await tx.select().from(shoppingList).where(eq(shoppingList.id, id))
        if (!existing) throw new NotFound(`Shopping line not found: ${id}`)
        const [line] = await tx
          .update(shoppingList)
          .set({ done: true })
          .where(eq(shoppingList.id, id))
          .returning()

        let adjustment: AdjustResult | null = null
        if (opts.restock && existing.pantryItemId) {
          const [item] = await tx.select().from(pantryItems).where(eq(pantryItems.id, existing.pantryItemId))
          if (item) {
            if (!opts.clientId) throw new BadRequest('clientId is required when restock is true')
            const base = {
              pantryItemId: item.id,
              clientId: opts.clientId,
              reason: 'restocked' as const,
              source: 'ui' as const,
            }
            if (item.trackingMode === 'level') {
              adjustment = await applyAdjustment(tx, { ...base, level: 'full', note: 'restocked, set to full' })
            } else {
              if (item.packageContains == null) {
                throw new BadRequest(`No package size known for ${item.name}. Set one on the item first.`)
              }
              adjustment = await applyAdjustment(tx, {
                ...base,
                delta: item.packageContains,
                note: `restocked 1 ${item.packageUnit ?? 'package'} = ${item.packageContains} ${item.unit}`.trim(),
              })
            }
          }
        }
        return { line: toShoppingLine(line!), adjustment }
      })
    },

    /** Delete bought lines, or exactly the given ids. Returns the count removed. */
    async clear(ids?: string[]): Promise<number> {
      const rows = ids
        ? await db.delete(shoppingList).where(inArray(shoppingList.id, ids)).returning({ id: shoppingList.id })
        : await db.delete(shoppingList).where(eq(shoppingList.done, true)).returning({ id: shoppingList.id })
      return rows.length
    },
  }
}
export type ShoppingService = ReturnType<typeof createShoppingService>
