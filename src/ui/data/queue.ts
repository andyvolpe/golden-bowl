import { useSyncExternalStore } from 'react'
import { z } from 'zod'
import { AdjustInput, emptyQueue, enqueue, markAcked, markFailed, markSent, nextToSend } from '@core/index'
import type { QueueState } from '@core/index'
import { ApiError, api } from '../api/client'
import type { AdjustBody, AdjustResult } from '../api/client'

/**
 * Durable offline queue (ADR 0007). The pure reducer lives in core/queue.ts. This file adds
 * the browser parts: a localStorage copy, a tiny external store for React, and the replay loop.
 * Replays are safe because the server treats a repeated client id as a no-op.
 */

const KEY = 'gb.queue'
const KEEP_ACKED = 50
const MAX_BACKOFF_MS = 30_000

const Persisted = z.object({
  entries: z.array(
    z.object({
      clientId: z.string(),
      input: AdjustInput,
      state: z.enum(['pending', 'sent', 'acked', 'failed']),
      attempts: z.number(),
    }),
  ),
})

function read(): QueueState {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return emptyQueue()
    const parsed = Persisted.safeParse(JSON.parse(raw))
    if (!parsed.success) return emptyQueue()
    // Anything that was mid-flight when the page died is simply sent again; the client id makes it safe.
    return {
      entries: parsed.data.entries.map((e) =>
        e.state === 'sent' || e.state === 'failed' ? { ...e, state: 'pending' as const } : e,
      ),
    }
  } catch {
    return emptyQueue()
  }
}

let state: QueueState = read()
const listeners = new Set<() => void>()

function commit(next: QueueState) {
  state = next
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    // Storage full or blocked: the in-memory queue still works for this page life.
  }
  listeners.forEach((l) => l())
}

function prune(q: QueueState): QueueState {
  const acked = q.entries.filter((e) => e.state === 'acked')
  if (acked.length <= KEEP_ACKED) return q
  const drop = new Set(acked.slice(0, acked.length - KEEP_ACKED).map((e) => e.clientId))
  return { entries: q.entries.filter((e) => !drop.has(e.clientId)) }
}

export const getQueue = (): QueueState => state
export function subscribeQueue(l: () => void): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}
export const useQueue = (): QueueState => useSyncExternalStore(subscribeQueue, getQueue, getQueue)

// ---- connectivity, for the indicator

const onlineListeners = new Set<() => void>()
const isOnline = () => (typeof navigator === 'undefined' ? true : navigator.onLine)
function subscribeOnline(l: () => void): () => void {
  onlineListeners.add(l)
  window.addEventListener('online', l)
  window.addEventListener('offline', l)
  return () => {
    onlineListeners.delete(l)
    window.removeEventListener('online', l)
    window.removeEventListener('offline', l)
  }
}
export const useOnline = (): boolean => useSyncExternalStore(subscribeOnline, isOnline, () => true)

/** Entries the owner would call "waiting": pending or in flight. */
export function useWaitingCount(): number {
  const q = useQueue()
  return q.entries.filter((e) => e.state === 'pending' || e.state === 'sent').length
}

// ---- acks: how many entries the server has settled this page life, for views that refetch

let ackCount = 0
const ackListeners = new Set<() => void>()
function bumpAck() {
  ackCount += 1
  ackListeners.forEach((l) => l())
}
function subscribeAck(l: () => void): () => void {
  ackListeners.add(l)
  return () => ackListeners.delete(l)
}
/** Rises each time the server settles a queued entry. Compare to an earlier read to know. */
export const useAckCount = (): number => useSyncExternalStore(subscribeAck, () => ackCount, () => 0)

// ---- replay

export type QueueEvent =
  | { type: 'acked'; result: AdjustResult }
  | { type: 'rejected'; message: string }

let sink: ((e: QueueEvent) => void) | null = null
let running = false
let timer: number | undefined

/** A 4xx other than these means the server will never accept this entry. */
const TRANSIENT_STATUS = new Set([401, 408, 425, 429])
const isPermanent = (e: unknown): e is ApiError =>
  e instanceof ApiError && e.status >= 400 && e.status < 500 && !TRANSIENT_STATUS.has(e.status)

function toBody(input: AdjustInput): AdjustBody {
  const { pantryItemId: _id, source: _source, ...body } = input
  return body
}

async function pump(): Promise<void> {
  if (running || !sink || !isOnline()) return
  running = true
  try {
    for (;;) {
      const next = nextToSend(state)
      if (!next || !isOnline()) return
      commit(markSent(state, next.clientId))
      try {
        const result = await api.pantry.adjust(next.input.pantryItemId, toBody(next.input))
        // Base item first, then retire the entry, so no frame shows the delta gone over the old base.
        sink?.({ type: 'acked', result })
        commit(prune(markAcked(state, next.clientId)))
        bumpAck()
      } catch (e) {
        if (isPermanent(e)) {
          commit(prune(markAcked(state, next.clientId)))
          sink?.({ type: 'rejected', message: e.message })
          bumpAck()
        } else {
          commit(markFailed(state, next.clientId))
          const attempts = state.entries.find((x) => x.clientId === next.clientId)?.attempts ?? 1
          const wait = Math.min(MAX_BACKOFF_MS, 1000 * 2 ** (attempts - 1))
          window.clearTimeout(timer)
          timer = window.setTimeout(() => void pump(), wait)
          return
        }
      }
    }
  } finally {
    running = false
  }
}

/** Ask for a replay now. Cancels any backoff wait; the next send happens at once. */
export function replayNow(): void {
  window.clearTimeout(timer)
  void pump()
}

/** Begin replaying and receive outcomes. Returns a stop function. */
export function startReplay(onEvent: (e: QueueEvent) => void): () => void {
  sink = onEvent
  const wake = () => replayNow()
  const visible = () => {
    if (document.visibilityState === 'visible') replayNow()
  }
  window.addEventListener('online', wake)
  document.addEventListener('visibilitychange', visible)
  replayNow()
  return () => {
    window.removeEventListener('online', wake)
    document.removeEventListener('visibilitychange', visible)
    window.clearTimeout(timer)
    if (sink === onEvent) sink = null
  }
}

export function enqueueAdjustment(input: AdjustInput): void {
  commit(enqueue(state, input))
  replayNow()
}
