import type { ReactNode } from 'react'
import { cx } from '../lib/cx'
import styles from './Toolbar.module.css'

/** The chip row and the search, 26px under the page head. Chips scroll on the phone. */
export function Toolbar({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx(styles.toolbar, className)}>{children}</div>
}

export function ChipRow({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx(styles.chips, className)}>{children}</div>
}
