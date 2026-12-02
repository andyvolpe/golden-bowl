import type { ComponentProps } from 'react'
import { cx } from '../lib/cx'
import styles from './Chip.module.css'

type Props = Omit<ComponentProps<'button'>, 'aria-pressed'> & {
  selected?: boolean
  /** A mono count after the label: "Everything 77". */
  count?: number
  /** The "Running low" chip selects to brass instead of ink. */
  tone?: 'ink' | 'brass'
}

/** Filter chip: 999px, hairline outline, 12.5px. Selected fills ink (or brass) with bone text. */
export function Chip({ selected = false, count, tone = 'ink', className, type = 'button', children, ...rest }: Props) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={cx(styles.chip, selected && styles.selected, tone === 'brass' && styles.brass, className)}
      {...rest}
    >
      {children}
      {count !== undefined ? <span className={styles.count}>{count}</span> : null}
    </button>
  )
}
