import { toDelta } from '@core/index'
import { api, newClientId } from '../api/client'
import type { AdjustBody, AdjustResult } from '../api/client'

/** An adjustment request without its client id. Exactly one of delta, qty, level. */
export type AdjustRequest = Omit<AdjustBody, 'clientId'>

/**
 * THE SEAM. Every pantry quantity change from the UI goes through this one function.
 * BOWL-10 replaces its body with the offline queue (enqueue, optimistic display, replay).
 *
 * Per ADR 0007 the UI emits deltas: a "set to X" gesture becomes a correction delta against
 * the last known quantity at the moment of the tap. Each call mints a fresh client id.
 */
export async function submitAdjustment(
  itemId: string,
  request: AdjustRequest,
  lastKnownQty: number,
): Promise<AdjustResult> {
  const { qty, ...rest } = request
  const body: AdjustBody = { ...rest, clientId: newClientId() }
  if (qty !== undefined) body.delta = toDelta({ qty }, lastKnownQty)
  return api.pantry.adjust(itemId, body)
}
