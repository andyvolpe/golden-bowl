import type { ComponentProps } from 'react'
import { Link } from 'react-router'
import { cx } from '../lib/cx'
import styles from './Row.module.css'

/**
 * A grid row with a hairline below. The caller supplies grid-template-columns through
 * className. Use RowLink for the name (its hit area stretches over the row) and RowControl
 * around anything interactive that must stay clickable above that hit area.
 */
export function Row({ className, ...rest }: ComponentProps<'div'>) {
  return <div className={cx(styles.row, className)} {...rest} />
}

export function RowLink({ className, ...rest }: ComponentProps<typeof Link>) {
  return <Link className={cx(styles.link, className)} {...rest} />
}

export function RowControl({ className, ...rest }: ComponentProps<'div'>) {
  return <div className={cx(styles.control, className)} {...rest} />
}
