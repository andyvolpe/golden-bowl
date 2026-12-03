import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { ApiError, api } from '../api/client'
import { Button, Field } from '../components'
import { cx } from '../lib/cx'
import { errorMessage } from '../lib/labels'
import styles from './SignIn.module.css'

export function SignIn() {
  const [passphrase, setPassphrase] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'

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

  return (
    <div className={styles.wrap}>
      <div className={styles.column}>
        <h1 className={cx('t-h1', styles.mark)}>
          Golden Bowl
          <span className={styles.dot} aria-hidden="true" />
        </h1>
        <p className={cx('t-lede', styles.lede)}>The kitchen ledger.</p>
        <form className={styles.form} onSubmit={submit}>
          <Field
            ref={input}
            label="Passphrase"
            type="password"
            autoFocus
            autoComplete="current-password"
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            aria-invalid={error ? true : undefined}
          />
          {error ? (
            <p role="alert" className={cx('t-small', styles.error)}>
              {error}
            </p>
          ) : null}
          <Button type="submit" size="lg" block disabled={busy}>
            Sign in
          </Button>
        </form>
      </div>
    </div>
  )
}
