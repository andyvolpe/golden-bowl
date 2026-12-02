import type { ComponentProps } from 'react'
import { cx } from '../lib/cx'
import styles from './Chip.module.css'

type Props = Omit<ComponentProps<'button'>, 'aria-pressed'> & { selected?: boolean }

/** Filter chip. Selected fills ink with bone text. */
export function Chip({ selected = false, className, type = 'button', ...rest }: Props) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={cx('t-small', styles.chip, selected && styles.selected, className)}
      {...rest}
    />
  )
}
