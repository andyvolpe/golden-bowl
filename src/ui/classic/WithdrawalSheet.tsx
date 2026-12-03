import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { fmtAmt, fmtQty } from '@core/index'
import type { Level, WithdrawalLine, WithdrawalPlan } from '@core/index'
import { api } from '../api/client'
import { Button, Icon, LevelButtons, SectionHead, Sheet, Spacer, useToast } from '../components'
import { clearCookSession, readCookSession, readTonight, setTonight, usePantry } from '../data'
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
export function WithdrawalSheet({ open, ...rest }: Props) {
  if (!open) return null
  return <Withdrawal {...rest} />
}

type LineState = { checked: boolean; amount: string }

/** What is worth saying under a line, in the order the owner needs it. */
function lineNotes(l: WithdrawalLine): { facts: string; flag: string | null } {
  const facts = l.manual ? '' : `Have ${fmtQty(l.inStock, l.unit)}. Recipe uses ${fmtQty(l.amount, l.unit)}`
  if (l.manual) return { facts, flag: 'Units do not match, enter it yourself' }
  if (l.inStock <= 0) return { facts, flag: 'None in stock, enter what you used' }
  if (l.capped) return { facts, flag: 'Capped at what was there' }
  return { facts, flag: null }
}

function Withdrawal({ onClose, recipeId, title, servings, clientId }: Omit<Props, 'open'>) {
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
    // Only this recipe's own session ends here. Cooking it already, from the recipe page, must
    // not wipe a cook in progress for something else.
    if (readCookSession()?.recipeId === recipeId) clearCookSession()
    if (readTonight() === recipeId) setTonight(null)
    navigate(`/classic/recipes/${encodeURIComponent(recipeId)}`, { replace: true })
  }

  /** One call for both Withdraw and Skip. Skip sends no lines, so the cook still reaches the log. */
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
    navigate('/classic/pantry', { state: { addItemName: name } })
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="Withdraw from the pantry"
      lede={`Cooked ${title} for ${servings}. Adjust anything that is off, then confirm. Nothing changes until you do.`}
      foot={
        <>
          <Button variant="quiet" onClick={() => void submit(true)} disabled={busy}>
            Skip
          </Button>
          <Spacer />
          <Button variant="bare" onClick={onClose} disabled={busy}>
            Back
          </Button>
          <Button variant="primary" onClick={() => void submit(false)} disabled={busy || !plan}>
            <Icon name="check" />
            Withdraw and log
          </Button>
        </>
      }
    >
      {loadError ? (
        <p role="alert" className={`t-small ${page.error} ${styles.message}`}>
          {loadError}
        </p>
      ) : !plan ? (
        <p className={`t-small ${styles.message} ${page.muted}`}>Working out what you used.</p>
      ) : (
        <>
          {plan.lines.length > 0 ? (
            <section aria-labelledby="wd-qty" className={styles.group}>
              <SectionHead id="wd-qty" as="h3">
                Used from the pantry
              </SectionHead>
              <ul className={styles.list}>
                {plan.lines.map((l) => {
                  const s = lines[l.pantryItemId]
                  if (!s) return null
                  const { facts, flag } = lineNotes(l)
                  return (
                    <li key={l.pantryItemId} className={styles.row}>
                      <label className={styles.checkWrap}>
                        <input
                          type="checkbox"
                          className={styles.check}
                          checked={s.checked}
                          aria-label={`Withdraw ${l.name}`}
                          onChange={(e) => setLine(l.pantryItemId, { checked: e.target.checked })}
                        />
                      </label>
                      <div className={styles.nameCell}>
                        <span className={styles.name}>{l.name}</span>
                        {facts ? <span className={styles.detail}>{facts}</span> : null}
                        {flag ? (
                          <span className={`${styles.detail} ${styles.flag}`}>
                            <span className={styles.flagDot} aria-hidden="true" />
                            {flag}
                          </span>
                        ) : null}
                        {l.note ? <span className={styles.detail}>{l.note}</span> : null}
                      </div>
                      <div className={styles.amount}>
                        <input
                          className={styles.input}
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
                        <span className={styles.unit}>{l.unit || 'whole'}</span>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>
          ) : null}

          {plan.levelLines.length > 0 ? (
            <section aria-labelledby="wd-level" className={styles.group}>
              <SectionHead id="wd-level" as="h3">
                Running low on any of these?
              </SectionHead>
              <ul className={styles.list}>
                {plan.levelLines.map((l) => (
                  <li key={l.pantryItemId} className={styles.levelRow}>
                    <div className={styles.nameCell}>
                      <span className={styles.name}>{l.name}</span>
                      <span className={styles.detail}>{l.ingredientNames.join(', ')}</span>
                    </div>
                    <LevelButtons
                      label={`Level of ${l.name}`}
                      value={levels[l.pantryItemId] ?? null}
                      onChange={(level) =>
                        setLevels((cur) => ({ ...cur, [l.pantryItemId]: cur[l.pantryItemId] === level ? null : level }))
                      }
                    />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {plan.untracked.length > 0 ? (
            <section aria-labelledby="wd-untracked" className={styles.group}>
              <SectionHead id="wd-untracked" as="h3">
                Not tracked
              </SectionHead>
              <ul className={styles.list}>
                {plan.untracked.map((u, i) => (
                  <li key={`${u.ingredientName}-${i}`} className={styles.untrackedRow}>
                    <div className={styles.nameCell}>
                      <span className={styles.name}>{u.ingredientName}</span>
                      <span className={styles.detail}>{fmtAmt(u.amount, u.unit)}</span>
                    </div>
                    <Button variant="quiet" size="sm" onClick={() => track(u.ingredientName)}>
                      Track this
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}

      {error ? (
        <p role="alert" className={`t-small ${page.error} ${styles.message}`}>
          {error}
        </p>
      ) : null}
    </Sheet>
  )
}
