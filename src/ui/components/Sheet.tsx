import { useEffect, useId, useRef } from 'react'
import type { MouseEvent, ReactNode } from 'react'
import styles from './Sheet.module.css'

type Props = {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}

/**
 * The one elevated surface. Built on a modal dialog element, so focus is trapped, the page
 * behind is inert, and Escape closes it. The backdrop closes it too.
 */
export function Sheet({ open, onClose, title, children }: Props) {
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
      className={styles.sheet}
      aria-labelledby={titleId}
      aria-modal="true"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={onBackdrop}
    >
      <div className={styles.body}>
        <h2 id={titleId} className={`t-display-3 ${styles.title}`}>
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  )
}
