/**
 * The one place a cook touches the pantry: a plan to confirm, never a silent deduction.
 * The server proposes amounts capped at stock; out of stock lines come unticked; level
 * items are asked about, never deducted. Nothing moves until the owner says so.
 */
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { fmtAmt, fmtQty, isCount, matchItem, pluralUnit } from '@core/index'
import type { Level, WithdrawalLine, WithdrawalPlan } from '@core/index'
import { api } from '../api/client'
import { useToast } from '../components'
import { clearCookSession, readCookSession, usePantry } from '../data'
import { cx } from '../lib/cx'
import { errorMessage, trimNumber } from '../lib/labels'
import { Word } from './shared'
import { Icon } from './Icon'
import styles from './sentence.module.css'

type LineState = { checked: boolean; amount: string }

function lineNote(l: WithdrawalLine): { facts: string; flag: string | null } {
  const facts = l.manual ? '' : `have ${fmtQty(l.inStock, l.unit)}, the recipe uses ${fmtQty(l.amount, l.unit)}`
  if (l.manual) return { facts, flag: 'units do not match, write what you used' }
  if (l.inStock <= 0) return { facts, flag: 'none in stock, write what you used' }
  if (l.capped) return { facts, flag: 'capped at what was there' }
  return { facts, flag: null }
}

export function Withdraw({
  recipeId,
  title,
  servings,
  clientId,
  onBack,
}: {
  recipeId: string
  title: string
  servings: number
  /** The cook's id from its stored session. Stable across reopening, so a retry is idempotent. */
  clientId: string
  onBack: () => void
}) {
  const navigate = useNavigate()
  const toast = useToast()
  const { items, reload } = usePantry()
  const [plan, setPlan] = useState<WithdrawalPlan | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [lines, setLines] = useState<Record<string, LineState>>({})
  const [levels, setLevels] = useState<Record<string, Level | null>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<ReactNode>(null)

  useEffect(() => {
    let live = true
    api.recipes
      .plan(recipeId, servings)
      .then((p) => {
        if (!live) return
        const next: Record<string, LineState> = {}
        for (const l of p.lines) {
          const empty = l.manual || l.inStock <= 0 || l.suggested <= 0
          next[l.pantryItemId] = { checked: l.checked && !empty, amount: empty ? '' : trimNumber(l.suggested) }
        }
        setLines(next)
        setPlan(p)
      })
      .catch((e: unknown) => live && setLoadError(errorMessage(e)))
    return () => {
      live = false
    }
  }, [recipeId, servings])

  const setLine = (id: string, patch: Partial<LineState>) => setLines((cur) => ({ ...cur, [id]: { ...cur[id]!, ...patch } }))

  const leave = () => {
    if (readCookSession()?.recipeId === recipeId) clearCookSession()
    navigate('/', { replace: true })
  }

  /** One call for both. Skip sends no lines, so the cook still reaches the log. */
  async function submit(skip: boolean) {
    if (busy || (!skip && !plan)) return
    setBusy(true)
    setError(null)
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
      setError(<>{errorMessage(e)}</>)
      setBusy(false)
    }
  }

  const ticked = plan ? plan.lines.filter((l) => lines[l.pantryItemId]?.checked).length : 0

  return (
    <>
      <section className={styles.lead}>
        <p className={styles.sentence}>
          You cooked <em>{title}</em> for {servings}.
        </p>
        <p className={styles.aside}>
          {loadError
            ? loadError
            : !plan
              ? 'Working out what you used.'
              : plan.lines.length === 0 && plan.levelLines.length === 0
                ? 'Nothing here is tracked by quantity, so there is nothing to take out.'
                : 'Confirm what to take out of the pantry. Edit any amount. Nothing changes until you confirm.'}
        </p>
        {plan ? (
          <p className={styles.actions}>
            <Word onClick={() => void submit(false)} disabled={busy} className={styles.primary}>
              Take out {ticked === 0 ? 'nothing' : ticked === 1 ? 'the 1 ticked' : `the ${ticked} ticked`}
            </Word>
            <span className={styles.sep}> · </span>
            <Word onClick={() => void submit(true)} disabled={busy}>
              Skip, just log the cook
            </Word>
            <span className={styles.sep}> · </span>
            <Word onClick={onBack} disabled={busy}>
              Back to steps
            </Word>
          </p>
        ) : null}
        {error ? (
          <p className={cx(styles.reply, styles.flagWord)} role="alert">
            {error}
          </p>
        ) : null}
      </section>

      {plan && plan.lines.length > 0 ? (
        <section className={styles.part}>
          <h2 className={styles.caps}><Icon name="jar" />From the pantry</h2>
          <ul className={styles.lines}>
            {plan.lines.map((l) => {
              const s = lines[l.pantryItemId]
              if (!s) return null
              const { facts, flag } = lineNote(l)
              return (
                <li key={l.pantryItemId} className={styles.line}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={s.checked}
                    aria-label={`Take out ${l.name}`}
                    className={styles.tick}
                    onClick={() => setLine(l.pantryItemId, { checked: !s.checked })}
                  >
                    <span className={styles.box} aria-hidden="true" />
                  </button>
                  <span>
                    <span className={cx(styles.lineName, !s.checked && styles.lineMuted)}>{l.name}</span>
                    {facts ? <span className={styles.lineNote}>{facts}</span> : null}
                    {flag ? <span className={cx(styles.lineNote, styles.flagWord)}>{flag}</span> : null}
                    {l.note ? <span className={styles.lineNote}>{l.note}</span> : null}
                  </span>
                  <span className={styles.lineAmount}>
                    <input
                      className={styles.amountInput}
                      aria-label={`Amount of ${l.name} used`}
                      inputMode="decimal"
                      autoComplete="off"
                      value={s.amount}
                      onChange={(e) => {
                        const v = e.target.value
                        setLine(l.pantryItemId, { amount: v, ...(v.trim() !== '' && !s.checked ? { checked: true } : {}) })
                      }}
                    />
                    <span>{l.unit ? (isCount(l.unit) ? pluralUnit(l.unit, Number(s.amount) || 2) : l.unit) : 'whole'}</span>
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      ) : null}

      {plan && plan.levelLines.length > 0 ? (
        <section className={styles.part}>
          <h2 className={styles.caps}><Icon name="shaker" />Update levels</h2>
          <ul className={styles.lines}>
            {plan.levelLines.map((l) => (
              <li key={l.pantryItemId} className={cx(styles.line, styles.lineStatic)}>
                <span>
                  <span className={styles.lineName}>{l.name}</span>
                  <span className={styles.lineNote}>{l.ingredientNames.join(', ')}, now {l.currentLevel}</span>
                </span>
                <span className={styles.lineAmount} role="group" aria-label={`Level of ${l.name}`}>
                  {(['full', 'half', 'low', 'out'] as const).map((lv, i) => (
                    <span key={lv}>
                      {i > 0 ? <span className={styles.dot}> · </span> : null}
                      <Word
                        className={cx(levels[l.pantryItemId] === lv && styles.chosen)}
                        onClick={() => setLevels((cur) => ({ ...cur, [l.pantryItemId]: cur[l.pantryItemId] === lv ? null : lv }))}
                      >
                        {lv}
                      </Word>
                    </span>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {plan && plan.untracked.length > 0 ? (
        <section className={styles.part}>
          <h2 className={styles.caps}><Icon name="bag" />Not tracked</h2>
          <p className={styles.run}>
            {plan.untracked.map((u, i) => (
              <span key={`${u.ingredientName}-${i}`} className={styles.inline}>
                {i > 0 ? <span className={styles.dot}> · </span> : null}
                <span className={cx(styles.item, styles.itemStatic)}>
                  {u.amount !== null ? <span className={styles.qty}>{fmtAmt(u.amount, u.unit)} </span> : null}
                  {u.ingredientName}
                </span>
              </span>
            ))}
          </p>
          <p className={styles.runQuiet}>
            {(() => {
              const hit = plan.untracked.map((u) => ({ u, it: matchItem(items, u.ingredientName.split(',')[0]!.trim()) })).find((x) => x.it)
              return hit?.it ? (
                <>
                  {hit.u.ingredientName} is <Word to={`/pantry/${encodeURIComponent(hit.it.id)}`}>{hit.it.name}</Word> in the pantry. Save the recipe once and the
                  line links to it.{' '}
                </>
              ) : null
            })()}
            To track one, add it on Home with an amount, such as{' '}
            <Word to={`/?tell=${encodeURIComponent(`2 ${plan.untracked[0]!.ingredientName}`)}`}>2 {plan.untracked[0]!.ingredientName}</Word>. Your cook is
            kept.
          </p>
        </section>
      ) : null}
    </>
  )
}
