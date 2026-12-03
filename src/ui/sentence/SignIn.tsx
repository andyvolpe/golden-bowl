/** The door. One sentence, one line for the passphrase. */
import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { ApiError, api } from '../api/client'
import { cx } from '../lib/cx'
import { errorMessage } from '../lib/labels'
import { fieldFor, timeLine } from './shared'
import styles from './sentence.module.css'

export function SignIn() {
  const [passphrase, setPassphrase] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'
  const now = new Date()
  const field = fieldFor(now.getHours())

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!passphrase || busy) return
    setBusy(true)
    setError(null)
    try {
      await api.session.signIn(passphrase)
      navigate(from, { replace: true })
    } catch (err) {
      setError(err instanceof ApiError && err.status === 401 ? 'That is not it. Try again.' : errorMessage(err))
      setPassphrase('')
      input.current?.focus()
    } finally {
      setBusy(false)
    }
  }

  const style = {
    '--f-bg': field.bg,
    '--f-ink': field.ink,
    '--f-ink2': field.ink2,
    '--f-ink3': field.ink3,
    '--f-accent': field.accent,
    '--f-rule': field.rule,
  } as React.CSSProperties

  return (
    <div className={styles.layer} style={style}>
      <div className={cx(styles.column, styles.signIn)}>
        <p className={styles.time}>{timeLine(now)}</p>
        <p className={styles.sentence} style={{ marginTop: 24 }}>
          <em>Golden Bowl.</em> The kitchen ledger.
        </p>
        <form onSubmit={submit} className={styles.tellForm} style={{ marginTop: 40, maxWidth: 420 }}>
          <input
            ref={input}
            className={styles.tellInput}
            type="password"
            aria-label="Passphrase"
            placeholder="Passphrase"
            autoFocus
            autoComplete="current-password"
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            aria-invalid={error ? true : undefined}
            enterKeyHint="go"
          />
        </form>
        {error ? (
          <p role="alert" className={cx(styles.reply, styles.flagWord)} style={{ marginTop: 14 }}>
            {error}
          </p>
        ) : null}
      </div>
    </div>
  )
}
