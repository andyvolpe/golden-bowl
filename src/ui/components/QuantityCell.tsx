import type { ReactNode } from 'react'
import { cx } from '../lib/cx'
import styles from './QuantityCell.module.css'

type Props = {
  children: ReactNode
  /** brass for positive deltas, muted for secondary text. */
  tone?: 'ink' | 'brass' | 'muted'
  className?: string
}

/** Monospaced tabular amount, right aligned, with a fixed minimum width so columns align. */
export function QuantityCell({ children, tone = 'ink', className }: Props) {
  return <span className={cx('t-quantity', styles.cell, styles[tone], className)}>{children}</span>
}
