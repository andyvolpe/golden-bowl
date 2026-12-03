import { asc, eq, inArray, ne } from 'drizzle-orm'
import {
  type Level,
  type PutAwayPlan,
  type ShoppingLine,
  ShoppingLineInput,
  type Source,
  fmtQty,
  isCountUnit,
  pluralUnit,
  putAwayPlan,
  slugify,
} from '@core/index'
import type { Db } from '../db/client'
import { pantryItems, shoppingList } from '../db/schema'
import { applyAdjustment, type AdjustResult } from './pantry'
import { BadRequest, Conflict, NotFound } from './errors'
import { toPantryItem, toShoppingLine } from './shared'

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
    /** Every line not yet bought (open, ordered, delivered) by default, oldest first. */
    async get(opts: { includeBought?: boolean } = {}): Promise<ShoppingLine[]> {
      const q = db.select().from(shoppingList)
      const rows = await (opts.includeBought ? q : q.where(ne(shoppingList.status, 'bought'))).orderBy(
        asc(shoppingList.addedAt),
        asc(shoppingList.id),
      )
      return rows.map(toShoppingLine)
    },

    /**
     * One line per pantry item. A line with a pantryItemId takes the item's name and merges into
     * the line already linked to that item, else into the line with the same slug. Quantities in
     * the same unit add; with `replace` the larger wins (a computed need replaces itself). Notes
     * join with "; " and never repeat. A bought line reopens; an ordered or delivered line is a
     * Conflict, so the list never doubles what is already on its way.
     */
    async add(lines: ShoppingLineInput[], opts: { source?: Source } = {}): Promise<ShoppingLine[]> {
      const source = opts.source ?? 'ui'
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
                  .orderBy(asc(shoppingList.addedAt))
              ).sort((x, y) => Number(x.status === 'bought') - Number(y.status === 'bought'))[0]
            : undefined
          if (!existing) {
            ;[existing] = await tx.select().from(shoppingList).where(eq(shoppingList.id, slugify(name)))
          }

          if (existing?.status === 'ordered') {
            throw new Conflict(`Line is ordered: ${existing.name}. Mark it delivered and put it away first.`)
          }
          if (existing?.status === 'delivered') {
            throw new Conflict(`Line is delivered: ${existing.name}. Put it away first.`)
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
                source,
              })
              .returning()
            out.push(toShoppingLine(row!))
            continue
          }

          let qty = existing.qty
          let eunit = existing.unit
          const reopened = existing.status === 'bought'
          let note = reopened ? (l.note ?? existing.note) : joinNotes(existing.note, l.note)
          if (reopened) {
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
              status: 'open',
              source,
              updatedAt: new Date(),
              // An owner or Claude adding the line claims it.
              autoAdded: false,
              ...(reopened ? { addedAt: new Date(), orderUrl: null, orderedAt: null } : {}),
            })
            .where(eq(shoppingList.id, existing.id))
            .returning()
          out.push(toShoppingLine(row!))
        }
        return out
      })
    },

    /**
     * Move lines forward in the loop, in one transaction. `ordered` is allowed from open and stores
     * the cart link and the time; `delivered` from open or ordered and keeps the link. Anything
     * else is a Conflict naming the line and its status.
     */
    async mark(
      ids: string[],
      status: 'ordered' | 'delivered',
      opts: { url?: string | null; source?: Source } = {},
    ): Promise<ShoppingLine[]> {
      if (ids.length === 0) throw new BadRequest('ids must name at least one line')
      const unique = [...new Set(ids)]
      return db.transaction(async (t) => {
        const tx = t as unknown as Db
        const out: ShoppingLine[] = []
        for (const id of unique) {
          const [line] = await tx.select().from(shoppingList).where(eq(shoppingList.id, id))
          if (!line) throw new NotFound(`Shopping line not found: ${id}`)
          const allowed = status === 'ordered' ? ['open'] : ['open', 'ordered']
          if (!allowed.includes(line.status)) {
            throw new Conflict(`Cannot mark ${line.name} ${status}: it is ${line.status}.`)
          }
          const now = new Date()
          const [row] = await tx
            .update(shoppingList)
            .set({
              status,
              source: opts.source ?? 'ui',
              updatedAt: now,
              ...(status === 'ordered' ? { orderUrl: opts.url ?? null, orderedAt: now } : {}),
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
      opts: { restock?: boolean; clientId?: string; source?: Source } = {},
    ): Promise<{ line: ShoppingLine; adjustment: AdjustResult | null }> {
      return db.transaction(async (t) => {
        const tx = t as unknown as Db
        const [existing] = await tx.select().from(shoppingList).where(eq(shoppingList.id, id))
        if (!existing) throw new NotFound(`Shopping line not found: ${id}`)
        const [line] = await tx
          .update(shoppingList)
          .set({ status: 'bought', source: opts.source ?? 'ui', updatedAt: new Date() })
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

    /** The proposed restock for every delivered line, for the owner to confirm. */
    async putAwayPlan(): Promise<PutAwayPlan> {
      const rows = await db.select().from(shoppingList).where(eq(shoppingList.status, 'delivered')).orderBy(asc(shoppingList.addedAt), asc(shoppingList.id))
      const itemIds = [...new Set(rows.flatMap((r) => (r.pantryItemId ? [r.pantryItemId] : [])))]
      const items = itemIds.length ? await db.select().from(pantryItems).where(inArray(pantryItems.id, itemIds)) : []
      return putAwayPlan(rows.map(toShoppingLine), items.map(toPantryItem))
    },

    /**
     * Put away the delivered lines, in one transaction: a `restocked` adjustment for each confirmed
     * quantity line (in the item's unit) and each level item set to its level (default full), then
     * every delivered line becomes bought, ticked or not, since the bags are put away. Any refused
     * line rolls the whole thing back.
     */
    async putAway(input: {
      confirmed: { lineId: string; pantryItemId: string; amount: number; clientId: string }[]
      levels: { lineId: string; pantryItemId: string; level?: Level; clientId: string }[]
      source?: Source
    }): Promise<{ adjustments: AdjustResult[]; lines: ShoppingLine[] }> {
      const source = input.source ?? 'ui'
      return db.transaction(async (t) => {
        const tx = t as unknown as Db
        const delivered = await tx.select().from(shoppingList).where(eq(shoppingList.status, 'delivered'))
        const linked = new Set(delivered.flatMap((r) => (r.pantryItemId ? [r.pantryItemId] : [])))
        const adjustments: AdjustResult[] = []

        for (const c of input.confirmed) {
          if (!linked.has(c.pantryItemId)) {
            throw new BadRequest(`${c.pantryItemId} is not on a delivered line`)
          }
          const [item] = await tx.select().from(pantryItems).where(eq(pantryItems.id, c.pantryItemId))
          if (!item) throw new NotFound(`Pantry item not found: ${c.pantryItemId}`)
          if (item.trackingMode === 'level') throw new BadRequest(`${item.name} is tracked by level, not quantity`)
          if (!(c.amount >= 0)) throw new BadRequest(`Amount for ${item.name} must not be negative`)
          if (isCountUnit(item.unit) && Math.abs(c.amount - Math.round(c.amount)) > 1e-9) {
            throw new BadRequest(`${item.name} is counted whole, not ${c.amount}`)
          }
          if (c.amount === 0) continue
          let note = 'put away from the list'
          if (item.packageUnit && item.packageContains && c.amount % item.packageContains === 0) {
            const n = c.amount / item.packageContains
            note += `: ${n} ${pluralUnit(item.packageUnit, n)} = ${fmtQty(c.amount, item.unit)}`
          }
          adjustments.push(
            await applyAdjustment(tx, {
              pantryItemId: c.pantryItemId,
              clientId: c.clientId,
              reason: 'restocked',
              source,
              delta: c.amount,
              note,
            }),
          )
        }

        for (const l of input.levels) {
          if (!linked.has(l.pantryItemId)) {
            throw new BadRequest(`${l.pantryItemId} is not on a delivered line`)
          }
          adjustments.push(
            await applyAdjustment(tx, {
              pantryItemId: l.pantryItemId,
              clientId: l.clientId,
              reason: 'restocked',
              source,
              level: l.level ?? 'full',
              note: 'put away from the list',
            }),
          )
        }

        const rows = await tx
          .update(shoppingList)
          .set({ status: 'bought', source, updatedAt: new Date() })
          .where(eq(shoppingList.status, 'delivered'))
          .returning()
        return { adjustments, lines: rows.map(toShoppingLine) }
      })
    },

    /** Delete bought lines, or exactly the given ids. Returns the count removed. */
    async clear(ids?: string[]): Promise<number> {
      const rows = ids
        ? await db.delete(shoppingList).where(inArray(shoppingList.id, ids)).returning({ id: shoppingList.id })
        : await db.delete(shoppingList).where(eq(shoppingList.status, 'bought')).returning({ id: shoppingList.id })
      return rows.length
    },
  }
}
export type ShoppingService = ReturnType<typeof createShoppingService>
