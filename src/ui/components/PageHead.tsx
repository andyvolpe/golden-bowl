import type { ReactNode } from 'react'
import { cx } from '../lib/cx'
import styles from './PageHead.module.css'

type Props = {
  /** "The library", "The pantry", "The list". */
  title: string
  lede?: ReactNode
  /** A button on the same baseline at the right. */
  action?: ReactNode
  eyebrow?: string
  className?: string
}

/** Every list page opens with this: Fraunces title, serif lede, optional action. Section 8.2. */
export function PageHead({ title, lede, action, eyebrow, className }: Props) {
  return (
    <div className={cx(styles.head, className)}>
      <div className={styles.text}>
        {eyebrow ? <span className={cx('t-micro', styles.eyebrow)}>{eyebrow}</span> : null}
        <h1 className={cx('t-display-1', styles.title)}>{title}</h1>
        {lede ? <p className={cx('t-lede', styles.lede)}>{lede}</p> : null}
      </div>
      {action ? <div className={styles.action}>{action}</div> : null}
    </div>
  )
}
