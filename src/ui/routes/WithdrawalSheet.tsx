import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { fmtAmt } from '@core/index'
import type { Level, WithdrawalPlan } from '@core/index'
import { api } from '../api/client'
import { Button, Field, LevelButtons, MicroLabel, Row, Sheet, useToast } from '../components'
import { clearCookSession, usePantry } from '../data'
import { errorMessage, trimNumber } from '../lib/labels'
import page from './page.module.css'
import styles from './WithdrawalSheet.module.css'

type Props = {
  open: boolean
  onClose: () => void
  recipeId: string
  title: string
  servings: number
  /** The cook's id from its stored session. Stable across reopening, so a retry is idempotent. */
  clientId: string
}

/** The one place a cook touches the pantry: a plan to confirm, never a silent deduction. */
export function WithdrawalSheet({ open, onClose, ...rest }: Props) {
  return (
    <Sheet open={open} onClose={onClose} title="Record this cook">
      <Body onClose={onClose} {...rest} />
    </Sheet>
  )
}

type LineState = { checked: boolean; amount: string }

function Body({ onClose, recipeId, title, servings, clientId }: Omit<Props, 'open'>) {
  const navigate = useNavigate()
  const toast = useToast()
  const { reload } = usePantry()
  const [plan, setPlan] = useState<WithdrawalPlan | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [lines, setLines] = useState<Record<string, LineState>>({})
  const [levels, setLevels] = useState<Record<string, Level | null>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    api.recipes
      .plan(recipeId, servings)
      .then((p) => {
        if (!live) return
        const next: Record<string, LineState> = {}
        for (const l of p.lines) {
          // The server already capped the proposal; the sheet only shows it.
          const empty = l.manual || l.inStock <= 0 || l.suggested <= 0
          next[l.pantryItemId] = {
            checked: l.checked && !empty,
            amount: empty ? '' : trimNumber(l.suggested),
          }
        }
        setLines(next)
        setPlan(p)
      })
      .catch((e: unknown) => live && setLoadError(errorMessage(e)))
    return () => {
      live = false
    }
  }, [recipeId, servings])

  const setLine = (id: string, patch: Partial<LineState>) =>
    setLines((cur) => ({ ...cur, [id]: { ...cur[id]!, ...patch } }))

  const leave = () => {
    clearCookSession()
    navigate(`/recipes/${encodeURIComponent(recipeId)}`, { replace: true })
  }

  /** One call for both Record and Skip. Skip sends no lines, so the cook still reaches the log. */
  async function submit(skip: boolean) {
    if (busy) return
    if (!skip && !plan) return
    setBusy(true)
    setError(null)
    // Line ids derive from the cook's id, so a retry after a lost response repeats the same ids.
    const confirmed =
      skip || !plan
        ? []
        : plan.lines.flatMap((l) => {
            const s = lines[l.pantryItemId]
            const amount = Number(s?.amount)
            return s && s.checked && Number.isFinite(amount) && amount > 0
              ? [{ pantryItemId: l.pantryItemId, amount, clientId: `${clientId}:${l.pantryItemId}` }]
              : []
          })
    const levelChanges =
      skip || !plan
        ? []
        : plan.levelLines.flatMap((l) => {
            const level = levels[l.pantryItemId]
            return level ? [{ pantryItemId: l.pantryItemId, level, clientId: `${clientId}:${l.pantryItemId}` }] : []
          })
    try {
      const result = await api.cooks.finish({ recipeId, servings, clientId, confirmed, levelChanges })
      reload()
      const added = result.restock.length
      toast(`Recorded ${title}${added > 0 ? `. Added ${added} to the list` : ''}`)
      leave()
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  function track(name: string) {
    toast(`Add ${name} to the pantry. Your cook is kept.`)
    navigate('/pantry', { state: { addItemName: name } })
  }

  if (loadError) {
    return (
      <>
        <p role="alert" className={`t-small ${page.error}`}>
          {loadError}
        </p>
        {error ? (
          <p role="alert" className={`t-small ${page.error}`}>
            {error}
          </p>
        ) : null}
        <div className={page.actions} style={{ justifyContent: 'flex-end' }}>
          <Button variant="quiet" onClick={onClose} disabled={busy}>
            Back to the cook
          </Button>
          <Button variant="quiet" onClick={() => void submit(true)} disabled={busy}>
            Skip
          </Button>
        </div>
      </>
    )
  }
  if (!plan) return <p className={`t-body ${page.empty}`}>Working out what you used.</p>

  return (
    <>
      <p className={`t-small ${page.meta} ${styles.intro}`}>
        {title}, {servings} {servings === 1 ? 'serving' : 'servings'}. Nothing changes until you record it.
      </p>

      {plan.lines.length > 0 ? (
        <section aria-labelledby="wd-qty">
          <MicroLabel as="h3" id="wd-qty" className={styles.head}>
            Used from the pantry
          </MicroLabel>
          {plan.lines.map((l) => {
            const s = lines[l.pantryItemId]
            if (!s) return null
            const out = l.inStock <= 0
            return (
              <Row key={l.pantryItemId} className={styles.qtyRow}>
                <input
                  type="checkbox"
                  className={styles.check}
                  checked={s.checked}
                  aria-label={`Withdraw ${l.name}`}
                  onChange={(e) => setLine(l.pantryItemId, { checked: e.target.checked })}
                />
                <div className={styles.nameCell}>
                  <span className="t-body">{l.name}</span>
                  {l.capped && !out ? <span className={`t-small ${page.meta}`}>capped at what was in stock</span> : null}
                  {l.note ? <span className={`t-small ${page.meta}`}>{l.note}</span> : null}
                  {l.manual ? <span className={`t-small ${page.meta}`}>enter what you used</span> : null}
                  {out ? (
                    <span className={`t-small ${page.meta}`}>out of stock, enter what you used if you bought some</span>
                  ) : null}
                </div>
                <div className={styles.amount}>
                  <Field
                    aria-label={`Amount of ${l.name} used`}
                    inputMode="decimal"
                    autoComplete="off"
                    value={s.amount}
                    onChange={(e) => {
                      const v = e.target.value
                      // Typing an amount into an unchecked line means the owner wants it.
                      setLine(l.pantryItemId, { amount: v, ...(v.trim() !== '' && !s.checked ? { checked: true } : {}) })
                    }}
                  />
                  <span className={`t-small ${page.meta}`}>{l.unit || 'whole'}</span>
                </div>
              </Row>
            )
          })}
        </section>
      ) : null}

      {plan.levelLines.length > 0 ? (
        <section aria-labelledby="wd-level">
          <MicroLabel as="h3" id="wd-level" className={styles.head}>
            Running low on any of these?
          </MicroLabel>
          {plan.levelLines.map((l) => (
            <Row key={l.pantryItemId} className={styles.levelRow}>
              <div className={styles.nameCell}>
                <span className="t-body">{l.name}</span>
                <span className={`t-small ${page.meta}`}>{l.ingredientNames.join(', ')}</span>
              </div>
              <LevelButtons
                label={`Level of ${l.name}`}
                value={levels[l.pantryItemId] ?? null}
                onChange={(level) =>
                  setLevels((cur) => ({ ...cur, [l.pantryItemId]: cur[l.pantryItemId] === level ? null : level }))
                }
              />
            </Row>
          ))}
        </section>
      ) : null}

      {plan.untracked.length > 0 ? (
        <section aria-labelledby="wd-untracked">
          <MicroLabel as="h3" id="wd-untracked" className={styles.head}>
            Not tracked
          </MicroLabel>
          {plan.untracked.map((u, i) => (
            <Row key={`${u.ingredientName}-${i}`} className={styles.untrackedRow}>
              <span className="t-body">{u.ingredientName}</span>
              <span className={`t-small ${page.meta}`}>{fmtAmt(u.amount, u.unit)}</span>
              <Button variant="quiet" onClick={() => track(u.ingredientName)}>
                Track this
              </Button>
            </Row>
          ))}
        </section>
      ) : null}

      {error ? (
        <p role="alert" className={`t-small ${page.error}`}>
          {error}
        </p>
      ) : null}

      <div className={styles.footer}>
        <Button variant="quiet" onClick={onClose} disabled={busy}>
          Back to the cook
        </Button>
        <Button variant="quiet" onClick={() => void submit(true)} disabled={busy}>
          Skip
        </Button>
        <Button variant="accent" onClick={() => void submit(false)} disabled={busy}>
          Record cook
        </Button>
      </div>
    </>
  )
}
