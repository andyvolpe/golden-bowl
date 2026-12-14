import { useEffect, useState } from 'react'
import { api } from '../api/client'
import type { ShoppingLine } from '@core/index'

const EVENT = 'gb:shopping-changed'

/** Routes that change the list fire this so the nav badge follows without a page change. */
export function announceShoppingChange() {
  window.dispatchEvent(new Event(EVENT))
}

/** Run `cb` whenever the list changes anywhere on the page. Returns the unsubscribe. */
export function onShoppingChange(cb: () => void): () => void {
  window.addEventListener(EVENT, cb)
  return () => window.removeEventListener(EVENT, cb)
}

/** Lines still to buy: open, not yet ordered. */
export const isOpen = (l: ShoppingLine) => l.status === 'open'

/** Open lines on the list, for the nav badge. Refreshes on announce and on route change. */
export function useShoppingCount(dep?: unknown): number {
  const [count, setCount] = useState(0)
  useEffect(() => {
    let live = true
    const load = () =>
      api.shopping
        .list()
        .then((lines) => live && setCount(lines.filter(isOpen).length))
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
        .then((xs) => live && setLines(xs.filter(isOpen)))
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

/**
 * Run `fn` when the owner comes back to the app: the tab was hidden and shows again, or the
 * page is restored from the back-forward cache. Not on window focus: a focus fires on every
 * press in some browsers, and a refetch in flight would then race the write the press made.
 */
export function useRefetchOnReturn(fn: () => void) {
  useEffect(() => {
    let hidden = document.visibilityState === 'hidden'
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') hidden = true
      else if (hidden) {
        hidden = false
        fn()
      }
    }
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) fn()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pageshow', onShow)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pageshow', onShow)
    }
  }, [fn])
}
