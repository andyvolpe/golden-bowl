import { asc, eq, inArray } from 'drizzle-orm'
import { type ShoppingLine, ShoppingLineInput, slugify } from '@core/index'
import type { Db } from '../db/client'
import { pantryItems, shoppingList } from '../db/schema'
import { applyAdjustment, type AdjustResult } from './pantry'
import { BadRequest, NotFound } from './errors'
import { toShoppingLine } from './shared'

/** Join two notes with "; ", skipping an empty one and a part the first already carries. */
function joinNotes(a: string | null | undefined, b: string | null | undefined): string | null {
  const parts = (a ?? '').split('; ').map((s) => s.trim()).filter(Boolean)
  for (const p of (b ?? '').split('; ').map((s) => s.trim()).filter(Boolean)) {
    if (!parts.includes(p)) parts.push(p)
  }
  return parts.length ? parts.join('; ') : null
}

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

    /**
     * One line per pantry item. A line with a pantryItemId takes the item's name and merges into
     * the line already linked to that item, else into the line with the same slug. Quantities in
     * the same unit add; with `replace` the larger wins (a computed need replaces itself). Notes
     * join with "; " and never repeat.
     */
    async add(lines: ShoppingLineInput[]): Promise<ShoppingLine[]> {
      const parsed = lines.map((l) => ShoppingLineInput.parse(l))
      return db.transaction(async (t) => {
        const tx = t as unknown as Db
        const out: ShoppingLine[] = []
        for (const l of parsed) {
          const unit = l.unit ?? ''
          const pantryItemId = l.pantryItemId ?? null
          let name = l.name
          if (pantryItemId) {
            const [item] = await tx.select().from(pantryItems).where(eq(pantryItems.id, pantryItemId))
            if (!item) throw new NotFound(`Pantry item not found: ${pantryItemId}`)
            name = item.name
          }

          // An open line linked to the item first, then any line with the same slug.
          let existing = pantryItemId
            ? (
                await tx
                  .select()
                  .from(shoppingList)
                  .where(eq(shoppingList.pantryItemId, pantryItemId))
                  .orderBy(asc(shoppingList.done), asc(shoppingList.addedAt))
                  .limit(1)
              )[0]
            : undefined
          if (!existing) {
            ;[existing] = await tx.select().from(shoppingList).where(eq(shoppingList.id, slugify(name)))
          }

          if (!existing) {
            const [row] = await tx
              .insert(shoppingList)
              .values({
                id: slugify(name),
                name,
                qty: l.qty ?? null,
                unit,
                note: l.note ?? null,
                pantryItemId,
              })
              .returning()
            out.push(toShoppingLine(row!))
            continue
          }

          let qty = existing.qty
          let eunit = existing.unit
          let note = existing.done ? (l.note ?? existing.note) : joinNotes(existing.note, l.note)
          if (existing.done) {
            qty = l.qty ?? null
            eunit = unit
          } else if (l.qty != null) {
            if (existing.qty == null) {
              qty = l.qty
              eunit = unit
            } else if (existing.unit === unit) {
              qty = l.replace ? Math.max(existing.qty, l.qty) : existing.qty + l.qty
            } else {
              note = joinNotes(note, `+ ${l.qty} ${unit}`.trim())
            }
          }
          const [row] = await tx
            .update(shoppingList)
            .set({
              ...(pantryItemId ? { name } : {}),
              qty,
              unit: eunit,
              note,
              pantryItemId: pantryItemId ?? existing.pantryItemId,
              done: false,
              // An owner or Claude adding the line claims it.
              autoAdded: false,
              ...(existing.done ? { addedAt: new Date() } : {}),
            })
            .where(eq(shoppingList.id, existing.id))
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
