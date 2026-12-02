import { useId } from 'react'
import type { ComponentProps, ReactNode } from 'react'
import { cx } from '../lib/cx'
import { MicroLabel } from './MicroLabel'
import styles from './Field.module.css'

type Common = {
  /** Micro label above the control. Omit for a bare control, and give it an aria-label. */
  label?: ReactNode
  hint?: ReactNode
  wrapperClassName?: string
}
type InputProps = Common & { as?: 'input' } & ComponentProps<'input'>
type SelectProps = Common & { as: 'select' } & ComponentProps<'select'>

/** Bone-raised fill, 1px hairline, 2px radius, brass focus. Also styles a select. */
export function Field(props: InputProps | SelectProps) {
  const autoId = useId()
  const { label, hint, wrapperClassName } = props
  const id = props.id ?? autoId
  const hintId = hint ? `${id}-hint` : undefined
  let control: ReactNode
  if (props.as === 'select') {
    const { as: _a, label: _l, hint: _h, wrapperClassName: _w, className, ...rest } = props
    control = <select id={id} aria-describedby={hintId} className={cx('t-body', styles.control, styles.select, className)} {...rest} />
  } else {
    const { as: _a, label: _l, hint: _h, wrapperClassName: _w, className, ...rest } = props
    control = <input id={id} aria-describedby={hintId} className={cx('t-body', styles.control, className)} {...rest} />
  }
  return (
    <div className={cx(styles.field, wrapperClassName)}>
      {label ? (
        <label htmlFor={id} className={styles.label}>
          <MicroLabel as="span">{label}</MicroLabel>
        </label>
      ) : null}
      {control}
      {hint ? (
        <div id={hintId} className={cx('t-small', styles.hint)}>
          {hint}
        </div>
      ) : null}
    </div>
  )
}
