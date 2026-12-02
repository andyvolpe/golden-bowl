/** Offline queue: a pure reducer over queued adjustments, idempotent by client id (ADR 0007). */
import type { AdjustInput } from './types'

export type QueueEntry = {
  clientId: string
  input: AdjustInput
  state: 'pending' | 'sent' | 'acked' | 'failed'
  attempts: number
}
export type QueueState = { entries: QueueEntry[] }

export function emptyQueue(): QueueState {
  return { entries: [] }
}

export function enqueue(q: QueueState, input: AdjustInput): QueueState {
  if (q.entries.some((e) => e.clientId === input.clientId)) return q
  return {
    entries: [...q.entries, { clientId: input.clientId, input, state: 'pending', attempts: 0 }],
  }
}

function update(q: QueueState, clientId: string, f: (e: QueueEntry) => QueueEntry): QueueState {
  return { entries: q.entries.map((e) => (e.clientId === clientId ? f(e) : e)) }
}

export function markSent(q: QueueState, clientId: string): QueueState {
  return update(q, clientId, (e) => ({ ...e, state: 'sent' }))
}

export function markAcked(q: QueueState, clientId: string): QueueState {
  return update(q, clientId, (e) => ({ ...e, state: 'acked' }))
}

/** A failed send returns to pending with one more attempt. */
export function markFailed(q: QueueState, clientId: string): QueueState {
  return update(q, clientId, (e) => ({ ...e, state: 'pending', attempts: e.attempts + 1 }))
}

export function nextToSend(q: QueueState): QueueEntry | null {
  return q.entries.find((e) => e.state === 'pending') ?? null
}

/** Sum of pending and sent deltas for one pantry item, for optimistic display. */
export function pendingDeltaFor(q: QueueState, pantryItemId: string): number {
  return q.entries
    .filter((e) => e.input.pantryItemId === pantryItemId && (e.state === 'pending' || e.state === 'sent'))
    .reduce((sum, e) => sum + (e.input.delta ?? 0), 0)
}

/** A "set to X" gesture as a correction delta against the last-known quantity. */
export function toDelta(input: { qty: number }, lastKnownQty: number): number {
  return input.qty - lastKnownQty
}
