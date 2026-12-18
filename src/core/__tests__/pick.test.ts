import { describe, expect, it } from 'vitest'
import type { CookLogEntry, Gap, PantryItem } from '../types'
import { RecipeCategory } from '../types'
import { categoriesOf, cuisinesOf, deal, dealtLine, lastCookedWords, livePasses, readinessWords, useUpExamples } from '../pick'
import type { Dealable } from '../pick'
import { readiness } from '../pantry'

const gap = (over: Partial<Gap> = {}): Gap => ({
  ingredientPosition: 0,
  ingredientName: 'Paprika',
  status: 'have',
  shortfall: null,
  unit: 'g',
  manual: false,
  optional: false,
  itemName: null,
  pantryItemId: 'x',
  ...over,
})
const have = gap()
const outOf = (name: string) => gap({ ingredientName: name, status: 'out', shortfall: 10, itemName: name })
const unknown = gap({ ingredientName: 'lard', status: 'have', manual: true, itemName: 'lard' })

const r = (id: string, over: Partial<Dealable> = {}): Dealable => ({
  id,
  title: id,
  category: 'dinner',
  cuisine: null,
  servings: 4,
  timeTotal: null,
  timeLabel: null,
  origin: 'manual',
  gaps: [have],
  ...over,
})
const cook = (recipeId: string, at: string): CookLogEntry => ({ id: 1, recipeId, title: recipeId, servings: 4, at })
const NOW = new Date('2026-12-18T18:00:00')

describe('deal', () => {
  it('deals ready first, then unsure, then short by how many short', () => {
    const deck = deal(
      [
        r('two-short', { gaps: [outOf('a'), outOf('b')] }),
        r('one-short', { gaps: [outOf('a')] }),
        r('unsure', { gaps: [unknown] }),
        r('ready'),
      ],
      [],
      {},
    )
    expect(deck.map((x) => x.id)).toEqual(['ready', 'unsure', 'one-short', 'two-short'])
  })
  it('breaks ties by least recently cooked, never cooked first, then title', () => {
    const deck = deal(
      [r('b'), r('a'), r('old'), r('recent')],
      [cook('recent', '2026-12-15T18:00:00Z'), cook('old', '2026-11-01T18:00:00Z'), cook('old', '2026-10-01T18:00:00Z')],
      {},
    )
    expect(deck.map((x) => x.id)).toEqual(['a', 'b', 'old', 'recent'])
  })
  it('leaves out passes', () => {
    expect(deal([r('a'), r('b')], [], {}, ['a']).map((x) => x.id)).toEqual(['b'])
  })
  it('narrows by category, any meaning every category', () => {
    const rs = [r('eggs', { category: 'breakfast' }), r('ragu')]
    expect(deal(rs, [], { category: 'breakfast' }).map((x) => x.id)).toEqual(['eggs'])
    expect(deal(rs, [], { category: 'any' })).toHaveLength(2)
    expect(deal(rs, [], {})).toHaveLength(2)
  })
  it('narrows by cuisine ignoring case, anywhere meaning every cuisine including none', () => {
    const rs = [r('ragu', { cuisine: 'Italian' }), r('paprikash', { cuisine: 'Hungarian' }), r('plain')]
    expect(deal(rs, [], { cuisine: 'italian' }).map((x) => x.id)).toEqual(['ragu'])
    expect(deal(rs, [], { cuisine: 'anywhere' })).toHaveLength(3)
    expect(deal(rs, [], { cuisine: 'Thai' })).toHaveLength(0)
  })
  it('deals candidates with the rest, by the same order', () => {
    const deck = deal([r('short', { gaps: [outOf('a')] }), r('larb', { origin: 'candidate', cuisine: 'Thai' })], [], {})
    expect(deck.map((x) => x.id)).toEqual(['larb', 'short'])
  })
})

describe('the choices', () => {
  it('lists cuisines once each in the order seen, without candidates', () => {
    const rs = [r('a', { cuisine: 'Italian' }), r('b', { cuisine: 'italian' }), r('c', { cuisine: 'Hungarian' }), r('d', { cuisine: 'Thai', origin: 'candidate' }), r('e')]
    expect(cuisinesOf(rs)).toEqual(['Italian', 'Hungarian'])
  })
  it('lists the categories the library has, in the enum order, without candidates', () => {
    const rs = [r('a', { category: 'dessert' }), r('b'), r('c', { category: 'snack', origin: 'candidate' })]
    expect(categoriesOf(rs, RecipeCategory.options)).toEqual(['dinner', 'dessert'])
  })
})

describe('the dealt line', () => {
  it('says ready', () => {
    expect(readinessWords(readiness([have]))).toBe('Ready.')
  })
  it('names what is short, three at most, in the pantry item name', () => {
    expect(readinessWords(readiness([outOf('paprika'), outOf('wax peppers')]))).toBe('Short paprika and wax peppers.')
    expect(readinessWords(readiness([outOf('a'), outOf('b'), outOf('c'), outOf('d')]))).toBe('Short a, b and c, and 1 more.')
  })
  it('says probably fine with the line to check', () => {
    expect(readinessWords(readiness([unknown]))).toBe('Probably fine. Check the lard.')
  })
  it('puts readiness, then time, then the last cook, then the cuisine when asked', () => {
    const paprikash = r('paprikash', { cuisine: 'Hungarian', timeLabel: '1 h 45 min, 30 min hands on', gaps: [outOf('paprika')] })
    const cooks = [cook('paprikash', '2026-11-20T18:00:00')]
    expect(dealtLine(paprikash, cooks, NOW, { sayCuisine: true })).toBe('Short paprika. 1 h 45 min, 30 min hands on. Last cooked in November. Hungarian.')
    expect(dealtLine(paprikash, cooks, NOW, { sayCuisine: false })).toBe('Short paprika. 1 h 45 min, 30 min hands on. Last cooked in November.')
    expect(dealtLine(r('plain'), [], NOW, { sayCuisine: true })).toBe('Ready.')
  })
  it('says when, in the house words', () => {
    expect(lastCookedWords('2026-12-18T12:00:00', NOW)).toBe('Last cooked today.')
    expect(lastCookedWords('2026-12-17T12:00:00', NOW)).toBe('Last cooked yesterday.')
    expect(lastCookedWords('2026-12-15T12:00:00', NOW)).toBe('Last cooked on Tuesday.')
    expect(lastCookedWords('2026-11-02T12:00:00', NOW)).toBe('Last cooked in November.')
    expect(lastCookedWords('2025-11-02T12:00:00', NOW)).toBe('Last cooked in November 2025.')
  })
})

describe('passes', () => {
  it('keeps a pass for seven days and forgets it after', () => {
    const passes = { fresh: '2026-12-15T18:00:00', stale: '2026-12-10T18:00:00', junk: 'no' }
    expect(Object.keys(livePasses(passes, NOW))).toEqual(['fresh'])
  })
})

describe('use it up', () => {
  const item = (id: string, qty: number, par: number, over: Partial<PantryItem> = {}): PantryItem => ({
    id,
    name: id,
    qty,
    unit: 'g',
    par,
    category: 'produce',
    location: 'fridge',
    tags: [],
    trackingMode: 'quantity',
    packageUnit: null,
    packageContains: null,
    archivedAt: null,
    ...over,
  })
  it('ranks in-stock quantity items by how far over their low mark they are', () => {
    const xs = useUpExamples(
      [
        item('thighs', 3000, 500),
        item('onions', 6, 2),
        item('low', 2, 2),
        item('out', 0, 1),
        item('level', 1, 0.25, { trackingMode: 'level' }),
        item('nopar', 900, 0),
        item('removed', 99, 1, { archivedAt: '2026-01-01' }),
      ],
      3,
    )
    expect(xs.map((i) => i.id)).toEqual(['thighs', 'onions', 'nopar'])
  })
})
