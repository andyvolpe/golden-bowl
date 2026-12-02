import { useCallback, useEffect, useRef, useState } from 'react'

export type Resource<T> = {
  data: T | undefined
  error: Error | null
  loading: boolean
  refetch: () => void
}

type Settled<T> = { deps: readonly unknown[]; data: T | undefined; error: Error | null }

const sameDeps = (a: readonly unknown[], b: readonly unknown[]) =>
  a.length === b.length && a.every((v, i) => Object.is(v, b[i]))

/**
 * Run an async function on mount and when deps change. Plain state, no cache. A result belongs
 * to the deps it was fetched under: when deps change, data and error read as empty at once
 * rather than showing the previous key's answer. A refetch with the same deps keeps its data.
 */
export function useResource<T>(fn: () => Promise<T>, deps: readonly unknown[]): Resource<T> {
  const [settled, setSettled] = useState<Settled<T> | null>(null)
  const [loading, setLoading] = useState(true)
  const [tick, setTick] = useState(0)
  const fnRef = useRef(fn)
  fnRef.current = fn

  useEffect(() => {
    let live = true
    setLoading(true)
    fnRef
      .current()
      .then((d) => {
        if (live) setSettled({ deps, data: d, error: null })
      })
      .catch((e: unknown) => {
        // A failed refetch keeps the last good data for the same deps, as before.
        if (live) {
          const error = e instanceof Error ? e : new Error(String(e))
          setSettled((prev) => ({ deps, data: prev && sameDeps(prev.deps, deps) ? prev.data : undefined, error }))
        }
      })
      .finally(() => {
        if (live) setLoading(false)
      })
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick])

  const refetch = useCallback(() => setTick((t) => t + 1), [])
  const fresh = settled !== null && sameDeps(settled.deps, deps) ? settled : null
  return { data: fresh?.data, error: fresh?.error ?? null, loading: loading || fresh === null, refetch }
}
