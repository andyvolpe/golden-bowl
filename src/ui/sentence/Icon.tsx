import { ICONS } from './icons'
import type { IconName } from './icons'
import styles from './sentence.module.css'

/**
 * A line drawing beside a word. Decorative: the word carries the meaning, the drawing is
 * hidden from assistive tech. Sized by `size` in px, coloured by the text it sits in.
 */
export function Icon({ name, size = 18, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      className={className ? `${styles.ico} ${className}` : styles.ico}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      {ICONS[name].map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  )
}
