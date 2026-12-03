import { describe, expect, it } from 'vitest'
import { buyable, putAwayPlan } from '../shopping'
import type { PantryItem, ShoppingLine } from '../types'

describe('buyable', () => {
  it('asks when the shortfall is unknown', () => {
    expect(buyable(null, 'g', null)).toEqual({ qty: null, unit: '', note: 'check how much' })
    expect(buyable(null, '', { unit: 'bag', contains: 500 })).toEqual({ qty: null, unit: '', note: 'check how much' })
  })

  it('rounds a count up to a whole, with no note', () => {
    expect(buyable(2.3, '', null)).toEqual({ qty: 3, unit: '', note: null })
    expect(buyable(6, 'clove', null)).toEqual({ qty: 6, unit: 'clove', note: null })
    expect(buyable(1 + 1e-12, 'stalk', null)).toEqual({ qty: 1, unit: 'stalk', note: null })
    expect(buyable(1.01, 'stalk', null)).toEqual({ qty: 2, unit: 'stalk', note: null })
    expect(buyable(0, '', null)).toEqual({ qty: 0, unit: '', note: null })
  })

  it('buys whole packages when one is set, keeping the exact need in the note', () => {
    expect(buyable(3493, 'g', { unit: 'pack', contains: 1200 })).toEqual({ qty: 3, unit: 'pack', note: 'about 3493 g' })
    expect(buyable(1200, 'g', { unit: 'pack', contains: 1200 })).toEqual({ qty: 1, unit: 'pack', note: 'about 1200 g' })
    expect(buyable(6, 'clove', { unit: 'head', contains: 10 })).toEqual({ qty: 1, unit: 'head', note: 'about 6 cloves' })
    expect(buyable(750, 'ml', { unit: 'carton', contains: 950 })).toEqual({ qty: 1, unit: 'carton', note: 'about 750 ml' })
  })

  it('treats a package in the item unit as a count, not a conversion', () => {
    expect(buyable(2, 'bag', { unit: 'bag', contains: 1 })).toEqual({ qty: 2, unit: 'bag', note: null })
    expect(buyable(1.5, 'bag', { unit: 'bag', contains: 1 })).toEqual({ qty: 2, unit: 'bag', note: null })
  })

  it('falls back to the unit rule when the package has no contents', () => {
    expect(buyable(130, 'g', { unit: 'bag', contains: null })).toEqual({ qty: 150, unit: 'g', note: null })
  })

  it('rounds grams up to 50 under 500 and 100 at or above', () => {
    expect(buyable(130, 'g', null)).toEqual({ qty: 150, unit: 'g', note: null })
    expect(buyable(450, 'g', null)).toEqual({ qty: 450, unit: 'g', note: null })
    expect(buyable(480, 'g', null)).toEqual({ qty: 500, unit: 'g', note: null })
    expect(buyable(500, 'g', null)).toEqual({ qty: 500, unit: 'g', note: null })
    expect(buyable(3493, 'g', null)).toEqual({ qty: 3500, unit: 'g', note: null })
  })

  it('rounds millilitres up to 100 under 1000 and 250 at or above', () => {
    expect(buyable(30, 'ml', null)).toEqual({ qty: 100, unit: 'ml', note: null })
    expect(buyable(950, 'ml', null)).toEqual({ qty: 1000, unit: 'ml', note: null })
    expect(buyable(1000, 'ml', null)).toEqual({ qty: 1000, unit: 'ml', note: null })
    expect(buyable(1100, 'ml', null)).toEqual({ qty: 1250, unit: 'ml', note: null })
  })

  it('passes other units through unchanged', () => {
    expect(buyable(1.5, 'kg', null)).toEqual({ qty: 1.5, unit: 'kg', note: null })
  })
})

const item = (o: Partial<PantryItem> = {}): PantryItem => ({
  id: 'flour', name: 'Flour', qty: 100, unit: 'g', par: 0, category: 'baking', location: 'pantry', tags: [],
  trackingMode: 'quantity', packageUnit: null, packageContains: null, archivedAt: null, ...o,
})
const line = (o: Partial<ShoppingLine> = {}): ShoppingLine => ({
  id: 'flour', name: 'Flour', qty: null, unit: '', note: null, pantryItemId: 'flour', status: 'delivered',
  orderUrl: null, autoAdded: false, source: 'ui', ...o,
})

describe('putAwayPlan', () => {
  it('sends a line with no item, or an archived or missing one, to untracked', () => {
    const plan = putAwayPlan(
      [
        line({ id: 'a', name: 'Lemons', pantryItemId: null, qty: 3 }),
        line({ id: 'b', pantryItemId: 'gone' }),
        line({ id: 'c', pantryItemId: 'old' }),
      ],
      [item({ id: 'old', archivedAt: '2026-01-01T00:00:00Z' })],
    )
    expect(plan.lines).toEqual([])
    expect(plan.untracked.map((u) => u.lineId)).toEqual(['a', 'b', 'c'])
    expect(plan.untracked[0]).toEqual({ lineId: 'a', name: 'Lemons', qty: 3, unit: '' })
  })

  it('puts a level item on levelLines with its current level', () => {
    const plan = putAwayPlan([line()], [item({ trackingMode: 'level', qty: 0.5 })])
    expect(plan.lines).toEqual([])
    expect(plan.levelLines).toEqual([{ lineId: 'flour', pantryItemId: 'flour', name: 'Flour', currentLevel: 'half' }])
  })

  it('puts away the packages when the line is in the package unit', () => {
    const plan = putAwayPlan([line({ qty: 2, unit: 'pack' })], [item({ packageUnit: 'pack', packageContains: 200 })])
    expect(plan.lines[0]).toEqual({
      lineId: 'flour', pantryItemId: 'flour', name: 'Flour', unit: 'g',
      suggested: 400, packages: 2, checked: true, note: '2 packs of 200 g',
    })
  })

  it('treats a package line with no qty as one package', () => {
    const plan = putAwayPlan([line({ unit: 'pack' })], [item({ packageUnit: 'pack', packageContains: 200 })])
    expect(plan.lines[0]).toMatchObject({ suggested: 200, packages: 1, note: '1 pack of 200 g' })
  })

  it('rounds an item unit need up to whole packages, since the package is what arrived', () => {
    const plan = putAwayPlan([line({ qty: 700, unit: 'g' })], [item({ packageUnit: 'pack', packageContains: 400 })])
    expect(plan.lines[0]).toMatchObject({ suggested: 800, packages: 2, checked: true, note: '2 packs of 400 g' })
  })

  it('asks when a package is set but the line is in another family or has no qty', () => {
    const it = item({ packageUnit: 'pack', packageContains: 400 })
    for (const l of [line({ qty: 1, unit: 'ml' }), line({ qty: null, unit: 'g' })]) {
      expect(putAwayPlan([l], [it]).lines[0]).toMatchObject({
        suggested: null, packages: null, checked: false, note: 'check how much',
      })
    }
  })

  it('uses the line quantity when there is no package and the unit matches', () => {
    const plan = putAwayPlan([line({ qty: 500, unit: 'g' })], [item()])
    expect(plan.lines[0]).toMatchObject({ suggested: 500, packages: null, checked: true, note: null })
  })

  it('asks when there is no package and the quantity is missing or in another unit', () => {
    for (const l of [line({ qty: null, unit: 'g' }), line({ qty: 2, unit: 'cup' })]) {
      expect(putAwayPlan([l], [item()]).lines[0]).toMatchObject({ suggested: null, checked: false, note: 'check how much' })
    }
  })

  it('keeps counts whole', () => {
    const eggs = item({ id: 'egg', name: 'Egg', unit: '' })
    expect(putAwayPlan([line({ pantryItemId: 'egg', qty: 2.4, unit: '' })], [eggs]).lines[0]!.suggested).toBe(3)
    const cloves = item({ id: 'garlic', unit: 'clove', packageUnit: 'head', packageContains: 10 })
    expect(putAwayPlan([line({ pantryItemId: 'garlic', qty: 1.5, unit: 'head' })], [cloves]).lines[0]).toMatchObject({
      packages: 2, suggested: 20,
    })
  })

  it('merges two lines for one item by summing, and asks when either is unknown', () => {
    const it = item({ packageUnit: 'pack', packageContains: 200 })
    const merged = putAwayPlan([line({ id: 'x', qty: 1, unit: 'pack' }), line({ id: 'y', qty: 300, unit: 'g' })], [it])
    expect(merged.lines).toHaveLength(1)
    expect(merged.lines[0]).toMatchObject({ suggested: 600, packages: 3, note: '3 packs of 200 g' })
    const unsure = putAwayPlan([line({ id: 'x', qty: 1, unit: 'pack' }), line({ id: 'y', qty: 1, unit: 'ml' })], [it])
    expect(unsure.lines[0]).toMatchObject({ suggested: null, checked: false, note: 'check how much' })
  })
})
