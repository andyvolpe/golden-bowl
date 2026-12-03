import type { ComponentProps } from 'react'
import { cx } from '../lib/cx'
import styles from './Button.module.css'

type Props = ComponentProps<'button'> & {
  /** primary: moss fill. quiet: hairline outline. bare: text only, for links inside copy. */
  variant?: 'primary' | 'quiet' | 'bare'
  size?: 'sm' | 'md' | 'lg'
  /** Full width of its container. */
  block?: boolean
}

/** One accent, spent on the primary action. Minimum 44px tall on touch. */
export function Button({ variant = 'primary', size = 'md', block = false, className, type = 'button', ...rest }: Props) {
  return (
    <button
      type={type}
      className={cx(styles.button, styles[variant], styles[size], block && styles.block, className)}
      {...rest}
    />
  )
}

/** A 36px square for one icon. Always give it an aria-label. */
export function IconButton({ className, type = 'button', ...rest }: ComponentProps<'button'>) {
  return <button type={type} className={cx(styles.icon, className)} {...rest} />
}
