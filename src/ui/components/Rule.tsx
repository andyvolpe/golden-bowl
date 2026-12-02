import { cx } from '../lib/cx'
import styles from './Rule.module.css'

/** 1px linen hairline. The primary structural device. */
export function Rule({ className }: { className?: string }) {
  return <hr className={cx(styles.rule, className)} />
}
