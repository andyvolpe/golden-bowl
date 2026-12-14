import { and, desc, eq, isNotNull, isNull } from 'drizzle-orm'
import { z } from 'zod'
import {
  AdjustInput,
  type Adjustment,
  LEVEL_PAR,
  PantryCategory,
  PantryItemInput,
  PantryItemPatch,
  PantryUnitChange,
  type PantryItem,
  Source,
  TrackingMode,
  assertWhole,
  family,
  findTypicalPackage,
  fmtQty,
  isCountUnit,
  levelFromQty,
  lookupPackage,
  packageDefaultsFor,
  qtyFromLevel,
  singularName,
  slugify,
  status,
} from '@core/index'
import type { Db } from '../db/client'
import { pantryAdjustments, pantryItems } from '../db/schema'
import { BadRequest, Conflict, NotFound } from './errors'
import {
  removeAutoLine,
  round6,
  toAdjustment,
  toPantryItem,
  upsertAutoLine,
} from './shared'

/** Core's whole-count rule as a BadRequest. */
function wholeOrBad(qty: number, unit: string, what: string): void {
  try {
    assertWhole(qty, unit)
  } catch {
    throw new BadRequest(`${what} would be ${qty} ${unit}`.trim() + ', but countable units are whole')
  }
}

/** A removed (archived) item takes no writes until it is restored. The glossary word is removed. */
const removedConflict = (name: string) =>
  new Conflict(`Pantry item is removed: ${name}. Restore it first (pantry_restore).`)

const AddInput = PantryItemInput.omit({ trackingMode: true }).extend({
  trackingMode: TrackingMode.optional(),
  clientId: z.string().min(1),
  source: Source,
})
export type PantryAddInput = z.input<typeof AddInput>

const UnitChangeInput = PantryUnitChange.extend({ source: Source })
export type PantryUnitChangeInput = z.input<typeof UnitChangeInput>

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
  if (!row) throw new NotFound(`Pantry item not found: ${id}`)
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
  if (row.archivedAt) throw removedConflict(row.name)
  const current = row.qty

  let delta: number
  if (input.delta !== undefined) delta = input.delta
  else if (input.qty !== undefined) delta = input.qty - current
  else {
    if (row.trackingMode !== 'level') {
      throw new BadRequest(`${row.name} is tracked by quantity, not level`)
    }
    delta = qtyFromLevel(input.level!) - current
  }

  const notes: string[] = input.note ? [input.note] : []
  if (current + delta < 0) {
    delta = -current
    notes.push('capped at stock')
  }
  const wasCapped = notes.includes('capped at stock')
  delta = round6(delta)
  const newQty = round6(current + delta)
  if (row.trackingMode !== 'level') {
    if (!wasCapped) wholeOrBad(delta, row.unit, `Change to ${row.name}`)
    wholeOrBad(newQty, row.unit, `${row.name}`)
  }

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

  // Shopping side effects, same transaction. Any drop that lands at or below par adds the
  // auto line, whatever the reason; a cook's restock lines dedupe against it by slug.
  const after = toPantryItem(updated!)
  const st = status(after)
  const isLevel = row.trackingMode === 'level'
  if (delta < 0 && (st === 'low' || st === 'out')) {
    await upsertAutoLine(
      tx,
      row,
      isLevel
        ? 'Running low'
        : `Running low, ${fmtQty(newQty, row.unit)} left, par ${fmtQty(row.par, row.unit)}`,
    )
  } else if ((isLevel && newQty >= 0.5) || (!isLevel && delta > 0 && st === 'have')) {
    // Back in stock: the line the app added on its own goes; a line the owner wrote stays.
    await removeAutoLine(tx, row.id)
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
      let id = input.id || slugify(input.name)

      return db.transaction(async (tx) => {
        const [prior] = await tx
          .select()
          .from(pantryAdjustments)
          .where(eq(pantryAdjustments.clientId, input.clientId))
        if (prior) {
          const [it] = await tx.select().from(pantryItems).where(eq(pantryItems.id, prior.pantryItemId))
          return { item: toPantryItem(it!), adjustment: toAdjustment(prior), duplicate: true }
        }
        let [exists] = await tx.select().from(pantryItems).where(eq(pantryItems.id, id))
        if (!exists && !input.id) {
          // "Carrots" typed again after "carrot" was removed means the same item, not a twin.
          const want = singularName(input.name)
          const gone = await tx.select().from(pantryItems).where(isNotNull(pantryItems.archivedAt))
          const twin = gone.find((r) => singularName(r.name) === want)
          if (twin) {
            id = twin.id
            exists = twin
          }
        }
        if (exists && !exists.archivedAt) throw new Conflict(`Pantry item already exists: ${id}`)
        // A removed item added again comes back with the new values: one correction row, not a twin.
        const removed = exists ?? null

        const defaults = packageDefaultsFor(input.category)
        const trackingMode =
          input.trackingMode ?? (input.level !== undefined ? 'level' : defaults.trackingMode)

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

        let roundedNote: string | null = null
        let unit = input.unit
        let qty = input.qty
        let par = input.par
        if (trackingMode === 'level') {
          // The package is the base unit. With none known, a measured input unit is not a package
          // name, so fall back to the category default (jar, else package).
          packageUnit =
            packageUnit ??
            (input.unit && family(input.unit) === 'count' ? input.unit : defaults.packageUnit)
          unit = packageUnit
          // contains is information about one package (ADR 0008); qty is in packages.
          packageContains = packageContains ?? null
          qty = qtyFromLevel(input.level ?? 'full')
          par = LEVEL_PAR
        } else if (input.packagesOnHand != null) {
          if (packageContains == null) {
            throw new BadRequest('packagesOnHand needs a package size; none is known for this item')
          }
          qty = round6(input.packagesOnHand * packageContains)
          if (isCountUnit(unit) && !Number.isInteger(qty)) {
            qty = Math.round(qty)
            roundedNote = `rounded to ${qty}`
          }
        }
        if (trackingMode !== 'level') wholeOrBad(qty, unit, `Quantity of ${input.name}`)

        const assumption =
          assumed && trackingMode !== 'level' && packageUnit && packageContains != null
            ? `assumed ${packageContains} ${unit} ${packageUnit}`
            : assumed && packageUnit
              ? `assumed ${packageUnit}`
              : null
        const readded = removed ? `re-added, was removed at ${fmtQty(removed.qty, removed.unit)}` : null
        const note = [readded, assumption, roundedNote].filter(Boolean).join('; ') || null

        const values = {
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
        }
        const [item] = removed
          ? await tx
              .update(pantryItems)
              .set({ ...values, archivedAt: null, updatedAt: new Date() })
              .where(eq(pantryItems.id, id))
              .returning()
          : await tx
              .insert(pantryItems)
              .values({ id, ...values })
              .returning()
        const [adj] = await tx
          .insert(pantryAdjustments)
          .values({
            pantryItemId: id,
            delta: removed && removed.unit === unit ? round6(qty - removed.qty) : qty,
            unit,
            reason: removed ? 'correction' : 'initial',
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

    /**
     * Edit item fields in one transaction. A tracking mode change carries the quantity across
     * and writes one `correction` adjustment for the delta; any other edit writes none.
     */
    async update(
      id: string,
      raw: PantryItemPatch,
      meta: { clientId: string; source: Source },
    ): Promise<PantryItem> {
      const patch = PantryItemPatch.parse(raw)
      const clientId = z.string().min(1).parse(meta.clientId)
      const source = Source.parse(meta.source)

      return db.transaction(async (tx) => {
        const [prior] = await tx
          .select()
          .from(pantryAdjustments)
          .where(eq(pantryAdjustments.clientId, clientId))
        if (prior) {
          const [it] = await tx.select().from(pantryItems).where(eq(pantryItems.id, prior.pantryItemId))
          return toPantryItem(it!)
        }

        const row = await lockItem(tx as unknown as Db, id)
        if (row.archivedAt) throw removedConflict(row.name)

        const set: Partial<typeof pantryItems.$inferInsert> = { updatedAt: new Date() }
        if (patch.name !== undefined) set.name = patch.name
        if (patch.par !== undefined) set.par = patch.par
        if (patch.category !== undefined) set.category = patch.category
        if (patch.location !== undefined) set.location = patch.location
        if (patch.tags !== undefined) set.tags = patch.tags
        if (patch.packageUnit !== undefined) set.packageUnit = patch.packageUnit
        if (patch.packageContains !== undefined) set.packageContains = patch.packageContains

        const packageUnit = patch.packageUnit !== undefined ? patch.packageUnit : row.packageUnit
        const packageContains =
          patch.packageContains !== undefined ? patch.packageContains : row.packageContains
        const name = patch.name ?? row.name
        const category = (patch.category ?? row.category) as PantryCategory

        let adjustment: { delta: number; unit: string; note: string } | null = null
        if (patch.trackingMode && patch.trackingMode !== row.trackingMode) {
          if (patch.trackingMode === 'level') {
            const oldDesc = `${fmtQty(row.qty, row.unit)}${row.unit ? '' : ' (count)'}`
            const packages =
              packageContains != null ? row.qty / packageContains : row.qty > 0 ? 1 : 0
            const newQty = qtyFromLevel(levelFromQty(packages))
            const unit = packageUnit ?? row.unit
            const size =
              packageUnit && packageContains != null
                ? `, 1 ${packageUnit} = ${packageContains} ${row.unit}`.replace(/ $/, '')
                : ''
            set.trackingMode = 'level'
            set.qty = newQty
            set.unit = unit
            set.par = LEVEL_PAR
            if (packageUnit == null) set.packageUnit = unit || null
            adjustment = {
              delta: round6(newQty - row.qty),
              unit,
              note: `switched to level tracking (was ${oldDesc}${size})`,
            }
          } else {
            const baseUnit = patch.unit ?? findTypicalPackage(name, category)?.baseUnit
            if (!baseUnit) {
              throw new BadRequest(
                `Cannot switch ${row.name} to quantity tracking without a unit; pass the unit one package is measured in (for example g or ml)`,
              )
            }
            let newQty = round6(row.qty * (packageContains ?? 1))
            const notes: string[] = []
            if (isCountUnit(baseUnit) && !Number.isInteger(newQty)) {
              newQty = Math.round(newQty)
              notes.push(`rounded to ${newQty}`)
            }
            const oldDesc = `${levelFromQty(row.qty)}${row.unit ? ` ${row.unit}` : ''}`
            const size =
              packageUnit && packageContains != null
                ? `, 1 ${packageUnit} = ${packageContains} ${baseUnit}`.replace(/ $/, '')
                : ''
            set.trackingMode = 'quantity'
            set.qty = newQty
            set.unit = baseUnit
            if (patch.par === undefined) set.par = 0
            adjustment = {
              delta: round6(newQty - row.qty),
              unit: baseUnit,
              note: [`switched to quantity tracking (was ${oldDesc}${size})`, ...notes].join('; '),
            }
          }
        }

        const [updated] = await tx
          .update(pantryItems)
          .set(set)
          .where(eq(pantryItems.id, id))
          .returning()
        if (adjustment) {
          await tx.insert(pantryAdjustments).values({
            pantryItemId: id,
            delta: adjustment.delta,
            unit: adjustment.unit,
            reason: 'correction',
            source,
            note: adjustment.note,
            clientId,
          })
        }
        return toPantryItem(updated!)
      })
    },

    /**
     * Change the unit a quantity-tracked item is held in, typing what is on hand now in the new
     * unit. One transaction: sets unit and qty, clears par and package (they were in the old unit),
     * and writes one `correction` in the new unit for the difference. Idempotent on client id.
     */
    async changeUnit(id: string, raw: PantryUnitChangeInput): Promise<PantryItem> {
      const input = UnitChangeInput.parse(raw)
      return db.transaction(async (t) => {
        const tx = t as unknown as Db
        const [prior] = await tx
          .select()
          .from(pantryAdjustments)
          .where(eq(pantryAdjustments.clientId, input.clientId))
        if (prior) {
          const [it] = await tx.select().from(pantryItems).where(eq(pantryItems.id, prior.pantryItemId))
          return toPantryItem(it!)
        }

        const row = await lockItem(tx, id)
        if (row.archivedAt) throw removedConflict(row.name)
        if (row.trackingMode === 'level') {
          throw new BadRequest(`${row.name} is tracked by level; its unit is its package, so there is no unit to change`)
        }
        wholeOrBad(input.qty, input.unit, `Quantity of ${row.name}`)

        const delta = round6(input.qty - row.qty)
        const note = `unit changed from ${row.unit || 'count'} to ${input.unit || 'count'} (was ${fmtQty(row.qty, row.unit)})`
        const [updated] = await tx
          .update(pantryItems)
          .set({
            unit: input.unit,
            qty: input.qty,
            par: 0,
            packageUnit: null,
            packageContains: null,
            updatedAt: new Date(),
          })
          .where(eq(pantryItems.id, id))
          .returning()
        await tx.insert(pantryAdjustments).values({
          pantryItemId: id,
          delta,
          unit: input.unit,
          reason: 'correction',
          source: input.source,
          note,
          clientId: input.clientId,
        })
        return toPantryItem(updated!)
      })
    },

    /** Archive hides the item from list; the ledger is kept. The owner's word for it is removed. */
    async archive(id: string): Promise<PantryItem> {
      const [row] = await db
        .update(pantryItems)
        .set({ archivedAt: new Date(), updatedAt: new Date() })
        .where(eq(pantryItems.id, id))
        .returning()
      if (!row) throw new NotFound(`Pantry item not found: ${id}`)
      return toPantryItem(row)
    },

    /** Undo archive: the item lists again with its history intact. */
    async restore(id: string): Promise<PantryItem> {
      const [row] = await db
        .update(pantryItems)
        .set({ archivedAt: null, updatedAt: new Date() })
        .where(eq(pantryItems.id, id))
        .returning()
      if (!row) throw new NotFound(`Pantry item not found: ${id}`)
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
