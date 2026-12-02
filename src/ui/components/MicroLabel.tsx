import type { ReactNode } from 'react'
import { cx } from '../lib/cx'
import styles from './MicroLabel.module.css'

type Props = {
  as?: 'div' | 'span' | 'h2' | 'h3' | 'p'
  id?: string
  className?: string
  children: ReactNode
}

/** Technical register label, above every field and section. */
export function MicroLabel({ as: Tag = 'div', id, className, children }: Props) {
  return (
    <Tag id={id} className={cx('t-micro', styles.label, className)}>
      {children}
    </Tag>
  )
}
