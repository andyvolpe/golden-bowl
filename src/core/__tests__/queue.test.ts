import { describe, expect, it } from 'vitest'
import { emptyQueue, enqueue, markAcked, markFailed, markSent, nextToSend, pendingDeltaFor, toDelta } from '../queue'
import type { AdjustInput } from '../types'

const adj = (clientId: string, pantryItemId: string, delta: number): AdjustInput => ({
  clientId, pantryItemId, delta, reason: 'cooked', source: 'ui',
})

describe('queue', () => {
  it('starts empty', () => {
    expect(emptyQueue().entries).toEqual([])
    expect(nextToSend(emptyQueue())).toBeNull()
  })
  it('enqueues idempotently by client id', () => {
    const q = enqueue(enqueue(emptyQueue(), adj('c1', 'flour', -5)), adj('c1', 'flour', -5))
    expect(q.entries).toHaveLength(1)
    expect(q.entries[0]).toMatchObject({ clientId: 'c1', state: 'pending', attempts: 0 })
  })
  it('does not mutate the previous state', () => {
    const q0 = emptyQueue()
    enqueue(q0, adj('c1', 'flour', -5))
    expect(q0.entries).toHaveLength(0)
  })
  it('returns a failed entry to pending with one more attempt', () => {
    let q = enqueue(emptyQueue(), adj('c1', 'flour', -5))
    q = markFailed(markSent(q, 'c1'), 'c1')
    expect(q.entries[0]).toMatchObject({ state: 'pending', attempts: 1 })
    q = markFailed(q, 'c1')
    expect(q.entries[0]!.attempts).toBe(2)
  })
  it('picks the first pending entry to send', () => {
    let q = enqueue(enqueue(emptyQueue(), adj('c1', 'flour', -5)), adj('c2', 'flour', -2))
    expect(nextToSend(q)!.clientId).toBe('c1')
    q = markSent(q, 'c1')
    expect(nextToSend(q)!.clientId).toBe('c2')
    q = markAcked(markSent(q, 'c2'), 'c2')
    expect(nextToSend(q)).toBeNull()
  })
  it('sums pending and sent deltas for the item only', () => {
    let q = enqueue(emptyQueue(), adj('c1', 'flour', -5))
    q = enqueue(q, adj('c2', 'flour', -2))
    q = enqueue(q, adj('c3', 'flour', -10))
    q = enqueue(q, adj('c4', 'sugar', -1))
    q = markSent(q, 'c2')
    q = markAcked(markSent(q, 'c3'), 'c3')
    expect(pendingDeltaFor(q, 'flour')).toBe(-7)
    expect(pendingDeltaFor(q, 'sugar')).toBe(-1)
    expect(pendingDeltaFor(q, 'rice')).toBe(0)
  })
  it('converts set-to-X into a correction delta', () => {
    expect(toDelta({ qty: 300 }, 500)).toBe(-200)
    expect(toDelta({ qty: 500 }, 300)).toBe(200)
  })
})
