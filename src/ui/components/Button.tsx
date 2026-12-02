import type { ComponentProps } from 'react'
import { cx } from '../lib/cx'
import styles from './Button.module.css'

type Props = ComponentProps<'button'> & { variant?: 'primary' | 'accent' | 'quiet' }

/** Three levels only. Primary fills ink, accent fills brass, quiet is transparent. */
export function Button({ variant = 'primary', className, type = 'button', ...rest }: Props) {
  return <button type={type} className={cx('t-small', styles.button, styles[variant], className)} {...rest} />
}
