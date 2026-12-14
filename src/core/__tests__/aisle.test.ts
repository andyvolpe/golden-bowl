import { describe, expect, it } from 'vitest'
import { aisleFor } from '../aisle'

const cases: [string, string, string][] = [
  ['Chicken thighs', 'meat', 'fridge'],
  ['ground beef', 'meat', 'fridge'],
  ['Yellow onions', 'produce', 'pantry'],
  ['Russet potatoes', 'produce', 'pantry'],
  ['spinach', 'produce', 'fridge'],
  ['bell pepper', 'produce', 'fridge'],
  ['Parmigiano Reggiano', 'dairy', 'fridge'],
  ['large eggs', 'dairy', 'fridge'],
  ['white wine vinegar', 'condiment', 'pantry'],
  ['soy sauce', 'condiment', 'pantry'],
  ['smoked paprika', 'spice', 'pantry'],
  ['black peppercorns', 'spice', 'pantry'],
  ['red pepper flakes', 'spice', 'pantry'],
  ['kosher salt', 'spice', 'pantry'],
  ['ground cumin', 'spice', 'pantry'],
  ['all purpose flour', 'baking', 'pantry'],
  ['frozen peas', 'frozen', 'freezer'],
  ['basmati rice', 'pantry', 'pantry'],
  ['chicken stock', 'pantry', 'pantry'],
]

describe('aisleFor', () => {
  it.each(cases)('%s is %s in the %s', (name, category, location) => {
    expect(aisleFor(name)).toEqual({ category, location })
  })
  it('matches whole words only', () => {
    expect(aisleFor('eggplant').category).not.toBe('dairy')
    expect(aisleFor('cream of tartar-free mix').category).toBe('dairy')
  })
  it('is case blind', () => {
    expect(aisleFor('SALMON')).toEqual({ category: 'meat', location: 'fridge' })
  })
})
