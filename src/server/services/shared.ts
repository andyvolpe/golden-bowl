import { and, eq } from 'drizzle-orm'
import type { Adjustment, PantryItem, ShoppingLine } from '@core/index'
import { slugify } from '@core/index'
import type { Db } from '../db/client'
import { pantryAdjustments, pantryItems, shoppingList } from '../db/schema'

export type PantryRow = typeof pantryItems.$inferSelect
export type AdjustmentRow = typeof pantryAdjustments.$inferSelect
export type ShoppingRow = typeof shoppingList.$inferSelect

export const iso = (d: Date): string => d.toISOString()

/** Round away float dust from numeric arithmetic. */
export const round6 = (n: number): number => Math.round(n * 1e6) / 1e6

export function toPantryItem(r: PantryRow): PantryItem {
  return {
    id: r.id,
    name: r.name,
    qty: r.qty,
    unit: r.unit,
    par: r.par,
    category: r.category as PantryItem['category'],
    location: r.location as PantryItem['location'],
    tags: r.tags,
    trackingMode: r.trackingMode as PantryItem['trackingMode'],
    packageUnit: r.packageUnit,
    packageContains: r.packageContains,
    archivedAt: r.archivedAt ? iso(r.archivedAt) : null,
    updatedAt: iso(r.updatedAt),
  }
}

export function toAdjustment(r: AdjustmentRow): Adjustment {
  return {
    id: r.id,
    pantryItemId: r.pantryItemId,
    delta: r.delta,
    unit: r.unit,
    reason: r.reason as Adjustment['reason'],
    source: r.source as Adjustment['source'],
    note: r.note,
    cookLogId: r.cookLogId,
    clientId: r.clientId,
    at: iso(r.at),
  }
}

export function toShoppingLine(r: ShoppingRow): ShoppingLine {
  return {
    id: r.id,
    name: r.name,
    qty: r.qty,
    unit: r.unit,
    note: r.note,
    pantryItemId: r.pantryItemId,
    status: r.status as ShoppingLine['status'],
    orderUrl: r.orderUrl,
    ...(r.orderedAt ? { orderedAt: iso(r.orderedAt) } : {}),
    autoAdded: r.autoAdded,
    source: r.source as ShoppingLine['source'],
    addedAt: iso(r.addedAt),
    updatedAt: iso(r.updatedAt),
  }
}

/**
 * Add an auto_added shopping line for a pantry item, or leave an existing open
 * line alone. A bought line with the same slug is reopened.
 */
export async function upsertAutoLine(
  tx: Db,
  item: { id: string; name: string },
  note: string,
): Promise<void> {
  const id = slugify(item.name)
  const [existing] = await tx.select().from(shoppingList).where(eq(shoppingList.id, id))
  if (!existing) {
    await tx.insert(shoppingList).values({
      id,
      name: item.name,
      qty: null,
      unit: '',
      note,
      pantryItemId: item.id,
      status: 'open',
      autoAdded: true,
      source: 'ui',
    })
  } else if (existing.status === 'bought') {
    await tx
      .update(shoppingList)
      .set({ status: 'open', orderUrl: null, orderedAt: null, source: 'ui', updatedAt: new Date(), autoAdded: true, note, pantryItemId: item.id, qty: null, unit: '', addedAt: new Date() })
      .where(eq(shoppingList.id, id))
  }
}

/** Delete an open auto_added line created for this pantry item. */
export async function removeAutoLine(tx: Db, pantryItemId: string): Promise<void> {
  await tx
    .delete(shoppingList)
    .where(
      and(
        eq(shoppingList.pantryItemId, pantryItemId),
        eq(shoppingList.autoAdded, true),
        eq(shoppingList.status, 'open'),
      ),
    )
}
