import { roundUnit } from './units'
import { UNIT_FAMILIES, type Recipe } from './types'

export function scaleAmount(amount: number, unit: string, from: number, to: number): number {
  return roundUnit((amount * to) / from, unit)
}

/** Scale every non-null ingredient amount to the servings count and set servings to it. Steps and the rest are unchanged. */
export function scaleRecipe(recipe: Recipe, servings: number): Recipe {
  return {
    ...recipe,
    servings,
    ingredients: recipe.ingredients.map((ing) => ({
      ...ing,
      amount:
        ing.amount === null ? null : scaleAmount(ing.amount, ing.unit, recipe.servings, servings),
    })),
  }
}

const KNOWN_UNITS: ReadonlySet<string> = new Set([
  ...UNIT_FAMILIES.mass,
  ...UNIT_FAMILIES.volume,
  ...UNIT_FAMILIES.count,
])
/** "about 1100 g", "about 2 cups": the amount phrase a note carries. */
const ABOUT = /\babout\s+(\d+(?:\.\d+)?)\s*(fl oz|[a-z]+)\b/gi

function knownUnit(word: string): boolean {
  const w = word.toLowerCase()
  return KNOWN_UNITS.has(w) || (w.endsWith('s') && KNOWN_UNITS.has(w.slice(0, -1)))
}

/**
 * A note shown at another servings count. Every "about <n> <unit>" scales and rounds like an
 * ingredient. Any other number in the note was written for the original count, so the note says so:
 * ", for 10". A note with no numbers, or shown at its own count, is unchanged.
 */
export function scaleNote(note: string, from: number, to: number): string {
  if (!note || from === to) return note
  const scaled = note.replace(ABOUT, (whole, n: string, unit: string) =>
    knownUnit(unit) ? `about ${roundUnit((Number(n) * to) / from, unit.toLowerCase().replace(/s$/, ''))} ${unit}` : whole,
  )
  const rest = note.replace(ABOUT, (whole, _n: string, unit: string) => (knownUnit(unit) ? '' : whole))
  return /\d/.test(rest) ? `${scaled}, for ${from}` : scaled
}
