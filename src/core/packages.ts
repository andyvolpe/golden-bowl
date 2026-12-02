/**
 * Typical package sizes. A labelled default the owner can see and correct, never a silent
 * conversion (CLAUDE.md invariant 3).
 */
import { conv, family } from './units'
import type { Level, Package, PantryCategory, TrackingMode } from './types'

export type TypicalPackage = {
  /** Lowercase words matched against the item name. */
  match: string[]
  /** Category used for the fallback match, when `categoryDefault` is true. */
  category: PantryCategory | null
  categoryDefault?: boolean
  /** Package unit name. */
  unit: string
  /** How much of `baseUnit` one package contains. */
  contains: number
  baseUnit: string
}

export const TYPICAL_PACKAGES: TypicalPackage[] = [
  { match: ['olive oil'], category: 'pantry', unit: 'bottle', contains: 750, baseUnit: 'ml' },
  { match: ['neutral oil', 'canola oil', 'vegetable oil'], category: 'pantry', unit: 'bottle', contains: 950, baseUnit: 'ml' },
  { match: ['vinegar'], category: 'condiment', unit: 'bottle', contains: 500, baseUnit: 'ml' },
  { match: ['soy sauce'], category: 'condiment', unit: 'bottle', contains: 500, baseUnit: 'ml' },
  { match: ['tomato paste'], category: 'pantry', unit: 'tube', contains: 200, baseUnit: 'g' },
  { match: ['canned tomato', 'crushed tomato', 'diced tomato'], category: 'pantry', unit: 'can', contains: 400, baseUnit: 'g' },
  { match: ['butter'], category: 'dairy', unit: 'block', contains: 454, baseUnit: 'g' },
  { match: ['egg'], category: 'dairy', unit: 'dozen', contains: 12, baseUnit: '' },
  { match: ['flour'], category: 'baking', unit: 'bag', contains: 2270, baseUnit: 'g' },
  { match: ['sugar'], category: 'baking', unit: 'bag', contains: 1800, baseUnit: 'g' },
  { match: ['stock', 'broth'], category: 'pantry', unit: 'carton', contains: 950, baseUnit: 'ml' },
  { match: ['milk'], category: 'dairy', unit: 'carton', contains: 1890, baseUnit: 'ml' },
  { match: ['garlic'], category: 'produce', unit: 'head', contains: 10, baseUnit: 'clove' },
  { match: ['lemon'], category: 'produce', unit: '', contains: 1, baseUnit: '' },
  { match: ['bread'], category: 'pantry', unit: 'loaf', contains: 1, baseUnit: 'loaf' },
  { match: ['peppercorn', 'cinnamon stick', 'coriander seed', 'whole clove', 'cardamom pod'], category: 'spice', unit: 'jar', contains: 40, baseUnit: 'g' },
  { match: [], category: 'spice', categoryDefault: true, unit: 'jar', contains: 50, baseUnit: 'g' },
  { match: ['pasta', 'spaghetti', 'penne'], category: 'pantry', unit: 'bag', contains: 500, baseUnit: 'g' },
  { match: ['rice'], category: 'pantry', unit: 'bag', contains: 900, baseUnit: 'g' },
  { match: ['cheese', 'cheddar', 'gruyere', 'parmesan'], category: 'dairy', unit: 'block', contains: 225, baseUnit: 'g' },
  { match: ['bacon'], category: 'meat', unit: 'pack', contains: 340, baseUnit: 'g' },
  { match: ['ground beef', 'ground pork', 'ground turkey', 'ground meat'], category: 'meat', unit: 'pack', contains: 450, baseUnit: 'g' },
]

function nameMatches(name: string, words: string[]): boolean {
  const n = name.toLowerCase()
  return words.some((w) => new RegExp(`\\b${w}s?\\b`).test(n))
}

/** The table entry for a name, then by category default, else null. */
export function findTypicalPackage(
  name: string,
  category: PantryCategory,
): TypicalPackage | null {
  return (
    TYPICAL_PACKAGES.find((p) => p.match.length > 0 && nameMatches(name, p.match)) ??
    TYPICAL_PACKAGES.find((p) => p.categoryDefault && p.category === category) ??
    null
  )
}

/**
 * Name match first, then category default, then null. `contains` is returned in `unit` when the
 * families agree, otherwise null (never guess across families).
 */
export function lookupPackage(
  name: string,
  category: PantryCategory,
  unit: string,
): Package | null {
  const entry = findTypicalPackage(name, category)
  if (!entry) return null
  if (family(entry.baseUnit) !== family(unit)) return null
  const contains = conv(entry.contains, entry.baseUnit, unit)
  if (contains === null) return null
  return { unit: entry.unit, contains }
}

/** Default tracking mode and, for a level item with no known package, the package name to use. */
export function packageDefaultsFor(category: PantryCategory): {
  trackingMode: TrackingMode
  packageUnit: string
} {
  const level = category === 'spice' || category === 'condiment'
  return { trackingMode: level ? 'level' : 'quantity', packageUnit: level ? 'jar' : 'package' }
}

export const LEVEL_VALUES: Record<Level, number> = { full: 1, half: 0.5, low: 0.25, out: 0 }
export const LEVEL_PAR = 0.25

/** Nearest of the four; out only when exactly 0. */
export function levelFromQty(qty: number): Level {
  if (qty <= 0) return 'out'
  const candidates: Level[] = ['low', 'half', 'full']
  let best: Level = 'low'
  for (const l of candidates) {
    if (Math.abs(LEVEL_VALUES[l] - qty) < Math.abs(LEVEL_VALUES[best] - qty)) best = l
  }
  return best
}

export function qtyFromLevel(level: Level): number {
  return LEVEL_VALUES[level]
}
