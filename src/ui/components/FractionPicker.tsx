import { useEffect, useState } from 'react'
import { isCount, roundUnit } from '@core/index'
import { cx } from '../lib/cx'
import { trimNumber } from '../lib/labels'
import { Chip } from './Chip'
import { Field } from './Field'
import styles from './FractionPicker.module.css'

const FRACTIONS: { label: string; of: number }[] = [
  { label: 'Whole package', of: 1 },
  { label: 'Three quarters', of: 0.75 },
  { label: 'Half', of: 0.5 },
  { label: 'Quarter', of: 0.25 },
  { label: 'Almost gone', of: 0.1 },
]

type Props = {
  /** The item's base unit, for example g or ml. */
  unit: string
  packageUnit: string | null
  packageContains: number | null
  /** True when the package came from the typical sizes table. */
  assumed: boolean
  /** Tapping the assumption line opens the package fields. */
  onEditPackage?: () => void
  /** Current quantity in the base unit, or null when nothing is chosen. */
  value: number | null
  onChange: (qty: number) => void
  /** Hide the numeric Field when the caller has its own exact entry. */
  showNumeric?: boolean
  numericLabel?: string
}

function parse(text: string): number | null {
  const n = Number(text.trim())
  return text.trim() !== '' && Number.isFinite(n) && n >= 0 ? n : null
}

/** A countable unit is whole: 3 cloves, never 3.5. */
const isFraction = (n: number | null, unit: string) => n !== null && isCount(unit) && !Number.isInteger(n)

/**
 * Whole package, three quarters, half, quarter, almost gone, as chips, plus a numeric Field.
 * Chips are fractions of the package, converted to the base unit. When the package was a
 * default, a small line says so, and tapping it opens the package fields.
 */
export function FractionPicker({
  unit,
  packageUnit,
  packageContains,
  assumed,
  onEditPackage,
  value,
  onChange,
  showNumeric = true,
  numericLabel = 'Quantity',
}: Props) {
  const hasPackage = packageUnit !== null && packageUnit !== '' && packageContains !== null && packageContains > 0
  const [text, setText] = useState(value === null ? '' : trimNumber(value))

  useEffect(() => {
    if (parse(text) !== value) setText(value === null ? '' : trimNumber(value))
    // Only react to outside changes of value.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  // A package of 1, or anything countable, has no useful quarters.
  const showChips = hasPackage && packageContains !== 1 && !isCount(unit)
  const wholeOnly = isCount(unit) && isFraction(parse(text), unit)

  const qtyFor = (of: number) => (hasPackage ? roundUnit(of * packageContains, unit) : 0)
  const unitWord = unit === '' ? '' : ` ${unit}`

  return (
    <div className={styles.picker}>
      {showChips ? (
        <div className={styles.chips} role="group" aria-label="Fraction of a package">
          {FRACTIONS.map((f) => (
            <Chip key={f.label} selected={value !== null && value === qtyFor(f.of)} onClick={() => onChange(qtyFor(f.of))}>
              {f.label}
            </Chip>
          ))}
        </div>
      ) : null}
      {showNumeric ? (
        <Field
          label={numericLabel}
          inputMode="decimal"
          autoComplete="off"
          value={text}
          hint={wholeOnly ? `Whole numbers for ${unit || 'items'}` : unit ? `In ${unit}` : undefined}
          aria-invalid={wholeOnly || undefined}
          onChange={(e) => {
            setText(e.target.value)
            const n = parse(e.target.value)
            if (n !== null && !isFraction(n, unit)) onChange(n)
          }}
        />
      ) : null}
      {hasPackage && assumed ? (
        <button type="button" className={cx('t-small', styles.assumption)} onClick={onEditPackage}>
          assuming a {packageContains}
          {unitWord} {packageUnit}, tap to change
        </button>
      ) : null}
    </div>
  )
}
