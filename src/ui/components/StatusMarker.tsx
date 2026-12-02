import type { StockStatus } from '@core/index'
import { cx } from '../lib/cx'
import styles from './StatusMarker.module.css'

const WORD: Record<StockStatus, string | null> = {
  have: null,
  low: 'LOW',
  out: 'NEED',
  untracked: null,
}

const LABEL: Record<StockStatus, string> = {
  have: 'In stock',
  low: 'Low',
  out: 'Need',
  untracked: 'Not tracked',
}

/** A 7px dot plus a text marker. Never colour alone (CLAUDE.md invariant 8). */
export function StatusMarker({ status, className }: { status: StockStatus; className?: string }) {
  const word = WORD[status]
  return (
    <span role="img" aria-label={LABEL[status]} className={cx(styles.marker, styles[status], className)}>
      <span className={styles.dot} aria-hidden="true" />
      {word ? (
        <span className={cx('t-micro', styles.word)} aria-hidden="true">
          {word}
        </span>
      ) : null}
    </span>
  )
}
