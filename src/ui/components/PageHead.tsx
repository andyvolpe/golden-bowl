import type { ReactNode } from 'react'
import { cx } from '../lib/cx'
import { MicroLabel } from './MicroLabel'
import styles from './PageHead.module.css'

type Props = {
  title: ReactNode
  lede?: ReactNode
  /** Small tracked caps above the title. */
  eyebrow?: ReactNode
  /** One control at the right of the title, for example a plus icon button. */
  action?: ReactNode
  className?: string
}

/** The top of every page: eyebrow, serif title, optional lede and one action. */
export function PageHead({ title, lede, eyebrow, action, className }: Props) {
  return (
    <header className={cx(styles.head, className)}>
      <div className={styles.row}>
        <div className={styles.text}>
          {eyebrow ? <MicroLabel as="p" className={styles.eyebrow}>{eyebrow}</MicroLabel> : null}
          <h1 className={cx('t-h1', styles.title)}>{title}</h1>
        </div>
        {action ? <div className={styles.action}>{action}</div> : null}
      </div>
      {lede ? <p className={cx('t-lede', styles.lede)}>{lede}</p> : null}
    </header>
  )
}
