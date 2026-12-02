import { z } from 'zod'
import { PantryItem } from '@core/index'

const KEY = 'gb.pantry'
const Snapshot = z.array(PantryItem)

/** The last successful pantry list, kept so the app can open with no connection. */
export function readPantrySnapshot(): PantryItem[] | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const parsed = Snapshot.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

export function writePantrySnapshot(items: PantryItem[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(items))
  } catch {
    // Best effort.
  }
}
