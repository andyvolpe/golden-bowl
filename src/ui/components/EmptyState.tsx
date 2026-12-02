import type { ReactNode } from 'react'
import { cx } from '../lib/cx'
import styles from './EmptyState.module.css'

type Props = { title: string; children?: ReactNode; action?: ReactNode; className?: string }

/** Hairline above and below, a serif title, one sentence, one button. Section 8.9. */
export function EmptyState({ title, children, action, className }: Props) {
  return (
    <div className={cx(styles.empty, className)}>
      <div className={cx('t-display-3', styles.title)}>{title}</div>
      {children ? <p className={styles.text}>{children}</p> : null}
      {action ? <div className={styles.action}>{action}</div> : null}
    </div>
  )
}
