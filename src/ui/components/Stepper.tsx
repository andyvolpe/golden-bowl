import type { ReactNode } from 'react'
import { cx } from '../lib/cx'
import styles from './Stepper.module.css'

type Props = {
  /** Tabular value between the buttons. Omit when a QuantityCell sits elsewhere in the row. */
  value?: ReactNode
  onLess: () => void
  onMore: () => void
  disableLess?: boolean
  disableMore?: boolean
  className?: string
}

const Minus = () => (
  <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false">
    <path d="M2 6h8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="square" fill="none" />
  </svg>
)
const Plus = () => (
  <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false">
    <path d="M2 6h8M6 2v8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="square" fill="none" />
  </svg>
)

/** Minus, tabular value, plus. 28px on desktop, 44px on coarse pointers. */
export function Stepper({ value, onLess, onMore, disableLess, disableMore, className }: Props) {
  return (
    <div className={cx(styles.stepper, className)} role="group">
      <button type="button" className={styles.button} aria-label="Less" onClick={onLess} disabled={disableLess}>
        <Minus />
      </button>
      {value !== undefined ? <span className={cx('t-quantity', styles.value)}>{value}</span> : null}
      <button type="button" className={styles.button} aria-label="More" onClick={onMore} disabled={disableMore}>
        <Plus />
      </button>
    </div>
  )
}
