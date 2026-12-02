import { roundUnit } from './units'
import type { Recipe } from './types'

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
