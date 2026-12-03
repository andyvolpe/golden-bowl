/**
 * Shopping arithmetic: turning a shortfall into an amount a shop sells.
 * Pure: no I/O, no Date.now(). One implementation, used by the UI and the MCP server alike.
 */
import { levelFromQty } from './packages'
import type { PantryItem, PutAwayLine, PutAwayPlan, ShoppingLine } from './types'
import { fmtQty, isCountUnit, pluralUnit } from './units'

export type Buyable = {
  /** Null when the need could not be computed. */
  qty: number | null
  /** The package unit when a package is set, else the item unit, else ''. */
  unit: string
  /** The exact need when the amount was rounded to packages, or a prompt when it is unknown. */
  note: string | null
}

/** Ceil that ignores float dust (2 + 1e-12 is 2, not 3) and never answers -0. */
const ceil = (n: number): number => Math.ceil(n - 1e-9) || 0

/** Round up to the next multiple of step. */
const upTo = (n: number, step: number): number => ceil(n / step) * step

/**
 * Buyable: the shortfall in the item unit, as an amount to buy.
 *
 * - A null shortfall gives `{ null, '', 'check how much' }`: the owner is asked, never guessed for.
 * - A package whose `contains` is in the item unit gives whole packages, `ceil(shortfall / contains)`,
 *   in the package unit, with the exact need in the note: `about 3493 g`.
 * - A package whose unit equals the item unit (bags of chips held by the bag) is not a conversion
 *   and falls through to the count rule.
 * - A count rounds up to a whole (invariant 4).
 * - g rounds up to 50 under 500 and 100 at or above; ml to 100 under 1000 and 250 at or above.
 * - Any other unit is passed through unchanged.
 */
export function buyable(
  shortfall: number | null,
  unit: string,
  pkg: { unit: string; contains: number | null } | null,
): Buyable {
  if (shortfall === null) return { qty: null, unit: '', note: 'check how much' }
  if (pkg && pkg.contains != null && pkg.contains > 0 && pkg.unit !== unit) {
    return {
      qty: ceil(shortfall / pkg.contains),
      unit: pkg.unit,
      note: `about ${fmtQty(shortfall, unit)}`,
    }
  }
  if (isCountUnit(unit)) return { qty: ceil(shortfall), unit, note: null }
  if (unit === 'g') return { qty: upTo(shortfall, shortfall < 500 ? 50 : 100), unit, note: null }
  if (unit === 'ml') return { qty: upTo(shortfall, shortfall < 1000 ? 100 : 250), unit, note: null }
  return { qty: shortfall, unit, note: null }
}

const CHECK = 'check how much'

/** `2 packs of 200 g`, `3 bags of 6`. */
function packageNote(packages: number, packageUnit: string, contains: number, unit: string): string {
  return `${packages} ${pluralUnit(packageUnit, packages)} of ${fmtQty(contains, unit)}`
}

/** One delivered line against its pantry item, as a proposed restock. */
function planLine(line: ShoppingLine, item: PantryItem): PutAwayLine {
  const base = { lineId: line.id, pantryItemId: item.id, name: item.name, unit: item.unit }
  const unknown: PutAwayLine = { ...base, suggested: null, packages: null, checked: false, note: CHECK }
  const whole = (n: number) => (isCountUnit(item.unit) ? ceil(n) : n)
  const pkgUnit = item.packageUnit
  const contains = item.packageContains

  if (pkgUnit && contains != null && contains > 0) {
    let packages: number | null = null
    if (line.unit === pkgUnit) {
      packages = line.qty ?? 1
      if (isCountUnit(pkgUnit)) packages = ceil(packages)
    } else if (line.unit === item.unit && line.qty != null) {
      // The package is what arrived, so a need of 700 g against a 400 g pack puts away 2 packs.
      packages = ceil(line.qty / contains)
    }
    if (packages === null) return unknown
    return {
      ...base,
      suggested: whole(packages * contains),
      packages,
      checked: true,
      note: packageNote(packages, pkgUnit, contains, item.unit),
    }
  }

  if (line.qty != null && line.unit === item.unit) {
    return { ...base, suggested: whole(line.qty), packages: null, checked: true, note: null }
  }
  return unknown
}

/**
 * Put away plan: the proposed restock for delivered lines, shown for the owner to confirm.
 *
 * - A line with no pantry item, or whose item is archived or missing, is untracked.
 * - A level tracked item goes to `levelLines`, to return to full.
 * - A quantity item gets one plan line, in the item's unit. With a package set the package is what
 *   arrived: a line in the package unit puts away that many packages, a line in the item unit puts
 *   away `ceil(qty / contains)` packages. A line in any other unit, or with no quantity, is
 *   unchecked with "check how much". Without a package, a line in the item unit puts away its qty.
 * - Counts are whole. Two lines for one item merge by summing when both amounts are known.
 */
export function putAwayPlan(lines: ShoppingLine[], items: PantryItem[]): PutAwayPlan {
  const byId = new Map(items.map((i) => [i.id, i]))
  const plan: PutAwayPlan = { lines: [], levelLines: [], untracked: [] }
  const byItem = new Map<string, PutAwayLine>()

  for (const line of lines) {
    const item = line.pantryItemId ? byId.get(line.pantryItemId) : undefined
    if (!item || item.archivedAt) {
      plan.untracked.push({ lineId: line.id, name: line.name, qty: line.qty, unit: line.unit })
      continue
    }
    if (item.trackingMode === 'level') {
      plan.levelLines.push({
        lineId: line.id,
        pantryItemId: item.id,
        name: item.name,
        currentLevel: levelFromQty(item.qty),
      })
      continue
    }
    const next = planLine(line, item)
    const prior = byItem.get(item.id)
    if (!prior) {
      byItem.set(item.id, next)
      plan.lines.push(next)
      continue
    }
    if (prior.suggested !== null && next.suggested !== null) {
      prior.suggested += next.suggested
      prior.packages = prior.packages !== null && next.packages !== null ? prior.packages + next.packages : null
      prior.note =
        prior.packages !== null && item.packageUnit && item.packageContains != null
          ? packageNote(prior.packages, item.packageUnit, item.packageContains, item.unit)
          : null
    } else {
      prior.suggested = null
      prior.packages = null
      prior.checked = false
      prior.note = CHECK
    }
  }
  return plan
}
