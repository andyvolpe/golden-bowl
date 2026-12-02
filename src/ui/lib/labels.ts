import { UNIT_FAMILIES, fmtQty, isCount, levelFromQty, status } from '@core/index'
import type { Location, PantryCategory, PantryItem, StockStatus } from '@core/index'

/** Fixed display order for pantry groups. */
export const CATEGORY_ORDER: PantryCategory[] = [
  'produce',
  'meat',
  'dairy',
  'frozen',
  'pantry',
  'baking',
  'condiment',
  'spice',
  'breakfast',
  'kids-lunch',
  'snack',
  'other',
]

export const LOCATIONS: Location[] = ['pantry', 'fridge', 'freezer']

/** Every unit a pantry item can be kept in, for the unit selects. */
export const UNITS = [...UNIT_FAMILIES.mass, ...UNIT_FAMILIES.volume, ...UNIT_FAMILIES.count]

/** Sentence case, hyphens read as spaces. */
export function words(s: string): string {
  const spaced = s.replace(/-/g, ' ')
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

export const itemStatus = (item: PantryItem): StockStatus => status(item)

/** The quantity column text: a level word for level items, never a number. */
export function quantityText(item: PantryItem): string {
  return item.trackingMode === 'level' ? levelFromQty(item.qty) : fmtQty(item.qty, item.unit)
}

/** Stepper step: 0.25 for packages, 1 for countable, 10 for g and ml, 1 otherwise. */
export function stepFor(item: PantryItem): number {
  if (item.packageUnit && item.unit === item.packageUnit) return 0.25
  if (isCount(item.unit)) return 1
  if (item.unit === 'g' || item.unit === 'ml') return 10
  return 1
}

export function errorMessage(e: unknown): string {
  return e instanceof Error && e.message ? e.message : 'Something went wrong.'
}

/** Two decimals at most, no trailing zeros. */
export function trimNumber(n: number): string {
  return String(Number(n.toFixed(2)))
}
