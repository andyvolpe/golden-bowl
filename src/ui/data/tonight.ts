import { useSyncExternalStore } from 'react'

const KEY = 'gb.tonight'
const EVENT = 'gb:tonight-changed'

/** The recipe chosen for tonight on this device, or null. */
export function readTonight(): string | null {
  try {
    return window.localStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function setTonight(recipeId: string | null): void {
  try {
    if (recipeId) window.localStorage.setItem(KEY, recipeId)
    else window.localStorage.removeItem(KEY)
  } catch {
    // Storage blocked; the choice lasts this load only.
  }
  window.dispatchEvent(new Event(EVENT))
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb)
  window.addEventListener('storage', cb)
  return () => {
    window.removeEventListener(EVENT, cb)
    window.removeEventListener('storage', cb)
  }
}

export function useTonight(): string | null {
  return useSyncExternalStore(subscribe, readTonight, () => null)
}
