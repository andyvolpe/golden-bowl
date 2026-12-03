import type { ReactNode } from 'react'
import { cx } from '../lib/cx'
import { MicroLabel } from './MicroLabel'
import styles from './SectionHead.module.css'

type Props = {
  children: ReactNode
  /** Quiet text or a link at the right, for example a count or "See pantry". */
  note?: ReactNode
  id?: string
  as?: 'h2' | 'h3' | 'div'
  className?: string
}

/** Tracked caps at the left, a note at the right, a hairline under both. */
export function SectionHead({ children, note, id, as: Tag = 'h2', className }: Props) {
  return (
    <div className={cx(styles.head, className)}>
      <MicroLabel as={Tag} id={id} className={styles.label}>
        {children}
      </MicroLabel>
      {note !== undefined ? <span className={cx('t-small', styles.note)}>{note}</span> : null}
    </div>
  )
}
