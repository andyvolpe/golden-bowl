import { describe, expect, it } from 'vitest'
import { UNIT_FAMILIES, Unit, normalizeUnit } from '../types'
import { assertWhole, conv, family, fmtAmt, fmtQty, isCount, isCountUnit, pluralUnit, roundUnit } from '../units'

describe('family', () => {
  it('classifies units', () => {
    expect(family('g')).toBe('mass')
    expect(family('tbsp')).toBe('volume')
    expect(family('')).toBe('count')
    expect(family('clove')).toBe('count')
    expect(family('furlong')).toBeNull()
    expect(isCount('head')).toBe(true)
    expect(isCount('ml')).toBe(false)
  })

  it('counts what a cook counts, each with a plural', () => {
    const counts = ['', 'clove', 'bunch', 'bag', 'box', 'jar', 'loaf', 'bottle', 'pack', 'head', 'stalk', 'slice', 'can', 'carton', 'dozen', 'piece']
    for (const u of counts) {
      expect(UNIT_FAMILIES.count, u).toContain(u)
      expect(family(u), u).toBe('count')
      expect(Unit.parse(u), u).toBe(u)
    }
    expect(pluralUnit('carton', 2)).toBe('cartons')
    expect(pluralUnit('piece', 2)).toBe('pieces')
    expect(pluralUnit('pack', 2)).toBe('packs')
    expect(pluralUnit('stalk', 3)).toBe('stalks')
    expect(pluralUnit('stalk', 1)).toBe('stalk')
    expect(fmtQty(3, 'stalk')).toBe('3 stalks')
    expect(fmtAmt(2, 'piece')).toBe('2 pieces')
    expect(normalizeUnit('pieces')).toBe('piece')
    expect(normalizeUnit('each')).toBe('')
  })
})

describe('conv', () => {
  it('converts within mass', () => {
    expect(conv(1500, 'g', 'kg')).toBe(1.5)
    expect(conv(1, 'oz', 'g')).toBeCloseTo(28.3495, 4)
    expect(conv(2, 'lb', 'g')).toBeCloseTo(907.184, 3)
  })
  it('converts within volume', () => {
    expect(conv(3, 'tsp', 'tbsp')).toBeCloseTo(1, 3)
    expect(conv(16, 'tbsp', 'cup')).toBeCloseTo(1, 3)
    expect(conv(1, 'cup', 'tsp')).toBeCloseTo(48, 1)
    expect(conv(1500, 'ml', 'l')).toBe(1.5)
    expect(conv(1, 'fl oz', 'ml')).toBeCloseTo(29.5735, 4)
  })
  it('returns the amount for the same unit', () => {
    expect(conv(7, 'g', 'g')).toBe(7)
    expect(conv(3, 'clove', 'clove')).toBe(3)
  })
  it('refuses cross-family conversion', () => {
    expect(conv(1, 'tbsp', 'g')).toBeNull()
    expect(conv(1, 'clove', 'g')).toBeNull()
    expect(conv(1, 'g', 'ml')).toBeNull()
    expect(conv(1, '', 'g')).toBeNull()
  })
  it('converts count units only to themselves', () => {
    expect(conv(6, 'clove', 'head')).toBeNull()
    expect(conv(1, 'head', 'clove')).toBeNull()
    expect(conv(1, 'can', 'jar')).toBeNull()
  })
  it('treats dozen as twelve bare units and back', () => {
    expect(conv(1, 'dozen', '')).toBe(12)
    expect(conv(24, '', 'dozen')).toBe(2)
    expect(conv(1, 'dozen', 'clove')).toBeNull()
  })
  it('returns null for unknown units', () => {
    expect(conv(1, 'furlong', 'furlong')).toBeNull()
    expect(conv(1, 'g', 'furlong')).toBeNull()
  })
})

describe('roundUnit', () => {
  it('rounds countables to whole with a floor of one', () => {
    expect(roundUnit(3.6, 'clove')).toBe(4)
    expect(roundUnit(0.4, '')).toBe(1)
    expect(roundUnit(1.2, '')).toBe(1)
    expect(roundUnit(0.8, '')).toBe(1)
  })
  it('keeps zero at zero', () => {
    expect(roundUnit(0, '')).toBe(0)
    expect(roundUnit(0, 'g')).toBe(0)
  })
  it('rounds tsp and tbsp to the nearest quarter', () => {
    expect(roundUnit(2.5, 'tsp')).toBe(2.5)
    expect(roundUnit(2.4, 'tsp')).toBe(2.5)
    expect(roundUnit(0.9, 'tbsp')).toBe(1)
    expect(roundUnit(0.05, 'tsp')).toBe(0.25)
  })
  it('rounds cups to the nearest eighth', () => {
    expect(roundUnit(0.67, 'cup')).toBe(0.625)
    expect(roundUnit(1.3, 'cup')).toBe(1.25)
  })
  it('rounds g and ml to whole above 10 and one decimal below', () => {
    expect(roundUnit(123.4, 'g')).toBe(123)
    expect(roundUnit(1587.5, 'g')).toBe(1588)
    expect(roundUnit(4.26, 'ml')).toBe(4.3)
  })
})

describe('fmtAmt', () => {
  it('renders null as to taste', () => {
    expect(fmtAmt(null, '')).toBe('to taste')
    expect(fmtAmt(null, 'g')).toBe('to taste')
  })
  it('renders cooks fractions for tsp, tbsp, cup', () => {
    expect(fmtAmt(0.5, 'tsp')).toBe('1/2 tsp')
    expect(fmtAmt(1.25, 'cup')).toBe('1 1/4 cup')
    expect(fmtAmt(0.667, 'cup')).toBe('2/3 cup')
    expect(fmtAmt(0.333, 'tbsp')).toBe('1/3 tbsp')
    expect(fmtAmt(2, 'tbsp')).toBe('2 tbsp')
    expect(fmtAmt(1.99, 'tsp')).toBe('2 tsp')
  })
  it('renders metric as decimals', () => {
    expect(fmtAmt(340, 'g')).toBe('340 g')
    expect(fmtAmt(1.5, 'kg')).toBe('1.5 kg')
    expect(fmtAmt(2.5, 'ml')).toBe('2.5 ml')
  })
  it('renders count as whole numbers with pluralised units', () => {
    expect(fmtAmt(6, '')).toBe('6')
    expect(fmtAmt(2, 'clove')).toBe('2 cloves')
    expect(fmtAmt(1, 'clove')).toBe('1 clove')
    expect(fmtAmt(3.6, 'clove')).toBe('4 cloves')
    expect(fmtAmt(2, 'loaf')).toBe('2 loaves')
  })
})

describe('fmtQty', () => {
  it('uses no fractions and a unit suffix', () => {
    expect(fmtQty(300, 'g')).toBe('300 g')
    expect(fmtQty(6, '')).toBe('6')
    expect(fmtQty(3, 'clove')).toBe('3 cloves')
    expect(fmtQty(1, 'clove')).toBe('1 clove')
    expect(fmtQty(1.5, 'cup')).toBe('1.50 cup')
  })
  it('renders count-family quantities with no decimals', () => {
    expect(fmtQty(20, 'clove')).toBe('20 cloves')
    expect(fmtQty(2.4, 'bag')).toBe('2 bags')
    expect(fmtQty(3.2, '')).toBe('3')
  })
})

describe('isCountUnit and assertWhole', () => {
  it('knows the count family, including the bare unit', () => {
    expect(isCountUnit('')).toBe(true)
    expect(isCountUnit('clove')).toBe(true)
    expect(isCountUnit('g')).toBe(false)
  })
  it('throws for a fractional count and passes whole counts and measured units', () => {
    expect(() => assertWhole(3.6, 'clove')).toThrow(/whole/)
    expect(() => assertWhole(1.2, '')).toThrow(/whole/)
    expect(() => assertWhole(3, 'clove')).not.toThrow()
    expect(() => assertWhole(0.1 + 0.2 + 2.7, '')).not.toThrow()
    expect(() => assertWhole(1.5, 'g')).not.toThrow()
  })
})
