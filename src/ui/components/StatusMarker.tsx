import type { StockStatus } from '@core/index'
import { cx } from '../lib/cx'
import styles from './StatusMarker.module.css'

export type MarkerStatus = StockStatus | 'unknown'

const WORD: Record<MarkerStatus, string> = {
  have: 'In stock',
  low: 'Low',
  out: 'Out',
  untracked: 'Not tracked',
  unknown: 'Can’t tell',
}

type Props = {
  status: MarkerStatus
  /** Replace the default word, for example "All here" or "Short 2". */
  word?: string
  className?: string
}

/** A 7px dot and a word, always both (invariant 8). */
export function StatusMarker({ status, word, className }: Props) {
  return (
    <span className={cx(styles.marker, styles[status], className)}>
      <span className={styles.dot} aria-hidden="true" />
      <span className={styles.word}>{word ?? WORD[status]}</span>
    </span>
  )
}
