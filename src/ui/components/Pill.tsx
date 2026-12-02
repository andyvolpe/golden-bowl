import type { ReactNode } from 'react'
import { cx } from '../lib/cx'
import styles from './Pill.module.css'

type Props = {
  tone?: 'neutral' | 'brass' | 'sage' | 'amber' | 'clay'
  children: ReactNode
  className?: string
}

/** Status and counts only. */
export function Pill({ tone = 'neutral', children, className }: Props) {
  return <span className={cx(styles.pill, styles[tone], className)}>{children}</span>
}
