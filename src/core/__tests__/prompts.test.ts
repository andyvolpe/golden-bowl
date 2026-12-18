import { describe, expect, it } from 'vitest'
import { PROMPTS, promptText, type PromptName } from '../prompts'

const names = Object.keys(PROMPTS) as PromptName[]

describe('prompts', () => {
  it('has the five prompts, each with a title and a description', () => {
    expect(names.sort()).toEqual(['cook_tonight', 'order_list', 'pick_more', 'plan_and_shop_week', 'plan_week'])
    for (const n of names) {
      expect(PROMPTS[n].title).toBeTruthy()
      expect(PROMPTS[n].description).toBeTruthy()
    }
  })

  it('cook_tonight names recipe_gaps, recipe_save and shopping_list_add, and takes a mood', () => {
    const t = promptText('cook_tonight', { mood: 'something quick' })
    for (const tool of ['pantry_list', 'recipe_gaps', 'recipe_save', 'shopping_list_add']) expect(t).toContain(tool)
    expect(t).toContain('something quick')
  })

  it('plan_week names the dinner and list tools and defaults to five nights', () => {
    const t = promptText('plan_week')
    for (const tool of ['dinner_list', 'dinner_set', 'cook_log_list', 'shopping_list_add']) expect(t).toContain(tool)
    expect(t).toContain('Plan 5 dinners')
    expect(promptText('plan_week', { nights: '3' })).toContain('Plan 3 dinners')
  })

  it('order_list reads the list, marks lines ordered with the link, and never checks out', () => {
    const t = promptText('order_list', { retailer: 'Aldi' })
    expect(t).toContain('Order what is on my shopping list through Instacart.')
    for (const tool of ['shopping_list_get', 'shopping_list_mark']) expect(t).toContain(tool)
    expect(t).toContain('ordered')
    expect(t).toContain('Never check out')
    expect(t).toContain('ask')
    expect(t).toContain('Aldi')
  })

  it('plan_and_shop_week plans, sets, lists, then orders, in that order, and never checks out', () => {
    const t = promptText('plan_and_shop_week', { nights: '4', retailer: 'Aldi' })
    for (const tool of ['dinner_set', 'shopping_list_add', 'shopping_list_get', 'shopping_list_mark']) {
      expect(t).toContain(tool)
    }
    expect(t.indexOf('shopping_list_add')).toBeLessThan(t.indexOf('shopping_list_mark'))
    expect(t).toContain('Never check out')
    expect(t).toContain('Plan 4 dinners')
  })

  it('uses no dashes in the copy', () => {
    for (const n of names) {
      const p = PROMPTS[n]
      expect(promptText(n)).not.toMatch(/[\u2013\u2014]| - /)
      expect(`${p.title}${p.description}`).not.toMatch(/[\u2013\u2014]| - /)
    }
  })
})
