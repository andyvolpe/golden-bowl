import { toDelta } from '@core/index'
import type { AdjustInput } from '@core/index'
import { newClientId } from '../api/client'
import type { AdjustBody, AdjustResult } from '../api/client'
import { enqueueAdjustment } from './queue'
import { readPantrySnapshot } from './snapshot'

/** An adjustment request without its client id. Exactly one of delta, qty, level. */
export type AdjustRequest = Omit<AdjustBody, 'clientId'>

/**
 * THE SEAM. Every pantry quantity change from the UI goes through this one function.
 *
 * Per ADR 0007 the UI emits deltas: a "set to X" gesture becomes a correction delta against
 * the last known quantity at the moment of the tap. Each call mints a fresh client id, writes
 * the entry to the durable queue, and returns at once. The replay loop sends it later.
 *
 * The resolved item is the last-known server copy, not the optimistic quantity: the pantry
 * store layers pending deltas on top of it. Callers that upsert it do no harm.
 */
export async function submitAdjustment(
  itemId: string,
  request: AdjustRequest,
  lastKnownQty: number,
): Promise<AdjustResult> {
  const { qty, ...rest } = request
  const body: AdjustBody = { ...rest, clientId: newClientId() }
  if (qty !== undefined) body.delta = toDelta({ qty }, lastKnownQty)
  const item = readPantrySnapshot()?.find((i) => i.id === itemId)
  if (!item) throw new Error('That item is not available yet. Try again in a moment.')
  const input: AdjustInput = { ...body, pantryItemId: itemId, source: 'ui' }
  enqueueAdjustment(input)
  return {
    item,
    adjustment: {
      id: 0,
      pantryItemId: itemId,
      delta: body.delta ?? 0,
      unit: item.unit,
      reason: body.reason,
      source: 'ui',
      note: body.note ?? null,
      cookLogId: null,
      clientId: body.clientId,
      at: new Date().toISOString(),
    },
    duplicate: false,
  }
}
