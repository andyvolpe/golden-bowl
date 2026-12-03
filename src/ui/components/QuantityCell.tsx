import type { ReactNode } from 'react'
import { cx } from '../lib/cx'
import styles from './QuantityCell.module.css'

type Props = {
  children: ReactNode
  tone?: 'ink' | 'moss' | 'muted'
  className?: string
}

/** Tabular amount, right aligned. */
export function QuantityCell({ children, tone = 'ink', className }: Props) {
  return <span className={cx('t-num', styles.cell, styles[tone], className)}>{children}</span>
}
