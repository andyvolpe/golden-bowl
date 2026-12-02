/** Baking warnings: advice, never rejection. Pure. */
import { family } from './units'
import type { RecipeInput } from './types'

// Metric volume is fine in a baking recipe (120 ml milk). Cups and spoons are the problem.
const FINE_VOLUME = new Set(['tsp', 'tbsp', 'pinch', 'ml', 'l'])

export function bakingWarnings(recipe: RecipeInput): string[] {
  if (recipe.category !== 'baking') return []
  const out: string[] = []
  for (const ing of recipe.ingredients) {
    if (family(ing.unit) === 'volume' && !FINE_VOLUME.has(ing.unit)) {
      out.push(`Ingredient "${ing.name}" is in ${ing.unit}. Baking should be weighed in grams.`)
    }
  }
  const amounts = new Set(
    recipe.ingredients.flatMap((i) => (i.amount === null ? [] : [i.amount])),
  )
  for (const step of recipe.steps) {
    const nums = step.body.match(/(?<![\d.])\d+(?:\.\d+)?(?![\d.]*\d)/g) ?? []
    if (nums.some((n) => amounts.has(Number(n)))) {
      out.push(`Step "${step.title}" repeats an ingredient amount in its body. Use grams and keep amounts in the ingredient list only.`)
    }
  }
  return out
}
