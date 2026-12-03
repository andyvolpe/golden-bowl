import type { ReactNode } from 'react'
import { cx } from '../lib/cx'
import styles from './EmptyState.module.css'

type Props = { title: string; children?: ReactNode; action?: ReactNode; className?: string }

/** A serif title, one sentence, one button. Framed by hairlines, never a dashed box. */
export function EmptyState({ title, children, action, className }: Props) {
  return (
    <div className={cx(styles.empty, className)}>
      <div className={cx('t-h2', styles.title)}>{title}</div>
      {children ? <p className={styles.text}>{children}</p> : null}
      {action ? <div className={styles.action}>{action}</div> : null}
    </div>
  )
}
