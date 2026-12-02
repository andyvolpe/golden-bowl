import { and, desc, eq, isNull } from 'drizzle-orm'
import { z } from 'zod'
import {
  AdjustInput,
  type Adjustment,
  PantryCategory,
  PantryItemInput,
  type PantryItem,
  Source,
  TrackingMode,
  fmtQty,
  lookupPackage,
  packageDefaultsFor,
  qtyFromLevel,
  slugify,
  status,
} from '@core/index'
import type { Db } from '../db/client'
import { pantryAdjustments, pantryItems } from '../db/schema'
import {
  removeAutoLine,
  round6,
  toAdjustment,
  toPantryItem,
  upsertAutoLine,
} from './shared'

const LEVEL_PAR = 0.25

const AddInput = PantryItemInput.omit({ trackingMode: true }).extend({
  trackingMode: TrackingMode.optional(),
  clientId: z.string().min(1),
  source: Source,
})
export type PantryAddInput = z.input<typeof AddInput>

export type AdjustResult = {
  item: PantryItem
  adjustment: Adjustment
  /** True when the client id was already in the ledger and nothing was written. */
  duplicate: boolean
}

export type ListOptions = {
  category?: PantryCategory
  lowOnly?: boolean
  query?: string
  includeArchived?: boolean
}

async function lockItem(tx: Db, id: string) {
  const [row] = await tx.select().from(pantryItems).where(eq(pantryItems.id, id)).for('update')
  if (!row) throw new Error(`Pantry item not found: ${id}`)
  return row
}

/**
 * Apply one adjustment inside the caller's transaction: item update, ledger row,
 * shopping side effects. Idempotent on client id. Shared by adjust, cooks.finish,
 * and shopping.markBought.
 */
export async function applyAdjustment(
  tx: Db,
  raw: AdjustInput,
  opts: { cookLogId?: number | null } = {},
): Promise<AdjustResult> {
  const input = AdjustInput.parse(raw)

  const [prior] = await tx
    .select()
    .from(pantryAdjustments)
    .where(eq(pantryAdjustments.clientId, input.clientId))
  if (prior) {
    const [it] = await tx.select().from(pantryItems).where(eq(pantryItems.id, prior.pantryItemId))
    return { item: toPantryItem(it!), adjustment: toAdjustment(prior), duplicate: true }
  }

  const row = await lockItem(tx, input.pantryItemId)
  const current = row.qty

  let delta: number
  if (input.delta !== undefined) delta = input.delta
  else if (input.qty !== undefined) delta = input.qty - current
  else {
    if (row.trackingMode !== 'level') {
      throw new Error(`${row.name} is tracked by quantity, not level`)
    }
    delta = qtyFromLevel(input.level!) - current
  }

  const notes: string[] = input.note ? [input.note] : []
  if (current + delta < 0) {
    delta = -current
    notes.push('capped at stock')
  }
  delta = round6(delta)
  const newQty = round6(current + delta)

  const [updated] = await tx
    .update(pantryItems)
    .set({ qty: newQty, updatedAt: new Date() })
    .where(eq(pantryItems.id, row.id))
    .returning()
  const [adj] = await tx
    .insert(pantryAdjustments)
    .values({
      pantryItemId: row.id,
      delta,
      unit: row.unit,
      reason: input.reason,
      source: input.source,
      note: notes.length ? notes.join('; ') : null,
      cookLogId: opts.cookLogId ?? null,
      clientId: input.clientId,
    })
    .returning()

  // Shopping side effects, same transaction.
  const isLevel = row.trackingMode === 'level'
  const fromUserOrClaude = input.source === 'ui' || input.source === 'mcp'
  if (isLevel) {
    if (newQty <= LEVEL_PAR && delta !== 0 && input.reason !== 'initial') {
      await upsertAutoLine(tx, row, 'Running low')
    } else if (newQty >= 0.5) {
      await removeAutoLine(tx, row.id)
    }
  } else if (
    newQty <= row.par &&
    delta < 0 &&
    fromUserOrClaude &&
    (input.reason === 'correction' || input.reason === 'used')
  ) {
    await upsertAutoLine(
      tx,
      row,
      `Running low, ${fmtQty(newQty, row.unit)} left, par ${fmtQty(row.par, row.unit)}`,
    )
  }

  return { item: toPantryItem(updated!), adjustment: toAdjustment(adj!), duplicate: false }
}

export function createPantryService(db: Db) {
  return {
    async list(opts: ListOptions = {}): Promise<PantryItem[]> {
      const conds = []
      if (opts.category) conds.push(eq(pantryItems.category, opts.category))
      if (!opts.includeArchived) conds.push(isNull(pantryItems.archivedAt))
      const rows = await db
        .select()
        .from(pantryItems)
        .where(conds.length ? and(...conds) : undefined)
        .orderBy(pantryItems.name)
      let items = rows.map(toPantryItem)
      if (opts.lowOnly) {
        items = items.filter((i) => {
          const s = status(i)
          return s === 'low' || s === 'out'
        })
      }
      if (opts.query) {
        const q = opts.query.toLowerCase()
        items = items.filter(
          (i) => i.name.toLowerCase().includes(q) || i.tags.some((t) => t.toLowerCase().includes(q)),
        )
      }
      return items
    },

    async get(id: string): Promise<PantryItem | null> {
      const [row] = await db.select().from(pantryItems).where(eq(pantryItems.id, id))
      return row ? toPantryItem(row) : null
    },

    /**
     * Add a pantry item and its `initial` adjustment in one transaction. Resolves
     * tracking mode and package defaults, recording any assumption in the note.
     */
    async add(raw: PantryAddInput): Promise<AdjustResult> {
      const input = AddInput.parse(raw)
      const id = input.id || slugify(input.name)

      return db.transaction(async (tx) => {
        const [prior] = await tx
          .select()
          .from(pantryAdjustments)
          .where(eq(pantryAdjustments.clientId, input.clientId))
        if (prior) {
          const [it] = await tx.select().from(pantryItems).where(eq(pantryItems.id, prior.pantryItemId))
          return { item: toPantryItem(it!), adjustment: toAdjustment(prior), duplicate: true }
        }
        const [exists] = await tx.select({ id: pantryItems.id }).from(pantryItems).where(eq(pantryItems.id, id))
        if (exists) throw new Error(`Pantry item already exists: ${id}`)

        const trackingMode = input.trackingMode ?? packageDefaultsFor(input.category).trackingMode

        let packageUnit = input.packageUnit
        let packageContains = input.packageContains
        let assumed = false
        if (packageUnit == null || packageContains == null) {
          const pkg = lookupPackage(input.name, input.category, input.unit)
          if (pkg) {
            packageUnit = pkg.unit
            packageContains = pkg.contains
            assumed = true
          }
        }

        let unit = input.unit
        let qty = input.qty
        let par = input.par
        if (trackingMode === 'level') {
          // The package is the base unit, with contents of one.
          unit = packageUnit ?? input.unit
          packageUnit = packageUnit ?? (input.unit || null)
          packageContains = 1
          qty = qtyFromLevel(input.level ?? 'full')
          par = LEVEL_PAR
        } else if (input.packagesOnHand != null) {
          if (packageContains == null) {
            throw new Error('packagesOnHand needs a package size; none is known for this item')
          }
          qty = round6(input.packagesOnHand * packageContains)
        }

        const note =
          assumed && trackingMode !== 'level' && packageUnit && packageContains != null
            ? `assumed ${packageContains} ${unit} ${packageUnit}`
            : assumed && packageUnit
              ? `assumed ${packageUnit}`
              : null

        const [item] = await tx
          .insert(pantryItems)
          .values({
            id,
            name: input.name,
            qty,
            unit,
            par,
            category: input.category,
            location: input.location,
            tags: input.tags,
            trackingMode,
            packageUnit: packageUnit ?? null,
            packageContains: packageContains ?? null,
          })
          .returning()
        const [adj] = await tx
          .insert(pantryAdjustments)
          .values({
            pantryItemId: id,
            delta: qty,
            unit,
            reason: 'initial',
            source: input.source,
            note,
            clientId: input.clientId,
          })
          .returning()
        return { item: toPantryItem(item!), adjustment: toAdjustment(adj!), duplicate: false }
      })
    },

    /** Change a quantity. One transaction, idempotent on client id. */
    async adjust(input: AdjustInput): Promise<AdjustResult> {
      return db.transaction((tx) => applyAdjustment(tx as unknown as Db, input))
    },

    /** Archive hides the item from list; the ledger is kept. */
    async archive(id: string): Promise<PantryItem> {
      const [row] = await db
        .update(pantryItems)
        .set({ archivedAt: new Date(), updatedAt: new Date() })
        .where(eq(pantryItems.id, id))
        .returning()
      if (!row) throw new Error(`Pantry item not found: ${id}`)
      return toPantryItem(row)
    },

    async history(id: string, limit = 50): Promise<Adjustment[]> {
      const rows = await db
        .select()
        .from(pantryAdjustments)
        .where(eq(pantryAdjustments.pantryItemId, id))
        .orderBy(desc(pantryAdjustments.at), desc(pantryAdjustments.id))
        .limit(limit)
      return rows.map(toAdjustment)
    },
  }
}
export type PantryService = ReturnType<typeof createPantryService>
