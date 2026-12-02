import type { ReactNode } from 'react'
import { cx } from '../lib/cx'
import styles from './ActionBar.module.css'

/** Sticky at the bottom of a reading page: bone, hairline above, no shadow. Section 8.4. */
export function ActionBar({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx(styles.bar, className)}>{children}</div>
}
