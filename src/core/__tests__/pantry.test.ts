import { describe, expect, it } from 'vitest'
import { fillRatio, gaps, ingredientStatus, readiness, status } from '../pantry'
import { item, loadPantry, loadRecipes } from './helpers'

describe('status', () => {
  it('is out at zero, low at par, have above par', () => {
    expect(status(item({ id: 'a', qty: 0, par: 5 }))).toBe('out')
    expect(status(item({ id: 'a', qty: 5, par: 5 }))).toBe('low')
    expect(status(item({ id: 'a', qty: 6, par: 5 }))).toBe('have')
  })
  it('reads level items through the same rule', () => {
    const paprika = (qty: number) =>
      item({ id: 'p', unit: 'jar', trackingMode: 'level', qty, par: 0.25 })
    expect(status(paprika(0.25))).toBe('low')
    expect(status(paprika(0.5))).toBe('have')
    expect(status(paprika(0))).toBe('out')
  })
})

describe('fillRatio', () => {
  it('is qty over par, capped at one', () => {
    expect(fillRatio(item({ id: 'a', qty: 2, par: 4 }))).toBe(0.5)
    expect(fillRatio(item({ id: 'a', qty: 9, par: 4 }))).toBe(1)
    expect(fillRatio(item({ id: 'a', qty: 0, par: 0 }))).toBe(0)
  })
})

describe('gaps', () => {
  const recipe = loadRecipes()['chicken-paprikash']!
  const pantry = loadPantry()
  const result = gaps(recipe, pantry, 10)
  const byName = (s: string) => result.find((g) => g.ingredientName.includes(s))!

  it('returns one gap per ingredient in position order', () => {
    expect(result).toHaveLength(recipe.ingredients.length)
    expect(result.map((g) => g.ingredientPosition)).toEqual(recipe.ingredients.map((i) => i.position))
  })
  it('reports out of stock paprika with its shortfall', () => {
    expect(byName('paprika')).toMatchObject({ status: 'out', shortfall: 42, unit: 'g', manual: false })
  })
  it('reports out of stock lard and wax peppers', () => {
    expect(byName('lard')).toMatchObject({ status: 'out', shortfall: 55 })
    expect(byName('wax peppers')).toMatchObject({ status: 'out', shortfall: 3 })
  })
  it('reports short chicken with the shortfall against stock', () => {
    expect(byName('chicken thighs')).toMatchObject({ status: 'low', shortfall: 1815, unit: 'g' })
  })
  it('marks unlinked kosher salt as untracked', () => {
    expect(byName('kosher salt')).toMatchObject({ status: 'untracked', shortfall: null })
  })
  it('reports garlic as have, 6 cloves against 20', () => {
    expect(byName('garlic')).toMatchObject({ status: 'have', shortfall: null })
  })
  it('scales the need with servings', () => {
    const five = gaps(recipe, pantry, 5)
    expect(five.find((g) => g.ingredientName.includes('chicken'))).toMatchObject({
      status: 'low',
      shortfall: 228,
    })
  })
})

describe('ingredientStatus', () => {
  const recipe = loadRecipes()['chicken-paprikash']!
  const flourIng = recipe.ingredients.find((i) => i.pantryItemId === 'ap-flour')!
  it('flags a cross-family line as manual', () => {
    const cups = { ...flourIng, amount: 1, unit: 'cup' }
    const flour = item({ id: 'ap-flour', qty: 2270, par: 900 })
    expect(ingredientStatus(cups, flour, 10, 10)).toMatchObject({ manual: true, shortfall: null })
  })
  it('gives level items a status with no shortfall', () => {
    const paprika = item({ id: 'paprika-sweet', unit: 'jar', trackingMode: 'level', qty: 0.25, par: 0.25 })
    const ing = recipe.ingredients.find((i) => i.pantryItemId === 'paprika-sweet')!
    expect(ingredientStatus(ing, paprika, 10, 10)).toMatchObject({ status: 'low', shortfall: null })
  })
  it('is untracked with no pantry item', () => {
    expect(ingredientStatus(flourIng, null, 10, 10).status).toBe('untracked')
  })
  it('converts through a package when the item is stored in heads', () => {
    const garlic = item({
      id: 'garlic', name: 'Garlic', unit: 'head', category: 'produce', qty: 3, par: 1,
      packageUnit: 'head', packageContains: 10,
    })
    const ing = recipe.ingredients.find((i) => i.pantryItemId === 'garlic')!
    expect(ingredientStatus(ing, garlic, 10, 10)).toMatchObject({ status: 'have', shortfall: null })
    const empty = { ...garlic, qty: 0 }
    expect(ingredientStatus(ing, empty, 10, 10)).toMatchObject({ status: 'out', shortfall: 1, unit: 'head' })
  })
})

describe('readiness', () => {
  const recipe = loadRecipes()['chicken-paprikash']!
  const pantry = loadPantry()

  it('is short when any line is out or under the needed amount', () => {
    const r = readiness(gaps(recipe, pantry, 10))
    expect(r.state).toBe('short')
    expect(r.short.some((g) => g.ingredientName.includes('paprika'))).toBe(true)
  })
  it('is ready when every tracked line is there, ignoring untracked and optional ones', () => {
    const r = readiness([
      { ingredientPosition: 0, ingredientName: 'salt', status: 'untracked', shortfall: null, unit: null, manual: false, optional: false, itemName: null },
      { ingredientPosition: 1, ingredientName: 'flour', status: 'low', shortfall: null, unit: 'g', manual: false, optional: false, itemName: null },
      { ingredientPosition: 2, ingredientName: 'chives', status: 'out', shortfall: 1, unit: '', manual: false, optional: true, itemName: null },
    ])
    expect(r).toMatchObject({ state: 'ready', short: [], unknown: [] })
  })
  it('is unknown, not ready, when a line cannot be checked', () => {
    const r = readiness([
      { ingredientPosition: 0, ingredientName: 'cream', status: 'have', shortfall: null, unit: 'ml', manual: true, optional: false, itemName: null },
    ])
    expect(r.state).toBe('unknown')
    expect(r.unknown).toHaveLength(1)
  })
})
