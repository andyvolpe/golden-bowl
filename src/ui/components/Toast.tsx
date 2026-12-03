import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { cx } from '../lib/cx'
import styles from './Toast.module.css'

type Variant = 'neutral' | 'clay'
export type ToastOptions = { variant?: Variant; undo?: () => void | Promise<void>; undoWord?: string }
type Notify = (message: string, options?: Variant | ToastOptions) => void

const ToastContext = createContext<Notify | null>(null)

/** One line at the foot of the page, in the field's own colours. One at a time; a new one replaces the old. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<{ id: number; message: string; variant: Variant; undo?: () => void | Promise<void>; undoWord: string } | null>(null)
  const seq = useRef(0)
  const timer = useRef<number | undefined>(undefined)

  const notify = useCallback<Notify>((message, options) => {
    const o: ToastOptions = typeof options === 'string' ? { variant: options } : (options ?? {})
    const variant = o.variant ?? 'neutral'
    window.clearTimeout(timer.current)
    seq.current += 1
    setCurrent({ id: seq.current, message, variant, undo: o.undo, undoWord: o.undoWord ?? 'Undo' })
    timer.current = window.setTimeout(() => setCurrent(null), o.undo || variant === 'clay' ? 6000 : 3500)
  }, [])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const value = useMemo(() => notify, [notify])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className={styles.region} role="status" aria-live="polite">
        {current ? (
          <p key={current.id} className={cx(styles.toast, current.variant === 'clay' && styles.clay)}>
            <span>{current.message}</span>
            {current.undo ? (
              <>
                {' '}
                <button
                  type="button"
                  className={styles.undo}
                  onClick={() => {
                    const u = current.undo
                    setCurrent(null)
                    window.clearTimeout(timer.current)
                    void u?.()
                  }}
                >
                  {current.undoWord}
                </button>
              </>
            ) : null}
          </p>
        ) : null}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): Notify {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast needs a ToastProvider')
  return ctx
}
