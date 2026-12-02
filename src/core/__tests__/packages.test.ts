import { describe, expect, it } from 'vitest'
import { LEVEL_PAR, LEVEL_VALUES, TYPICAL_PACKAGES, levelFromQty, lookupPackage, packageDefaultsFor, qtyFromLevel } from '../packages'
import { slugify } from '../slug'

describe('lookupPackage', () => {
  it('matches by name', () => {
    expect(lookupPackage('White wine vinegar', 'condiment', 'ml')).toEqual({ unit: 'bottle', contains: 500 })
    expect(lookupPackage('Garlic', 'produce', 'clove')).toEqual({ unit: 'head', contains: 10 })
    expect(lookupPackage('Large eggs', 'dairy', '')).toEqual({ unit: 'dozen', contains: 12 })
  })
  it('falls back to the category default', () => {
    expect(lookupPackage('Sweet paprika', 'spice', 'g')).toEqual({ unit: 'jar', contains: 50 })
  })
  it('converts contains into the requested unit within a family', () => {
    expect(lookupPackage('Olive oil', 'pantry', 'l')).toEqual({ unit: 'bottle', contains: 0.75 })
  })
  it('returns null when nothing matches', () => {
    expect(lookupPackage('Mystery', 'other', 'g')).toBeNull()
  })
  it('returns null rather than guessing across families', () => {
    expect(lookupPackage('Garlic', 'produce', 'g')).toBeNull()
    expect(lookupPackage('White wine vinegar', 'condiment', 'g')).toBeNull()
  })
  it('does not match part of a longer word', () => {
    expect(lookupPackage('Eggplant', 'produce', '')).toBeNull()
  })
  it('carries every required table entry', () => {
    expect(TYPICAL_PACKAGES.length).toBeGreaterThanOrEqual(22)
  })
})

describe('tracking defaults and levels', () => {
  it('defaults spice and condiment to level, others to quantity', () => {
    expect(packageDefaultsFor('spice').trackingMode).toBe('level')
    expect(packageDefaultsFor('condiment').trackingMode).toBe('level')
    expect(packageDefaultsFor('meat').trackingMode).toBe('quantity')
    expect(packageDefaultsFor('spice').packageUnit).toBe('jar')
    expect(packageDefaultsFor('condiment').packageUnit).toBe('jar')
    expect(packageDefaultsFor('other').packageUnit).toBe('package')
  })
  it('maps levels to quantities and back', () => {
    expect(LEVEL_VALUES).toEqual({ full: 1, half: 0.5, low: 0.25, out: 0 })
    expect(LEVEL_PAR).toBe(0.25)
    expect(qtyFromLevel('half')).toBe(0.5)
    expect(levelFromQty(0.5)).toBe('half')
    expect(levelFromQty(1)).toBe('full')
    expect(levelFromQty(0.25)).toBe('low')
    expect(levelFromQty(0)).toBe('out')
    expect(levelFromQty(0.05)).toBe('low')
    expect(levelFromQty(0.8)).toBe('full')
  })
})

describe('slugify', () => {
  it('lowercases and hyphenates', () => {
    expect(slugify('White Wine Vinegar!')).toBe('white-wine-vinegar')
    expect(slugify('  --Crème fraîche  ')).toBe('creme-fraiche')
    expect(slugify('Mac & Cheese')).toBe('mac-cheese')
  })
})
