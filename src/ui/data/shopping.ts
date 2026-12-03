import { useEffect, useState } from 'react'
import { api } from '../api/client'
import type { ShoppingLine } from '@core/index'

const EVENT = 'gb:shopping-changed'

/** Routes that change the list fire this so the nav badge follows without a page change. */
export function announceShoppingChange() {
  window.dispatchEvent(new Event(EVENT))
}

/** Open lines on the list, for the nav badge. Refreshes on announce and on route change. */
export function useShoppingCount(dep?: unknown): number {
  const [count, setCount] = useState(0)
  useEffect(() => {
    let live = true
    const load = () =>
      api.shopping
        .list()
        .then((lines) => live && setCount(lines.filter((l) => !l.done).length))
        .catch(() => {})
    load()
    window.addEventListener(EVENT, load)
    return () => {
      live = false
      window.removeEventListener(EVENT, load)
    }
  }, [dep])
  return count
}

/** Open lines on the list, for pages that say "on the list". Refreshes on announce. */
export function useOpenLines(): ShoppingLine[] {
  const [lines, setLines] = useState<ShoppingLine[]>([])
  useEffect(() => {
    let live = true
    const load = () =>
      api.shopping
        .list()
        .then((xs) => live && setLines(xs.filter((l) => !l.done)))
        .catch(() => {})
    load()
    window.addEventListener(EVENT, load)
    return () => {
      live = false
      window.removeEventListener(EVENT, load)
    }
  }, [])
  return lines
}
