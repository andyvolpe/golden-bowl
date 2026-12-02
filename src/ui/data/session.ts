import { useSyncExternalStore } from 'react'

/**
 * True when the app opened without being able to confirm the session (no network). The
 * pantry store reloads once the connection returns, and the Shell indicator reads it to say
 * "Showing saved pantry". Cleared by any successful pantry load.
 */
let unverified = false
const listeners = new Set<() => void>()

export function setSessionUnverified(next: boolean): void {
  if (unverified === next) return
  unverified = next
  listeners.forEach((l) => l())
}

function subscribe(l: () => void): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const useSessionUnverified = (): boolean =>
  useSyncExternalStore(subscribe, () => unverified, () => false)
