import { describe, expect, it } from 'vitest'
import { bakingWarnings } from '../warnings'
import { loadRecipes } from './helpers'

const base = loadRecipes()['brown-butter-rice-krispie-treats']!
const ing = (name: string, amount: number, unit: string) => ({
  position: 0, name, amount, unit, note: '', optional: false, group: '', pantryItemId: null,
})

describe('bakingWarnings', () => {
  it('warns on a baking ingredient in cups', () => {
    const w = bakingWarnings({ ...base, category: 'baking', ingredients: [ing('flour', 1, 'cup')], steps: [] })
    expect(w).toHaveLength(1)
    expect(w[0]).toContain('flour')
  })
  it('does not warn on tsp, tbsp, or pinch', () => {
    const r = { ...base, category: 'baking' as const, steps: [], ingredients: [ing('salt', 1, 'tsp'), ing('oil', 1, 'tbsp'), ing('mace', 1, 'pinch')] }
    expect(bakingWarnings(r)).toEqual([])
  })
  it('warns on a step body repeating an ingredient amount, naming the step title', () => {
    const w = bakingWarnings({ ...base, category: 'baking' })
    expect(w.some((x) => x.includes('Melt the marshmallow') || x.includes('"'))).toBe(true)
    const step = base.steps.find((s) => /\b340\b/.test(s.body))!
    expect(w.some((x) => x.includes(step.title))).toBe(true)
  })
  it('does not match numbers inside other numbers', () => {
    const r = { ...base, category: 'baking' as const, ingredients: [ing('x', 34, 'g')], steps: [{ position: 0, title: 'T', body: 'Use 340 g.', timerSeconds: null, ingredientPositions: [] }] }
    expect(bakingWarnings(r)).toEqual([])
  })
  it('gives no warnings for a dinner recipe', () => {
    const dinner = loadRecipes()['chicken-paprikash']!
    expect(bakingWarnings({ ...dinner, ingredients: [ing('stock', 2, 'cup')] })).toEqual([])
  })
  it('gives none for a dessert recipe even with matching amounts', () => {
    expect(bakingWarnings(base)).toEqual([])
  })
})
