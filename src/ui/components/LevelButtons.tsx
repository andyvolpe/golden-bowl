import type { Level } from '@core/index'
import { Chip } from './Chip'
import styles from './LevelButtons.module.css'

const LEVELS: { value: Level; label: string }[] = [
  { value: 'full', label: 'Full' },
  { value: 'half', label: 'Half' },
  { value: 'low', label: 'Low' },
  { value: 'out', label: 'Out' },
]

type Props = {
  value: Level | null
  onChange: (level: Level) => void
  disabled?: boolean
  label?: string
}

/** Four 44px buttons. The current level is selected as a Chip. No number anywhere. */
export function LevelButtons({ value, onChange, disabled, label = 'Level' }: Props) {
  return (
    <div className={styles.group} role="group" aria-label={label}>
      {LEVELS.map((l) => (
        <Chip
          key={l.value}
          className={styles.button}
          selected={value === l.value}
          disabled={disabled}
          onClick={() => onChange(l.value)}
        >
          {l.label}
        </Chip>
      ))}
    </div>
  )
}
