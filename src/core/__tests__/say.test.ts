import { describe, expect, it } from 'vitest'
import { AMOUNT_WORDS, parseSay } from '../say'

describe('parseSay', () => {
  it('cooked', () => {
    expect(parseSay('cooked paprikash')).toEqual({ kind: 'cooked', query: 'paprikash' })
    expect(parseSay('Made the chicken paprikash.')).toEqual({ kind: 'cooked', query: 'chicken paprikash' })
  })
  it('low', () => {
    for (const s of ['low', 'low?', "what's low", 'what is low?', "what's running low", 'Whats low']) {
      expect(parseSay(s)).toEqual({ kind: 'low' })
    }
  })
  it('dinner', () => {
    for (const s of ['what can I make', 'what can I cook tonight?', "what's for dinner", 'what should I cook', 'dinner', 'dinner?']) {
      expect(parseSay(s)).toEqual({ kind: 'dinner' })
    }
  })
  it('used with a portion', () => {
    expect(parseSay('used all the garlic')).toEqual({ kind: 'used', name: 'garlic', qty: null, unit: '', portion: 'all' })
    expect(parseSay('used most of the butter')).toMatchObject({ name: 'butter', portion: 'most' })
    expect(parseSay('used half of my cream')).toMatchObject({ name: 'cream', portion: 'half' })
    expect(parseSay('used some of the rice')).toMatchObject({ name: 'rice', portion: 'some' })
    expect(parseSay('used half a lemon')).toMatchObject({ name: 'lemon', portion: 'half' })
  })
  it('used with an amount or nothing', () => {
    expect(parseSay('used 2 lemons')).toEqual({ kind: 'used', name: 'lemons', qty: 2, unit: '', portion: null })
    expect(parseSay('used 200 g flour')).toEqual({ kind: 'used', name: 'flour', qty: 200, unit: 'g', portion: null })
    expect(parseSay('used the garlic')).toEqual({ kind: 'used', name: 'garlic', qty: null, unit: '', portion: null })
  })
  it('finished and ate', () => {
    expect(parseSay('finished the milk')).toEqual({ kind: 'used', name: 'milk', qty: null, unit: '', portion: 'all' })
    expect(parseSay('ate the leftovers')).toEqual({ kind: 'used', name: 'leftovers', qty: null, unit: '', portion: null })
  })
  it('out', () => {
    for (const s of ['out of lemons', 'no more lemons', 'no lemons left', 'lemons is gone', 'the lemons are all gone', 'lemons all gone', 'lemons gone']) {
      expect(parseSay(s)).toEqual({ kind: 'out', name: 'lemons' })
    }
  })
  it('have', () => {
    expect(parseSay('I have 9 carrots')).toEqual({ kind: 'have', name: 'carrots', qty: 9, unit: '' })
    expect(parseSay('have 2 kg rice')).toEqual({ kind: 'have', name: 'rice', qty: 2, unit: 'kg' })
    expect(parseSay('9 carrots left')).toEqual({ kind: 'have', name: 'carrots', qty: 9, unit: '' })
    expect(parseSay('there are 3 eggs')).toEqual({ kind: 'have', name: 'eggs', qty: 3, unit: '' })
    expect(parseSay('there is 1 jar paprika')).toEqual({ kind: 'have', name: 'paprika', qty: 1, unit: 'jar' })
    expect(parseSay('set paprika to 3 jars')).toEqual({ kind: 'have', name: 'paprika', qty: 3, unit: 'jar' })
    expect(parseSay('set eggs to 12')).toEqual({ kind: 'have', name: 'eggs', qty: 12, unit: '' })
    expect(parseSay('flour is 500 g')).toEqual({ kind: 'have', name: 'flour', qty: 500, unit: 'g' })
  })
  it('remove', () => {
    for (const s of ['remove chicken nuggets', 'delete chicken nuggets', 'drop chicken nuggets', "don't keep chicken nuggets", 'do not keep chicken nuggets', 'stop tracking chicken nuggets', 'remove chicken nuggets from the pantry']) {
      expect(parseSay(s)).toEqual({ kind: 'remove', name: 'chicken nuggets' })
    }
  })
  it('howmuch', () => {
    expect(parseSay('how much paprika')).toEqual({ kind: 'howmuch', name: 'paprika' })
    expect(parseSay('how much paprika do I have?')).toEqual({ kind: 'howmuch', name: 'paprika' })
    expect(parseSay('how many eggs are there')).toEqual({ kind: 'howmuch', name: 'eggs' })
    expect(parseSay('how many eggs left?')).toEqual({ kind: 'howmuch', name: 'eggs' })
    expect(parseSay('do I have lemons')).toEqual({ kind: 'howmuch', name: 'lemons' })
    expect(parseSay('do I have any lemons?')).toEqual({ kind: 'howmuch', name: 'lemons' })
    expect(parseSay('have I got any lemons')).toEqual({ kind: 'howmuch', name: 'lemons' })
    expect(parseSay('any lemons?')).toEqual({ kind: 'howmuch', name: 'lemons' })
    expect(parseSay('olive oil?')).toEqual({ kind: 'howmuch', name: 'olive oil' })
  })
  it('list', () => {
    expect(parseSay('add paprika to the list')).toEqual({ kind: 'list', name: 'paprika', qty: null, unit: '' })
    expect(parseSay('add 2 lemons to the list')).toEqual({ kind: 'list', name: 'lemons', qty: 2, unit: '' })
    expect(parseSay('put a bag of spinach on the list')).toEqual({ kind: 'list', name: 'spinach', qty: 1, unit: 'bag' })
    expect(parseSay('need lemons')).toEqual({ kind: 'list', name: 'lemons', qty: null, unit: '' })
    expect(parseSay('buy 500 g butter')).toEqual({ kind: 'list', name: 'butter', qty: 500, unit: 'g' })
    expect(parseSay('list 3 onions')).toEqual({ kind: 'list', name: 'onions', qty: 3, unit: '' })
    expect(parseSay('2 lemons for the list')).toEqual({ kind: 'list', name: 'lemons', qty: 2, unit: '' })
  })
  it('add', () => {
    expect(parseSay('3 lemons')).toEqual({ kind: 'add', name: 'lemons', qty: 3, unit: '', level: null })
    expect(parseSay('500 g flour')).toEqual({ kind: 'add', name: 'flour', qty: 500, unit: 'g', level: null })
    expect(parseSay('2 bags')).toEqual({ kind: 'add', name: 'bags', qty: 2, unit: '', level: null })
    expect(parseSay('an onion')).toEqual({ kind: 'add', name: 'onion', qty: 1, unit: '', level: null })
    expect(parseSay('one can of tomatoes')).toEqual({ kind: 'add', name: 'tomatoes', qty: 1, unit: 'can', level: null })
    expect(parseSay('a bag of spinach')).toEqual({ kind: 'add', name: 'spinach', qty: 1, unit: 'bag', level: null })
    expect(parseSay('two cans of tomatoes')).toMatchObject({ qty: 2, unit: 'can' })
    expect(parseSay('twelve eggs')).toMatchObject({ qty: 12, name: 'eggs' })
    expect(parseSay('half a bottle of white wine vinegar')).toEqual({ kind: 'add', name: 'white wine vinegar', qty: 1, unit: 'bottle', level: 'half' })
    expect(parseSay('half a lemon')).toEqual({ kind: 'add', name: 'lemon', qty: 1, unit: '', level: 'half' })
    expect(parseSay('a full jar of paprika')).toEqual({ kind: 'add', name: 'paprika', qty: 1, unit: 'jar', level: 'full' })
    expect(parseSay('a bit of saffron')).toEqual({ kind: 'add', name: 'saffron', qty: 1, unit: '', level: 'low' })
    expect(parseSay('a little cumin')).toEqual({ kind: 'add', name: 'cumin', qty: 1, unit: '', level: 'low' })
    expect(parseSay('1.5 kg chicken thighs')).toEqual({ kind: 'add', name: 'chicken thighs', qty: 1.5, unit: 'kg', level: null })
    expect(parseSay('half a dozen eggs')).toMatchObject({ qty: 6, unit: '', name: 'eggs' })
  })
  it('drops the, some and my from a name, and keeps case words otherwise', () => {
    expect(parseSay('USED THE Garlic')).toMatchObject({ name: 'Garlic' })
    expect(parseSay('I have 3 cans of the tomatoes')).toMatchObject({ name: 'tomatoes', unit: 'can' })
  })
  it('flags a fraction of a countable thing', () => {
    expect(parseSay('2.5 lemons')).toMatchObject({ kind: 'add', qty: 2.5, error: 'Whole numbers for lemons' })
    expect(parseSay('I have 1.5 cans tomatoes')).toMatchObject({ kind: 'have', error: 'Whole numbers for can' })
    expect(parseSay('need 0.5 onions')).toMatchObject({ kind: 'list', error: 'Whole numbers for onions' })
    expect(parseSay('1.5 kg rice')).not.toHaveProperty('error')
  })
  it('collapses whitespace and strips a trailing period', () => {
    expect(parseSay('  used   the   garlic. ')).toMatchObject({ kind: 'used', name: 'garlic' })
  })
  it('exposes amount words', () => {
    expect(AMOUNT_WORDS.one).toBe(1)
    expect(AMOUNT_WORDS.twelve).toBe(12)
  })
  it('is a lookup for anything else', () => {
    for (const s of ['paprika', 'chicken paprikash', "what's in the fridge?", 'hello there', 'add milk', '']) {
      expect(parseSay(s).kind).toBe('lookup')
    }
    expect(parseSay('  paprika ')).toEqual({ kind: 'lookup', query: 'paprika' })
  })
})

describe('signs, as the item page says them', () => {
  it('-2 lemons is used 2 lemons', () => {
    expect(parseSay('-2 lemons')).toMatchObject({ kind: 'used', name: 'lemons', qty: 2, unit: '' })
  })
  it('+2 lemons is 2 lemons', () => {
    expect(parseSay('+2 lemons')).toMatchObject({ kind: 'add', name: 'lemons', qty: 2, unit: '' })
  })
  it('-200 g flour keeps the unit', () => {
    expect(parseSay('-200 g flour')).toMatchObject({ kind: 'used', name: 'flour', qty: 200, unit: 'g' })
  })
})

describe('a new jar', () => {
  it('a new jar of paprika is a full jar', () => {
    expect(parseSay('a new jar of paprika')).toMatchObject({ kind: 'add', name: 'paprika', qty: 1, unit: 'jar', level: 'full' })
  })
})
