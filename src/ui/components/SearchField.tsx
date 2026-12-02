import type { ComponentProps } from 'react'
import { cx } from '../lib/cx'
import { Icon } from './Icon'
import styles from './SearchField.module.css'

type Props = Omit<ComponentProps<'input'>, 'type'> & { label: string }

/** A search input with the 15px glass inside it at the left. */
export function SearchField({ label, className, ...rest }: Props) {
  return (
    <label className={cx(styles.search, className)}>
      <span className="sr-only">{label}</span>
      <Icon name="search" size={15} className={styles.icon} />
      <input type="search" className={cx('t-small', styles.input)} autoComplete="off" {...rest} />
    </label>
  )
}
