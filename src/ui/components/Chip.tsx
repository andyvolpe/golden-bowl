import type { ComponentProps } from 'react'
import { cx } from '../lib/cx'
import styles from './Chip.module.css'

type Props = ComponentProps<'button'> & {
  selected?: boolean
  /** A count after the label, in the quieter ink. */
  count?: number
}

/** A pill toggle. Selected fills with ink. Filters and small choices only. */
export function Chip({ selected = false, count, className, type = 'button', children, ...rest }: Props) {
  return (
    <button type={type} aria-pressed={selected} className={cx(styles.chip, selected && styles.selected, className)} {...rest}>
      <span>{children}</span>
      {count !== undefined ? <span className={cx('t-num', styles.count)}>{count}</span> : null}
    </button>
  )
}
