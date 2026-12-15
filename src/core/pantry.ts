/** Stock status, fill ratio, and gaps. Pure. */
import { alternatives, matchItem, singularName } from './match'
import { findTypicalPackage } from './packages'
import { scaleAmount } from './scaling'
import { conv, family, isCount, pluralUnit, roundUnit } from './units'
import type { Gap, Ingredient, PantryItem, Recipe, Shortfall, StockStatus } from './types'

/** qty 0 is out; qty at or below par is low; else have. Level items store packages with par 0.25. */
export function status(item: PantryItem): StockStatus {
  if (item.qty <= 0) return 'out'
  if (item.qty <= item.par) return 'low'
  return 'have'
}

/** qty over par, capped at 1 for display. */
export function fillRatio(item: PantryItem): number {
  if (item.par <= 0) return item.qty > 0 ? 1 : 0
  return Math.max(0, Math.min(1, item.qty / item.par))
}

export type ItemConversion = {
  /** Unrounded amount in the pantry item's unit. */
  amount: number
  /** Package label, for example "via 1 head = 10 cloves", or null when no package was used. */
  note: string | null
}

/**
 * Convert an ingredient amount into the pantry item's unit. Within a family by `conv`. Across the
 * item's package: an ingredient in the package unit against an item stored in a base unit
 * multiplies by contains; an item stored in its package unit against an ingredient in the
 * package's base unit divides by contains. The base unit comes from the typical package table,
 * else is assumed to be the ingredient's own unit when that is a count unit. Otherwise null.
 */
export function toItemUnit(amount: number, ingredientUnit: string, item: PantryItem): ItemConversion | null {
  const direct = conv(amount, ingredientUnit, item.unit)
  if (direct !== null) return { amount: direct, note: null }
  const { packageUnit, packageContains } = item
  if (!packageUnit || !packageContains) return null
  if (ingredientUnit === packageUnit && item.unit !== packageUnit) {
    return {
      amount: amount * packageContains,
      note: `via 1 ${packageUnit} = ${packageContains} ${pluralUnit(item.unit, packageContains)}`,
    }
  }
  if (item.unit === packageUnit && ingredientUnit !== packageUnit) {
    const entry = findTypicalPackage(item.name, item.category)
    const base =
      entry && entry.unit === packageUnit
        ? entry.baseUnit
        : family(ingredientUnit) === 'count' && ingredientUnit !== ''
          ? ingredientUnit
          : null
    if (base === null) return null
    const inBase = conv(amount, ingredientUnit, base)
    if (inBase === null) return null
    return {
      amount: inBase / packageContains,
      note: `via 1 ${packageUnit} = ${packageContains} ${pluralUnit(base, packageContains)}`.replace(/ $/, ''),
    }
  }
  return null
}

/**
 * What a cook told the box, in the item's unit: the same unit as is, the same family by `conv`,
 * or the item's own package by what it holds ("2 sticks" of butter packed in 113 g sticks is
 * 226 g, and the note says so). Anything else is null: never a guessed density.
 */
export function toldInItemUnit(item: PantryItem, qty: number, unit: string): { amount: number; note: string | null } | null {
  if (unit === item.unit || (unit === '' && isCount(item.unit))) return { amount: qty, note: null }
  const c = conv(qty, unit, item.unit)
  if (c !== null) return { amount: roundUnit(c, item.unit), note: null }
  const { packageUnit, packageContains } = item
  if (packageUnit && packageContains && packageContains > 0 && unit && singularName(unit) === singularName(packageUnit) && item.unit !== packageUnit) {
    const word = qty === 1 ? packageUnit : pluralUnit(packageUnit, qty) === packageUnit ? `${packageUnit}s` : pluralUnit(packageUnit, qty)
    return { amount: roundUnit(qty * packageContains, item.unit), note: `${qty} ${word}` }
  }
  return null
}

/** A gap that needs nothing more from the pantry: there, and enough of it, counted. */
const covered = (g: Gap): boolean => g.status !== 'untracked' && g.status !== 'out' && g.shortfall === null && !g.manual

/**
 * The pantry item a line is checked against. Its linked item when that covers it, or when nothing
 * else does. When the line offers a stand-in ("lard, or neutral oil") and the linked item falls
 * short, the first stand-in the pantry holds enough of takes its place, so the recipe is not
 * called short for want of the one when the other is there.
 */
export function resolveItem(ing: Ingredient, items: PantryItem[], servings: number, recipeServings: number): PantryItem | null {
  const primary = ing.pantryItemId ? (items.find((i) => i.id === ing.pantryItemId) ?? null) : null
  if (primary && covered(ingredientStatus(ing, primary, servings, recipeServings))) return primary
  const alts = alternatives(ing.name)
  if (alts.length < 2) return primary
  const live = items.filter((i) => !i.archivedAt)
  for (const alt of alts) {
    const it = matchItem(live, alt)
    if (!it || it === primary) continue
    if (covered(ingredientStatus(ing, it, servings, recipeServings))) return it
  }
  return primary
}

export function ingredientStatus(
  ing: Ingredient,
  item: PantryItem | null,
  servings: number,
  recipeServings: number,
): Gap {
  const base = {
    ingredientPosition: ing.position,
    ingredientName: ing.name,
    optional: ing.optional,
    itemName: item?.name ?? null,
    pantryItemId: item?.id ?? null,
  }
  if (!item) return { ...base, status: 'untracked', shortfall: null, unit: null, manual: false }
  const st = status(item)
  if (item.trackingMode === 'level' || ing.amount === null) {
    return { ...base, status: st, shortfall: null, unit: item.unit, manual: false }
  }
  const scaled = scaleAmount(ing.amount, ing.unit, recipeServings, servings)
  const converted = toItemUnit(scaled, ing.unit, item)
  if (converted === null) {
    return { ...base, status: st, shortfall: null, unit: item.unit, manual: true }
  }
  const needed = roundUnit(converted.amount, item.unit)
  if (needed > item.qty) {
    return {
      ...base,
      status: item.qty <= 0 ? 'out' : 'low',
      shortfall: needed - item.qty,
      unit: item.unit,
      manual: false,
    }
  }
  return { ...base, status: st, shortfall: null, unit: item.unit, manual: false }
}

/** One Gap per ingredient, in position order. */
export function gaps(recipe: Recipe, items: PantryItem[], servings: number): Gap[] {
  return [...recipe.ingredients]
    .sort((a, b) => a.position - b.position)
    .map((ing) => ingredientStatus(ing, resolveItem(ing, items, servings, recipe.servings), servings, recipe.servings))
}

export type Readiness = {
  /** ready: every tracked ingredient is there. short: some are not. unknown: nothing short, but a line cannot be checked. */
  state: 'ready' | 'short' | 'unknown'
  /** Lines that are out, or short of the needed amount. */
  short: Gap[]
  /** Lines the app cannot check: a cross-family unit it refuses to guess. */
  unknown: Gap[]
  /** Required lines with no pantry item behind them. They never make a recipe short, but they do make it unsure. */
  untracked: Gap[]
}

/**
 * The one sentence the home screen says about a recipe, derived from its gaps. Optional lines
 * never change the state. A required line with no pantry item behind it cannot be checked, so it
 * makes the recipe unsure, the same as a cross-family unit: "ready" is said only when every
 * required line was found and counted. A low item with enough for this cook is ready.
 */
export function readiness(gaps: Gap[]): Readiness {
  const counted = gaps.filter((g) => !g.optional)
  const short = counted.filter((g) => g.status === 'out' || g.shortfall !== null)
  const unknown = counted.filter((g) => g.manual && !short.includes(g))
  const untracked = counted.filter((g) => g.status === 'untracked')
  return { state: short.length > 0 ? 'short' : unknown.length > 0 || untracked.length > 0 ? 'unknown' : 'ready', short, unknown, untracked }
}

/**
 * The week's shopping in one pass: every short line from every dinner's gaps, merged by pantry
 * item. Numeric shortfalls add up in the item unit. A manual line (a unit the app refused to
 * convert) makes the whole item manual, with no amount, so the owner types it. A level item
 * that is low or out appears once with no amount. Optional, ready and untracked lines drop out.
 * Order is first appearance.
 */
export function mergeShortfalls(gaps: Gap[]): Shortfall[] {
  const out = new Map<string, Shortfall>()
  for (const g of gaps) {
    if (g.optional || !g.pantryItemId) continue
    const short = g.manual || g.status === 'low' || g.status === 'out'
    if (!short) continue
    const prev = out.get(g.pantryItemId)
    const line: Shortfall = prev ?? {
      pantryItemId: g.pantryItemId,
      name: g.itemName ?? g.ingredientName,
      shortfall: null,
      unit: g.unit,
      manual: false,
    }
    if (g.manual) {
      line.manual = true
      line.shortfall = null
    } else if (!line.manual && g.shortfall !== null) {
      line.shortfall = (line.shortfall ?? 0) + g.shortfall
    }
    out.set(g.pantryItemId, line)
  }
  return [...out.values()]
}
