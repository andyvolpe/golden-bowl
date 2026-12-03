import type { ComponentProps, ElementType } from 'react'
import { cx } from '../lib/cx'

type Props<T extends ElementType> = { as?: T; className?: string } & Omit<ComponentProps<T>, 'as' | 'className'>

/** Small tracked caps in the second ink. Section labels, field labels, eyebrows. */
export function MicroLabel<T extends ElementType = 'span'>({ as, className, ...rest }: Props<T>) {
  const Tag = (as ?? 'span') as ElementType
  return <Tag className={cx('t-caps', className)} {...rest} />
}
