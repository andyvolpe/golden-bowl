import { describe, expect, it } from 'vitest'
import { AdjustInput, normalizeUnit } from './types'

describe('types', () => {
  it('normalises ct to the bare countable unit', () => {
    expect(normalizeUnit('ct')).toBe('')
  })

  it('rejects an adjustment with both delta and qty', () => {
    const r = AdjustInput.safeParse({
      pantryItemId: 'flour',
      clientId: 'c1',
      reason: 'correction',
      source: 'ui',
      delta: -1,
      qty: 5,
    })
    expect(r.success).toBe(false)
  })
})
