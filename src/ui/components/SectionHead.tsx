import type { ReactNode } from 'react'
import { cx } from '../lib/cx'
import styles from './SectionHead.module.css'

type Props = {
  children: ReactNode
  /** A mono note at the right: "scaled 1.5x", "10 steps". */
  note?: ReactNode
  /** 1px ink rule (default) or the hairline. */
  rule?: 'ink' | 'linen'
  id?: string
  as?: 'h2' | 'h3' | 'div'
  className?: string
}

/** Eyebrow at the left, mono note at the right, a rule beneath. */
export function SectionHead({ children, note, rule = 'ink', id, as: Tag = 'h2', className }: Props) {
  return (
    <div className={cx(styles.head, rule === 'linen' && styles.linen, className)}>
      <Tag id={id} className={cx('t-micro', styles.label)}>
        {children}
      </Tag>
      {note !== undefined ? <span className={cx('t-quantity', styles.note)}>{note}</span> : null}
    </div>
  )
}
