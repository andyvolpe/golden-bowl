import { describe, expect, it } from 'vitest'
import { buildWithdrawalPlan, restockLines } from '../withdraw'
import { item, loadPantry, loadRecipes, withItem } from './helpers'

const recipes = loadRecipes()
const pantry = loadPantry()

describe('buildWithdrawalPlan: rice krispie treats', () => {
  const plan = buildWithdrawalPlan(recipes['brown-butter-rice-krispie-treats']!, pantry, 12)
  const line = (id: string) => plan.lines.filter((l) => l.pantryItemId === id)

  it('merges duplicate marshmallow lines into one of 453', () => {
    expect(line('marshmallow-mini')).toHaveLength(1)
    expect(line('marshmallow-mini')[0]).toMatchObject({ amount: 453, capped: false, checked: true })
  })
  it('leaves out of stock dry milk powder unchecked and capped', () => {
    expect(line('dry-milk-powder')[0]).toMatchObject({ amount: 18, inStock: 0, checked: false, capped: true, suggested: 0 })
  })
  it('checks butter and does not cap it', () => {
    expect(line('butter-unsalted')[0]).toMatchObject({ amount: 170, inStock: 454, checked: true, capped: false })
  })
  it('lists unlinked ingredients as untracked and not as lines', () => {
    expect(plan.untracked.map((u) => u.ingredientName)).toContain('flaky sea salt, for the top')
    expect(plan.untracked.find((u) => u.ingredientName.includes('Diamond'))).toMatchObject({ amount: 2, unit: 'g' })
  })
  it('records the recipe and servings', () => {
    expect(plan).toMatchObject({ recipeId: 'brown-butter-rice-krispie-treats', servings: 12 })
  })
  it('scales to the cooked servings', () => {
    const half = buildWithdrawalPlan(recipes['brown-butter-rice-krispie-treats']!, pantry, 6)
    expect(half.lines.find((l) => l.pantryItemId === 'marshmallow-mini')!.amount).toBe(227)
  })
})

describe('buildWithdrawalPlan: chicken paprikash', () => {
  const plan = buildWithdrawalPlan(recipes['chicken-paprikash']!, pantry, 10)
  it('caps chicken at stock and keeps the uncapped amount', () => {
    expect(plan.lines.find((l) => l.pantryItemId === 'chicken-thigh')).toMatchObject({
      amount: 3175, inStock: 1360, capped: true, suggested: 1360, checked: true, unit: 'g',
    })
  })
  it('puts unlinked kosher salt in untracked', () => {
    expect(plan.untracked.find((u) => u.ingredientName.includes('kosher salt'))).toMatchObject({
      amount: 4, unit: 'tbsp',
    })
  })
  it('puts to-taste black pepper in untracked with a null amount', () => {
    expect(plan.untracked.find((u) => u.ingredientName.includes('black pepper'))!.amount).toBeNull()
  })
  it('has no level lines when every item is quantity tracked', () => {
    expect(plan.levelLines).toEqual([])
  })
  it('plans garlic in cloves with no conversion note when stored in cloves', () => {
    expect(plan.lines.find((l) => l.pantryItemId === 'garlic')).toMatchObject({ amount: 6, unit: 'clove', note: null })
  })
  it('converts 6 cloves to 1 head via the package and labels it', () => {
    const garlic = item({
      id: 'garlic', name: 'Garlic', unit: 'head', category: 'produce', qty: 3, par: 1,
      packageUnit: 'head', packageContains: 10,
    })
    const p = buildWithdrawalPlan(recipes['chicken-paprikash']!, withItem(pantry, garlic), 10)
    expect(p.lines.find((l) => l.pantryItemId === 'garlic')).toMatchObject({
      amount: 1, unit: 'head', note: 'via 1 head = 10 cloves', capped: false, manual: false,
    })
  })
  it('converts an ingredient in the package unit into the stored base unit', () => {
    const paste = item({ id: 'tomato-paste', name: 'Tomato paste', unit: 'g', qty: 400, par: 100, packageUnit: 'can', packageContains: 170 })
    const r = {
      ...recipes['chicken-paprikash']!,
      ingredients: [{
        position: 0, name: 'tomato paste', amount: 2, unit: 'can', note: '', optional: false,
        group: '', pantryItemId: 'tomato-paste',
      }],
    }
    const p = buildWithdrawalPlan(r, [paste], 10)
    expect(p.lines[0]).toMatchObject({ amount: 340, note: 'via 1 can = 170 g', manual: false })
  })
  it('flags a failed conversion as manual with amount zero', () => {
    const flour = item({ id: 'ap-flour', name: 'Flour', unit: 'g', qty: 2270, par: 900 })
    const r = {
      ...recipes['chicken-paprikash']!,
      ingredients: [{
        position: 0, name: 'flour', amount: 2, unit: 'cup', note: '', optional: false,
        group: '', pantryItemId: 'ap-flour',
      }],
    }
    const p = buildWithdrawalPlan(r, [flour], 10)
    expect(p.lines[0]).toMatchObject({ manual: true, amount: 0, checked: false })
  })
})

describe('buildWithdrawalPlan: level items', () => {
  const paprika = item({ id: 'paprika-sweet', name: 'Sweet Hungarian paprika', unit: 'jar', trackingMode: 'level', qty: 0.5, par: 0.25 })
  const plan = buildWithdrawalPlan(recipes['chicken-paprikash']!, withItem(pantry, paprika), 10)
  it('gives a level line with the current level and ingredient names', () => {
    expect(plan.levelLines).toEqual([{
      pantryItemId: 'paprika-sweet', name: 'Sweet Hungarian paprika', mode: 'level',
      currentLevel: 'half', ingredientNames: ['sweet Hungarian paprika'],
    }])
  })
  it('never produces a quantity line for a level item', () => {
    expect(plan.lines.find((l) => l.pantryItemId === 'paprika-sweet')).toBeUndefined()
  })
})

describe('restockLines', () => {
  const flour = item({ id: 'ap-flour', name: 'Flour', unit: 'g', qty: 1000, par: 500 })
  const recipe = {
    ...recipes['chicken-paprikash']!,
    ingredients: [{
      position: 0, name: 'flour', amount: 700, unit: 'g', note: '', optional: false,
      group: '', pantryItemId: 'ap-flour',
    }],
  }
  const plan = buildWithdrawalPlan(recipe, [flour], 10)

  it('adds a line for flour drawn from 1000 g down to 300 g, par 500 g', () => {
    const r = restockLines(plan, [{ pantryItemId: 'ap-flour', amount: 700 }], [flour])
    expect(r).toHaveLength(1)
    expect(r[0]).toMatchObject({ pantryItemId: 'ap-flour', name: 'Flour' })
    expect(r[0]!.note).toContain('300 g')
    expect(r[0]!.note).toContain('500 g')
    expect(r[0]!.note).toBe('Running low, 300 g left, par 500 g')
  })
  it('adds nothing for an item drawn down but still above par', () => {
    expect(restockLines(plan, [{ pantryItemId: 'ap-flour', amount: 300 }], [flour])).toEqual([])
  })
  it('adds nothing for an item that was low before and not in the plan', () => {
    const lowSalt = item({ id: 'salt', name: 'Salt', unit: 'g', qty: 10, par: 50 })
    expect(restockLines(plan, [], [flour, lowSalt])).toEqual([])
    expect(restockLines(plan, [{ pantryItemId: 'salt', amount: 5 }], [flour, lowSalt])).toEqual([])
  })
  it('never adds a level item', () => {
    const paprika = item({ id: 'ap-flour', unit: 'jar', trackingMode: 'level', qty: 0.5, par: 0.25 })
    expect(restockLines(plan, [{ pantryItemId: 'ap-flour', amount: 0.4 }], [paprika])).toEqual([])
  })
  it('sums duplicate confirmed lines for one item', () => {
    const r = restockLines(plan, [{ pantryItemId: 'ap-flour', amount: 400 }, { pantryItemId: 'ap-flour', amount: 300 }], [flour])
    expect(r).toHaveLength(1)
  })
})

describe('buildWithdrawalPlan: a stand-in', () => {
  it('draws down the neutral oil the pantry holds when the lard is out', () => {
    const oil = item({ id: 'neutral-oil', name: 'Neutral oil', unit: 'bottle', qty: 1, par: 0.25, trackingMode: 'level', packageUnit: 'bottle', packageContains: 950 })
    const plan = buildWithdrawalPlan(recipes['chicken-paprikash']!, withItem(pantry, oil), 10)
    expect(plan.lines.find((l) => l.pantryItemId === 'lard')).toBeUndefined()
    expect(plan.levelLines.find((l) => l.pantryItemId === 'neutral-oil')?.ingredientNames).toContain('lard, or neutral oil')
  })
})
