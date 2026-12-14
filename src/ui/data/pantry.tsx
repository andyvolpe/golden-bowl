import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { pendingDeltaFor, qtyFromLevel } from '@core/index'
import type { PantryItem, QueueState } from '@core/index'
import { api } from '../api/client'
import { useToast } from '../components/Toast'
import { errorMessage } from '../lib/labels'
import { useOnline, useQueue, startReplay } from './queue'
import { setSessionUnverified, useSessionUnverified } from './session'
import { announceShoppingChange } from './shopping'
import { readPantrySnapshot, writePantrySnapshot } from './snapshot'
import { submitAdjustment } from './submitAdjustment'
import type { AdjustRequest } from './submitAdjustment'

type PantryStore = {
  items: PantryItem[]
  loading: boolean
  error: string | null
  /** True while showing the saved copy because the list could not be fetched. */
  stale: boolean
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

/** Last-known server items plus whatever is still waiting in the queue. */
function withPending(base: PantryItem[], q: QueueState): PantryItem[] {
  const live = q.entries.filter((e) => e.state === 'pending' || e.state === 'sent')
  if (live.length === 0) return base
  return base.map((item) => {
    const mine = live.filter((e) => e.input.pantryItemId === item.id)
    if (mine.length === 0) return item
    // A level tap sets the quantity outright; deltas after it stack on top.
    let lastLevel = -1
    mine.forEach((e, i) => {
      if (e.input.level !== undefined) lastLevel = i
    })
    if (lastLevel === -1) return { ...item, qty: round6(Math.max(0, item.qty + pendingDeltaFor(q, item.id))) }
    let qty = qtyFromLevel(mine[lastLevel]!.input.level!)
    for (const e of mine.slice(lastLevel + 1)) qty = Math.max(0, qty + (e.input.delta ?? 0))
    return { ...item, qty: round6(qty) }
  })
}

/** Loads the pantry list once per page load and holds it for every route. */
export function PantryProvider({ children }: { children: ReactNode }) {
  const toast = useToast()
  const [base, setBase] = useState<PantryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [stale, setStale] = useState(false)
  const [tick, setTick] = useState(0)
  const queue = useQueue()
  const online = useOnline()
  const unverified = useSessionUnverified()
  /** False until base holds server data, so the first empty render never overwrites the snapshot. */
  const baseFromServer = useRef(false)

  const items = useMemo(() => withPending(base, queue), [base, queue])
  const itemsRef = useRef(items)
  itemsRef.current = items

  const commitServer = useCallback((fn: (cur: PantryItem[]) => PantryItem[]) => {
    baseFromServer.current = true
    setBase(fn)
  }, [])

  // Server-sourced base changes are saved so the app can open offline.
  useEffect(() => {
    if (baseFromServer.current) writePantrySnapshot(base)
  }, [base])

  useEffect(() => {
    let live = true
    setLoading(true)
    api.pantry
      .list()
      .then((list) => {
        if (!live) return
        const active = list.filter((i) => !i.archivedAt)
        baseFromServer.current = true
        setBase(active)
        setStale(false)
        setSessionUnverified(false)
        setError(null)
      })
      .catch((e: unknown) => {
        if (!live) return
        const saved = readPantrySnapshot()
        if (saved) {
          setBase(saved)
          setStale(true)
          setError(null)
        } else setError(errorMessage(e))
      })
      .finally(() => live && setLoading(false))
    return () => {
      live = false
    }
  }, [tick])

  // Coming back online while showing the saved copy, or after opening unverified: fetch the real one.
  useEffect(() => {
    if (online && (stale || unverified)) setTick((t) => t + 1)
  }, [online, stale, unverified])

  useEffect(
    () =>
      startReplay((e) => {
        if (e.type === 'acked') {
          const item = e.result.item
          commitServer((cur) => (cur.some((i) => i.id === item.id) ? cur.map((i) => (i.id === item.id ? item : i)) : cur))
          // A drop to par adds a list line on the server, a restock above par removes it: the list follows.
          announceShoppingChange()
        } else {
          toast(`That change did not save. ${e.message}`, 'clay')
          setTick((t) => t + 1)
        }
      }),
    [commitServer, toast],
  )

  const adjust = useCallback(
    async (itemId: string, request: AdjustRequest): Promise<boolean> => {
      const prev = itemsRef.current.find((i) => i.id === itemId)
      if (!prev) return false
      const next = applyLocally(prev, request)
      if (next.qty === prev.qty && request.level === undefined) return true
      try {
        await submitAdjustment(itemId, request, prev.qty)
        return true
      } catch (e) {
        toast(`Could not save that change. ${errorMessage(e)}`, 'clay')
        return false
      }
    },
    [toast],
  )

  const upsert = useCallback(
    (item: PantryItem) =>
      commitServer((cur) => (cur.some((i) => i.id === item.id) ? cur.map((i) => (i.id === item.id ? item : i)) : [...cur, item])),
    [commitServer],
  )
  const remove = useCallback((itemId: string) => commitServer((cur) => cur.filter((i) => i.id !== itemId)), [commitServer])
  const reload = useCallback(() => setTick((t) => t + 1), [])

  const value = useMemo<PantryStore>(
    () => ({ items, loading, error, stale, reload, adjust, upsert, remove }),
    [items, loading, error, stale, reload, adjust, upsert, remove],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function usePantry(): PantryStore {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('usePantry needs a PantryProvider')
  return ctx
}
