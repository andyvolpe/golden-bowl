import { useEffect, useId, useRef } from 'react'
import type { MouseEvent, ReactNode } from 'react'
import { cx } from '../lib/cx'
import styles from './Sheet.module.css'

type Props = {
  open: boolean
  onClose: () => void
  title: string
  /** One sentence under the title. */
  lede?: ReactNode
  /** Buttons in the recessed foot. Put a Spacer between left and right groups. */
  foot?: ReactNode
  children: ReactNode
  className?: string
}

/**
 * The one elevated surface: head with a hairline, scrolling body, recessed foot. Built on a
 * modal dialog element, so focus is trapped, the page behind is inert, and Escape closes it.
 * The backdrop closes it too. Section 3 and 8.6.
 */
export function Sheet({ open, onClose, title, lede, foot, children, className }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const d = ref.current
    if (!open || !d) return
    if (!d.open) d.showModal()
    return () => {
      if (d.open) d.close()
    }
  }, [open])

  if (!open) return null

  const onBackdrop = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target === ref.current) onClose()
  }

  return (
    <dialog
      ref={ref}
      className={cx(styles.sheet, className)}
      aria-labelledby={titleId}
      aria-modal="true"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={onBackdrop}
    >
      <div className={styles.frame}>
        <div className={styles.head}>
          <h2 id={titleId} className={cx('t-display-3', styles.title)}>
            {title}
          </h2>
          {lede ? <p className={styles.lede}>{lede}</p> : null}
        </div>
        <div className={styles.body}>{children}</div>
        {foot ? <div className={styles.foot}>{foot}</div> : null}
      </div>
    </dialog>
  )
}

/** Pushes what follows to the far side of a foot or an action bar. */
export function Spacer() {
  return <span className={styles.spacer} aria-hidden="true" />
}
