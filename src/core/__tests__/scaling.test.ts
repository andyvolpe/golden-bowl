import { describe, expect, it } from 'vitest'
import { scaleAmount, scaleRecipe } from '../scaling'
import { loadRecipes } from './helpers'

const paprikash = loadRecipes()['chicken-paprikash']!
const amountOf = (r: typeof paprikash, id: string) =>
  r.ingredients.find((i) => i.pantryItemId === id)!.amount

describe('scaleRecipe', () => {
  it('halves chicken to whole grams and garlic to whole cloves', () => {
    const half = scaleRecipe(paprikash, 5)
    expect(amountOf(half, 'chicken-thigh')).toBe(1588)
    expect(amountOf(half, 'garlic')).toBe(3)
  })
  it('rounds 3.6 cloves up to 4 and 1.2 tomatoes down to 1 at six servings', () => {
    const six = scaleRecipe(paprikash, 6)
    expect(amountOf(six, 'garlic')).toBe(4)
    expect(amountOf(six, 'tomato')).toBe(1)
  })
  it('floors bay leaves at one rather than 0.8', () => {
    expect(amountOf(scaleRecipe(paprikash, 4), 'bay-leaf')).toBe(1)
  })
  it('leaves null amounts, steps, and everything else unchanged', () => {
    const half = scaleRecipe(paprikash, 5)
    const pepper = half.ingredients.find((i) => i.name.startsWith('black pepper'))!
    expect(pepper.amount).toBeNull()
    expect(half.steps).toEqual(paprikash.steps)
    expect(half.title).toBe(paprikash.title)
  })
  it('does not mutate the input recipe', () => {
    scaleRecipe(paprikash, 5)
    expect(amountOf(paprikash, 'garlic')).toBe(6)
  })
  it('is the identity at the recipe servings', () => {
    expect(scaleRecipe(paprikash, 10).ingredients).toEqual(paprikash.ingredients)
  })
})

describe('scaleAmount', () => {
  it('scales and rounds by unit', () => {
    expect(scaleAmount(6, 'clove', 10, 6)).toBe(4)
    expect(scaleAmount(1, 'tsp', 4, 6)).toBe(1.5)
    expect(scaleAmount(3175, 'g', 10, 5)).toBe(1588)
  })
})

import { describe as describe2, it as it2, expect as expect2 } from 'vitest'
import { scaleRecipe as scaleRecipe2 } from '../scaling'
import { loadRecipes as loadRecipes2 } from './helpers'

describe2('scaleRecipe servings', () => {
  it2('sets servings to the target count', () => {
    const paprikash = loadRecipes2()['chicken-paprikash']!
    expect2(scaleRecipe2(paprikash, 5).servings).toBe(5)
  })
})
