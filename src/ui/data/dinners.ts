/**
 * The calendar as the device sees it. Dates are the local calendar date as YYYY-MM-DD; the
 * server stores the string and never converts it, so the phone and the laptop agree as long
 * as they share a kitchen.
 */
import { useCallback, useEffect, useState } from 'react'
import type { Dinner } from '@core/index'
import { api } from '../api/client'

const EVENT = 'gb:dinners-changed'

const pad = (n: number) => String(n).padStart(2, '0')

/** A Date's local calendar date. */
export const dateKey = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export const todayKey = (): string => dateKey(new Date())

/** A calendar date some days on, as a key. */
export function addDays(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number]
  return dateKey(new Date(y, m - 1, d + days))
}

const weekday = (key: string) => {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number]
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long' })
}

/** How the owner would say a coming day: Tonight, Tomorrow, then the weekday. */
export function dayWord(key: string, today = todayKey()): string {
  if (key === today) return 'Tonight'
  if (key === addDays(today, 1)) return 'Tomorrow'
  if (key === addDays(today, 7)) return `Next ${weekday(key)}`
  return weekday(key)
}

/** The same for a day behind: Yesterday, then the weekday, then "Last" for a week ago. */
export function pastDayWord(key: string, today = todayKey()): string {
  if (key === today) return 'Today'
  if (key === addDays(today, -1)) return 'Yesterday'
  if (key <= addDays(today, -7)) return `Last ${weekday(key)}`
  return weekday(key)
}

/** Pages that set or clear a dinner fire this so every open view refetches. */
export function announceDinnerChange() {
  window.dispatchEvent(new Event(EVENT))
}

/**
 * The dinners in a range, refetched on announce. No offline queue: a dinner set while
 * offline fails with a message, so a replay never overwrites one Claude set meanwhile.
 */
export function useDinners(from: string, to: string): { dinners: Dinner[] | null; error: Error | null; refetch: () => void } {
  const [dinners, setDinners] = useState<Dinner[] | null>(null)
  const [error, setError] = useState<Error | null>(null)
  const [tick, setTick] = useState(0)
  const refetch = useCallback(() => setTick((t) => t + 1), [])
  useEffect(() => {
    let live = true
    api.dinners
      .list({ from, to })
      .then((d) => {
        if (live) {
          setDinners(d)
          setError(null)
        }
      })
      .catch((e: unknown) => live && setError(e instanceof Error ? e : new Error(String(e))))
    window.addEventListener(EVENT, refetch)
    return () => {
      live = false
      window.removeEventListener(EVENT, refetch)
    }
  }, [from, to, tick, refetch])
  return { dinners, error, refetch }
}
