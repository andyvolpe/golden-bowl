import { useSyncExternalStore } from 'react'
import { z } from 'zod'
import { CookSession } from '@core/index'
import { newClientId } from '../api/client'

const KEY = 'gb.cook'

/**
 * CookSession plus the remaining milliseconds of paused timers, keyed by step index.
 * A running timer has a target in `timerTargets`; a paused one has a null target and an
 * entry here; a finished one has a null target and 0 here; an untouched one has neither.
 */
const Stored = CookSession.extend({
  timerRemaining: z.record(z.string(), z.number()).default({}),
  /** The cook's own idempotency key, minted when it starts and never changed after. */
  clientId: z.string().min(1).default(() => newClientId()),
})
export type StoredCookSession = z.infer<typeof Stored>

const listeners = new Set<() => void>()
let cacheRaw: string | null | undefined
let cacheValue: StoredCookSession | null = null

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(KEY)
  } catch {
    return null
  }
}

/** The stored session, or null when absent or invalid. Stable between writes. */
export function readCookSession(): StoredCookSession | null {
  const raw = readRaw()
  if (raw === cacheRaw) return cacheValue
  cacheRaw = raw
  cacheValue = null
  if (raw) {
    try {
      const parsed = Stored.safeParse(JSON.parse(raw))
      if (parsed.success) cacheValue = parsed.data
    } catch {
      // Corrupt entry reads as no session.
    }
  }
  return cacheValue
}

function emit() {
  for (const l of listeners) l()
}

export function writeCookSession(session: StoredCookSession): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(session))
  } catch {
    // Storage full or blocked; the session lives on in memory for this load only.
  }
  emit()
}

export function clearCookSession(): void {
  try {
    window.localStorage.removeItem(KEY)
  } catch {
    // ignore
  }
  emit()
}

/** A fresh session at step 0 with no timers, replacing any stored one. */
export function startCookSession(recipeId: string, servings: number): StoredCookSession {
  const session: StoredCookSession = {
    recipeId,
    servings,
    stepIndex: 0,
    timerTargets: {},
    timerRemaining: {},
    startedAt: Date.now(),
    clientId: newClientId(),
  }
  writeCookSession(session)
  return session
}

/** Read, change, and write back in one go. No-op without a session. */
export function updateCookSession(fn: (s: StoredCookSession) => StoredCookSession): void {
  const cur = readCookSession()
  if (cur) writeCookSession(fn(cur))
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb)
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY || e.key === null) cb()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(cb)
    window.removeEventListener('storage', onStorage)
  }
}

export function useCookSession(): StoredCookSession | null {
  return useSyncExternalStore(subscribe, readCookSession, () => null)
}
