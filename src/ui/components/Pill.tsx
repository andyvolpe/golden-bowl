import type { ReactNode } from 'react'
import { cx } from '../lib/cx'
import styles from './Pill.module.css'

type Props = {
  tone?: 'neutral' | 'fine' | 'low' | 'out' | 'moss'
  children: ReactNode
  className?: string
}

/** A small tinted label. Counts and short markers only, never a button. */
export function Pill({ tone = 'neutral', children, className }: Props) {
  return <span className={cx(styles.pill, styles[tone], className)}>{children}</span>
}
