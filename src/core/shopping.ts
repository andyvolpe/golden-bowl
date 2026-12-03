/**
 * Shopping arithmetic: turning a shortfall into an amount a shop sells.
 * Pure: no I/O, no Date.now(). One implementation, used by the UI and the MCP server alike.
 */
import { fmtQty, isCountUnit } from './units'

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
