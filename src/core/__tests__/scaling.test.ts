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

import { scaleNote } from '../scaling'

describe('scaleNote', () => {
  it('scales an about phrase', () => {
    expect(scaleNote('about 1100 g', 10, 6)).toBe('about 660 g')
    expect(scaleNote('large, about 1100 g', 10, 6)).toBe('large, about 660 g')
  })
  it('marks other numbers as written for the original servings', () => {
    expect(scaleNote('two 17.6 oz bags of Bechtle', 10, 6)).toBe('two 17.6 oz bags of Bechtle, for 10')
    expect(scaleNote('or 1 green bell pepper', 10, 6)).toBe('or 1 green bell pepper, for 10')
  })
  it('scales the phrase and still marks the other numbers', () => {
    expect(scaleNote('about 500 g, or 2 cans', 10, 5)).toBe('about 250 g, or 2 cans, for 10')
  })
  it('rounds count units whole and kg to two decimals', () => {
    expect(scaleNote('about 3 cloves', 10, 4)).toBe('about 1 cloves')
    expect(scaleNote('about 1.5 kg', 10, 6)).toBe('about 0.9 kg')
  })
  it('leaves a note with no digits, an empty note, or the same count alone', () => {
    expect(scaleNote('finely diced', 10, 6)).toBe('finely diced')
    expect(scaleNote('', 10, 6)).toBe('')
    expect(scaleNote('about 1100 g', 10, 10)).toBe('about 1100 g')
  })
})
