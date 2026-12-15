import { describe, expect, it } from 'vitest'
import { matchItem, singularName, unitOf, alternatives, asPackageOf } from '../match'

const it_ = (name: string, archivedAt: string | null = null) => ({ name, archivedAt })
const names = (r: { name: string } | null) => r?.name ?? null

describe('matchItem tiers', () => {
  const items = [it_('Yellow onions'), it_('Carrots'), it_('Baby carrots'), it_('Garlic')]
  it('matches the exact name, case blind', () => {
    expect(names(matchItem(items, 'garlic'))).toBe('Garlic')
  })
  it('matches the other number', () => {
    expect(names(matchItem(items, 'carrot'))).toBe('Carrots')
    expect(names(matchItem([it_('Tomatoes')], 'tomato'))).toBe('Tomatoes')
  })
  it('matches the one item whose name ends with the typed words', () => {
    expect(names(matchItem(items, 'onions'))).toBe('Yellow onions')
  })
  it('matches typed words as a contiguous run inside a longer name', () => {
    const one = [it_('Bone-in chicken thighs and drumsticks'), it_('Rice')]
    expect(names(matchItem(one, 'chicken thighs'))).toBe('Bone-in chicken thighs and drumsticks')
    expect(matchItem(one, 'thighs chicken')).toBeNull()
  })
  it('returns null when nothing fits or two items fit', () => {
    expect(matchItem(items, 'butter')).toBeNull()
    expect(matchItem([it_('Red onions'), it_('Spring onions')], 'onions')).toBeNull()
    expect(matchItem([it_('Bone-in chicken thighs and legs'), it_('Boneless chicken thighs and skin')], 'chicken thighs')).toBeNull()
  })
  it('returns null for an empty name', () => {
    expect(matchItem(items, '  ')).toBeNull()
  })
})

describe('matchItem aliases', () => {
  it('finds Parmigiano Reggiano from parmesan', () => {
    expect(names(matchItem([it_('Parmigiano Reggiano'), it_('Cheddar')], 'parmesan'))).toBe('Parmigiano Reggiano')
  })
  it('treats scallion, green onion and spring onion alike', () => {
    expect(names(matchItem([it_('Green onions')], 'scallions'))).toBe('Green onions')
    expect(names(matchItem([it_('Scallions')], 'spring onion'))).toBe('Scallions')
  })
  it('keeps the plain suffix match for green onions', () => {
    expect(names(matchItem([it_('Green onions'), it_('Rice')], 'onion'))).toBe('Green onions')
  })
  it('maps cilantro and coriander, zucchini and courgette, eggplant and aubergine', () => {
    expect(names(matchItem([it_('Cilantro')], 'coriander'))).toBe('Cilantro')
    expect(names(matchItem([it_('Zucchini')], 'courgettes'))).toBe('Zucchini')
    expect(names(matchItem([it_('Aubergine')], 'eggplant'))).toBe('Aubergine')
  })
  it('maps capsicum, bell pepper, garbanzo, chickpea, rocket, arugula, icing sugar', () => {
    expect(names(matchItem([it_('Bell peppers')], 'capsicum'))).toBe('Bell peppers')
    expect(names(matchItem([it_('Chickpeas')], 'garbanzo'))).toBe('Chickpeas')
    expect(names(matchItem([it_('Arugula')], 'rocket'))).toBe('Arugula')
    expect(names(matchItem([it_('Powdered sugar')], 'icing sugar'))).toBe('Powdered sugar')
    expect(names(matchItem([it_('Powdered sugar')], "confectioners sugar"))).toBe('Powdered sugar')
  })
  it('does not call coriander seed cilantro', () => {
    expect(matchItem([it_('Cilantro')], 'coriander seed')).toBeNull()
  })
})

describe('matchItem live before removed', () => {
  it('prefers a live item in the same tier', () => {
    const items = [it_('Carrots', '2026-01-01'), it_('Carrots')]
    expect(matchItem(items, 'carrots')).toBe(items[1])
  })
  it('returns a removed match when it is the only one', () => {
    const items = [it_('Chicken nuggets', '2026-01-01')]
    expect(matchItem(items, 'chicken nuggets')).toBe(items[0])
  })
  it('lets a live suffix match lose to a removed exact match', () => {
    const items = [it_('Baby carrots'), it_('Carrots', '2026-01-01')]
    expect(matchItem(items, 'carrots')).toBe(items[1])
  })
})

describe('matchItem suffix: false', () => {
  const items = [it_('Yellow onions'), it_('Bone-in chicken thighs and legs')]
  it('stops after the exact and number tiers', () => {
    expect(matchItem(items, 'onions', { suffix: false })).toBeNull()
    expect(matchItem(items, 'chicken thighs', { suffix: false })).toBeNull()
    expect(names(matchItem(items, 'yellow onion', { suffix: false }))).toBe('Yellow onions')
  })
})

describe('singularName and unitOf', () => {
  it('singularises each word', () => {
    expect(singularName('Yellow Onions')).toBe('yellow onion')
    expect(singularName('tomatoes')).toBe('tomato')
    expect(singularName('berries')).toBe('berry')
  })
  it('names known units, strips plurals, and maps count aliases to the bare unit', () => {
    expect(unitOf('g')).toBe('g')
    expect(unitOf('bags')).toBe('bag')
    expect(unitOf('cloves')).toBe('clove')
    expect(unitOf('ct')).toBe('')
    expect(unitOf('lemons')).toBeNull()
  })
})

describe('the plain one wins a tie', () => {
  it('butter is Unsalted butter, not Peanut butter', () => {
    expect(names(matchItem([it_('Peanut butter'), it_('Unsalted butter')], 'butter'))).toBe('Unsalted butter')
  })
  it('flour is All purpose flour, salt is the kosher salt', () => {
    expect(names(matchItem([it_('Bread flour'), it_('All purpose flour')], 'flour'))).toBe('All purpose flour')
    expect(names(matchItem([it_('Flaky sea salt'), it_('Diamond Crystal kosher salt')], 'salt'))).toBe('Diamond Crystal kosher salt')
  })
  it('still returns null when neither, or both, are plain', () => {
    expect(matchItem([it_('Baby carrots'), it_('Rainbow carrots')], 'carrots')).toBeNull()
    expect(matchItem([it_('Large eggs'), it_('Fresh eggs')], 'eggs')).toBeNull()
  })
})

describe('alternatives', () => {
  it('splits the stand-ins a line offers, in either spelling', () => {
    expect(alternatives('lard, or neutral oil')).toEqual(['lard', 'neutral oil'])
    expect(alternatives('sharp cheddar or gruyere, grated')).toEqual(['sharp cheddar', 'gruyere'])
    expect(alternatives('chives or scallion greens, sliced')).toEqual(['chives', 'scallion greens'])
  })
  it('leaves an "or" inside a note alone', () => {
    expect(alternatives('ground pork, shoulder or belly')).toEqual(['ground pork'])
    expect(alternatives('all purpose flour')).toEqual(['all purpose flour'])
  })
})

describe('asPackageOf', () => {
  const butter = { id: 'b', name: 'Unsalted butter', packageUnit: 'stick', archivedAt: null }
  const flour = { id: 'f', name: 'Flour', packageUnit: 'bag', archivedAt: null }
  it('reads "sticks butter" as sticks of the butter', () => {
    expect(asPackageOf([butter, flour], 'sticks butter')).toEqual({ item: butter, packageUnit: 'stick' })
    expect(asPackageOf([butter, flour], 'stick of butter')?.item.id).toBe('b')
  })
  it('is null when the word is not that item\'s package, or nothing follows it', () => {
    expect(asPackageOf([butter, flour], 'bags butter')).toBeNull()
    expect(asPackageOf([butter, flour], 'sticks')).toBeNull()
    expect(asPackageOf([{ ...butter, archivedAt: '2026-01-01' }], 'sticks butter')).toBeNull()
  })
})
