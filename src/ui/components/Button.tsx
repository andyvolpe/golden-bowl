import type { ComponentProps } from 'react'
import { cx } from '../lib/cx'
import styles from './Button.module.css'

type Props = ComponentProps<'button'> & {
  /** Three levels only. Primary fills ink, accent fills brass, quiet is hairline-outlined or bare. */
  variant?: 'primary' | 'accent' | 'quiet'
  size?: 'md' | 'sm'
  /** Quiet with no outline at all. */
  bare?: boolean
}

export function Button({ variant = 'primary', size = 'md', bare = false, className, type = 'button', ...rest }: Props) {
  return (
    <button
      type={type}
      className={cx(styles.button, styles[variant], size === 'sm' && styles.sm, bare && styles.bare, className)}
      {...rest}
    />
  )
}

/** A 32px square quiet button holding one icon. Pass an aria-label. */
export function IconButton({ className, type = 'button', ...rest }: ComponentProps<'button'>) {
  return <button type={type} className={cx(styles.iconButton, className)} {...rest} />
}
