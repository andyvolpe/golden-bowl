import { describe, expect, it } from 'vitest'
import { buyable } from '../shopping'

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
