import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { cx } from '../lib/cx'
import { Icon } from './Icon'
import styles from './Toast.module.css'

type Variant = 'neutral' | 'clay'
type Notify = (message: string, variant?: Variant) => void

const ToastContext = createContext<Notify | null>(null)

/** One toast at a time. A new one replaces the old. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<{ id: number; message: string; variant: Variant } | null>(null)
  const seq = useRef(0)
  const timer = useRef<number | undefined>(undefined)

  const notify = useCallback<Notify>((message, variant = 'neutral') => {
    window.clearTimeout(timer.current)
    seq.current += 1
    setCurrent({ id: seq.current, message, variant })
    timer.current = window.setTimeout(() => setCurrent(null), variant === 'clay' ? 6000 : 3500)
  }, [])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const value = useMemo(() => notify, [notify])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className={styles.region} role="status" aria-live="polite">
        {current ? (
          <div key={current.id} className={cx('t-small', styles.toast, current.variant === 'clay' && styles.clay)}>
            <Icon name={current.variant === 'clay' ? 'x' : 'check'} size={14} className={styles.icon} />
            <span>{current.message}</span>
          </div>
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
