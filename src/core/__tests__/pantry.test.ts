import { describe, expect, it } from 'vitest'
import { fillRatio, gaps, ingredientStatus, mergeShortfalls, readiness, status, toldInItemUnit } from '../pantry'
import type { Gap } from '../types'
import { item, loadPantry, loadRecipes, withItem } from './helpers'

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
  it('is unsure, not ready, when a required line has no pantry item, and ignores optional ones', () => {
    const r = readiness([
      { ingredientPosition: 0, ingredientName: 'salt', status: 'untracked', shortfall: null, unit: null, manual: false, optional: false, itemName: null, pantryItemId: null },
      { ingredientPosition: 1, ingredientName: 'flour', status: 'low', shortfall: null, unit: 'g', manual: false, optional: false, itemName: null, pantryItemId: null },
      { ingredientPosition: 2, ingredientName: 'chives', status: 'out', shortfall: 1, unit: '', manual: false, optional: true, itemName: null, pantryItemId: null },
    ])
    expect(r).toMatchObject({ state: 'unknown', short: [], unknown: [] })
    expect(r.untracked.map((g) => g.ingredientName)).toEqual(['salt'])
  })
  it('lists untracked lines, leaves optional ones out, and is ready once none remain', () => {
    const line = (over: Partial<Gap>): Gap => ({ ingredientPosition: 0, ingredientName: 'butter', status: 'untracked', shortfall: null, unit: null, manual: false, optional: false, itemName: null, pantryItemId: null, ...over })
    const r = readiness([line({}), line({ ingredientName: 'chives', optional: true }), line({ ingredientName: 'flour', status: 'have' })])
    expect(r.state).toBe('unknown')
    expect(r.untracked.map((g) => g.ingredientName)).toEqual(['butter'])
    expect(readiness([line({ ingredientName: 'chives', optional: true }), line({ ingredientName: 'flour', status: 'have' })]).state).toBe('ready')
  })
  it('is short with untracked lines still reported', () => {
    const r = readiness(gaps(recipe, pantry, 10))
    expect(r.untracked).toBeDefined()
  })
  it('is unknown, not ready, when a line cannot be checked', () => {
    const r = readiness([
      { ingredientPosition: 0, ingredientName: 'cream', status: 'have', shortfall: null, unit: 'ml', manual: true, optional: false, itemName: null, pantryItemId: null },
    ])
    expect(r.state).toBe('unknown')
    expect(r.unknown).toHaveLength(1)
  })
})

describe('mergeShortfalls', () => {
  const pantry = loadPantry()
  const paprikash = loadRecipes()['chicken-paprikash']!
  const g = (over: Partial<Gap>): Gap => ({
    ingredientPosition: 0,
    ingredientName: 'x',
    status: 'low',
    shortfall: 1,
    unit: 'g',
    manual: false,
    optional: false,
    itemName: null,
    pantryItemId: null,
    ...over,
  })

  it('carries the pantry item id on every gap', () => {
    const chicken = gaps(paprikash, pantry, 10).find((x) => x.ingredientName.includes('chicken thighs'))!
    expect(chicken.pantryItemId).toBe('chicken-thigh')
  })
  it('sums shortfalls for one item across dinners, in the item unit', () => {
    const merged = mergeShortfalls([
      g({ pantryItemId: 'chicken-thigh', itemName: 'Chicken thighs', shortfall: 1815 }),
      g({ pantryItemId: 'chicken-thigh', itemName: 'Chicken thighs', shortfall: 228 }),
      g({ pantryItemId: 'lard', itemName: 'Lard', status: 'out', shortfall: 55 }),
    ])
    expect(merged).toEqual([
      { pantryItemId: 'chicken-thigh', name: 'Chicken thighs', shortfall: 2043, unit: 'g', manual: false },
      { pantryItemId: 'lard', name: 'Lard', shortfall: 55, unit: 'g', manual: false },
    ])
  })
  it('keeps a manual line once with a null shortfall', () => {
    const merged = mergeShortfalls([
      g({ pantryItemId: 'ap-flour', itemName: 'Flour', manual: true, shortfall: null }),
      g({ pantryItemId: 'ap-flour', itemName: 'Flour', manual: true, shortfall: null }),
    ])
    expect(merged).toEqual([{ pantryItemId: 'ap-flour', name: 'Flour', shortfall: null, unit: 'g', manual: true }])
  })
  it('turns a sum manual when one of its lines is', () => {
    const merged = mergeShortfalls([
      g({ pantryItemId: 'ap-flour', itemName: 'Flour', shortfall: 100 }),
      g({ pantryItemId: 'ap-flour', itemName: 'Flour', manual: true, shortfall: null }),
    ])
    expect(merged).toEqual([{ pantryItemId: 'ap-flour', name: 'Flour', shortfall: null, unit: 'g', manual: true }])
  })
  it('drops optional, ready and untracked lines', () => {
    const merged = mergeShortfalls([
      g({ pantryItemId: 'bay-leaf', itemName: 'Bay', optional: true, status: 'out', shortfall: 2 }),
      g({ pantryItemId: 'garlic', itemName: 'Garlic', status: 'have', shortfall: null }),
      g({ pantryItemId: null, itemName: null, status: 'untracked', shortfall: null, unit: null }),
    ])
    expect(merged).toEqual([])
  })
  it('keeps a level item that is low or out once, with no amount', () => {
    const merged = mergeShortfalls([
      g({ pantryItemId: 'paprika-sweet', itemName: 'Sweet paprika', status: 'out', shortfall: null, unit: 'jar' }),
      g({ pantryItemId: 'paprika-sweet', itemName: 'Sweet paprika', status: 'out', shortfall: null, unit: 'jar' }),
    ])
    expect(merged).toEqual([{ pantryItemId: 'paprika-sweet', name: 'Sweet paprika', shortfall: null, unit: 'jar', manual: false }])
  })
})

describe('toldInItemUnit', () => {
  const butter = item({ id: 'b', name: 'Unsalted butter', unit: 'g', qty: 454, packageUnit: 'stick', packageContains: 113 })
  it('takes the item unit and its family as before', () => {
    expect(toldInItemUnit(butter, 250, 'g')).toEqual({ amount: 250, note: null })
    expect(toldInItemUnit(butter, 1, 'lb')).toMatchObject({ amount: 454 })
  })
  it('reads the item package by what it holds, and says so', () => {
    expect(toldInItemUnit(butter, 2, 'sticks')).toEqual({ amount: 226, note: '2 sticks' })
    expect(toldInItemUnit(butter, 1, 'stick')).toEqual({ amount: 113, note: '1 stick' })
  })
  it('never guesses across families or without a package', () => {
    expect(toldInItemUnit(butter, 2, 'cup')).toBeNull()
    expect(toldInItemUnit(item({ id: 'l', name: 'Lard', unit: 'g' }), 2, 'sticks')).toBeNull()
  })
})

describe('gaps with a stand-in', () => {
  const recipe = loadRecipes()['chicken-paprikash']!
  const lardLine = (gs: Gap[]) => gs.find((g) => g.ingredientName.startsWith('lard'))!
  it('is covered by the neutral oil when the lard is out and the oil is tracked by level', () => {
    const pantry = withItem(loadPantry(), item({ id: 'neutral-oil', name: 'Neutral oil', unit: 'bottle', qty: 1, par: 0.25, trackingMode: 'level', packageUnit: 'bottle', packageContains: 950 }))
    const g = lardLine(gaps(recipe, pantry, 10))
    expect(g).toMatchObject({ pantryItemId: 'neutral-oil', itemName: 'Neutral oil', status: 'have', shortfall: null, manual: false })
    expect(readiness(gaps(recipe, pantry, 10)).short.map((x) => x.pantryItemId)).not.toContain('lard')
  })
  it('stays with the lard when the oil cannot be counted against grams', () => {
    // The corpus oil is 950 ml: a different family, so it never stands in silently.
    expect(lardLine(gaps(recipe, loadPantry(), 10))).toMatchObject({ pantryItemId: 'lard', status: 'out', shortfall: 55 })
  })
  it('keeps the linked item when it covers the line', () => {
    const pantry = withItem(loadPantry(), item({ id: 'lard', name: 'Lard', unit: 'g', qty: 500, par: 200 }))
    expect(lardLine(gaps(recipe, pantry, 10))).toMatchObject({ pantryItemId: 'lard', status: 'have' })
  })
})
