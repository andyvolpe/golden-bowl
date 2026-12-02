import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { qtyFromLevel } from '@core/index'
import type { PantryItem } from '@core/index'
import { api } from '../api/client'
import { useToast } from '../components/Toast'
import { errorMessage } from '../lib/labels'
import { submitAdjustment } from './submitAdjustment'
import type { AdjustRequest } from './submitAdjustment'

type PantryStore = {
  items: PantryItem[]
  loading: boolean
  error: string | null
  reload: () => void
  /** Optimistic. Resolves true when the server accepted it, false after a revert. */
  adjust: (itemId: string, request: AdjustRequest) => Promise<boolean>
  /** Local state updates for results the caller already holds. */
  upsert: (item: PantryItem) => void
  remove: (itemId: string) => void
}

const Ctx = createContext<PantryStore | null>(null)

const round6 = (n: number) => Math.round(n * 1e6) / 1e6

function applyLocally(item: PantryItem, req: AdjustRequest): PantryItem {
  let qty = item.qty
  if (req.delta !== undefined) qty = Math.max(0, item.qty + req.delta)
  else if (req.qty !== undefined) qty = req.qty
  else if (req.level !== undefined) qty = qtyFromLevel(req.level)
  return { ...item, qty: round6(qty) }
}

/** Loads the pantry list once per page load and holds it for every route. */
export function PantryProvider({ children }: { children: ReactNode }) {
  const toast = useToast()
  const [items, setItems] = useState<PantryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tick, setTick] = useState(0)
  const ref = useRef<PantryItem[]>([])
  const inflight = useRef(new Map<string, number>())

  const commit = useCallback((fn: (cur: PantryItem[]) => PantryItem[]) => {
    ref.current = fn(ref.current)
    setItems(ref.current)
  }, [])

  useEffect(() => {
    let live = true
    setLoading(true)
    api.pantry
      .list()
      .then((list) => {
        if (!live) return
        commit(() => list.filter((i) => !i.archivedAt))
        setError(null)
      })
      .catch((e: unknown) => live && setError(errorMessage(e)))
      .finally(() => live && setLoading(false))
    return () => {
      live = false
    }
  }, [tick, commit])

  const adjust = useCallback(
    async (itemId: string, request: AdjustRequest): Promise<boolean> => {
      const prev = ref.current.find((i) => i.id === itemId)
      if (!prev) return false
      const next = applyLocally(prev, request)
      if (next.qty === prev.qty && request.level === undefined) return true
      commit((cur) => cur.map((i) => (i.id === itemId ? next : i)))
      inflight.current.set(itemId, (inflight.current.get(itemId) ?? 0) + 1)
      try {
        const result = await submitAdjustment(itemId, request, prev.qty)
        // Only take the server copy when no later tap is still in flight for this item.
        if ((inflight.current.get(itemId) ?? 1) <= 1) {
          commit((cur) => cur.map((i) => (i.id === itemId ? result.item : i)))
        }
        return true
      } catch (e) {
        commit((cur) => cur.map((i) => (i.id === itemId ? prev : i)))
        toast(`Could not save that change. ${errorMessage(e)}`, 'clay')
        return false
      } finally {
        inflight.current.set(itemId, Math.max(0, (inflight.current.get(itemId) ?? 1) - 1))
      }
    },
    [commit, toast],
  )

  const upsert = useCallback(
    (item: PantryItem) =>
      commit((cur) => (cur.some((i) => i.id === item.id) ? cur.map((i) => (i.id === item.id ? item : i)) : [...cur, item])),
    [commit],
  )
  const remove = useCallback((itemId: string) => commit((cur) => cur.filter((i) => i.id !== itemId)), [commit])
  const reload = useCallback(() => setTick((t) => t + 1), [])

  const value = useMemo<PantryStore>(
    () => ({ items, loading, error, reload, adjust, upsert, remove }),
    [items, loading, error, reload, adjust, upsert, remove],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function usePantry(): PantryStore {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('usePantry needs a PantryProvider')
  return ctx
}
