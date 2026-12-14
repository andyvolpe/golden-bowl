/**
 * The mirror of the withdrawal: the bags came, the app proposes what goes back into the pantry,
 * the owner confirms. One line per delivered item, the package when there is one. Nothing moves
 * until the owner says so.
 */
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { fmtAmt, isCount, pluralUnit } from '@core/index'
import type { Level, PutAwayPlan } from '@core/index'
import { api, newClientId } from '../api/client'
import { useToast } from '../components'
import { announceShoppingChange, usePantry } from '../data'
import { cx } from '../lib/cx'
import { errorMessage, trimNumber } from '../lib/labels'
import { Foot, Head, Layer, Word, useHour } from './shared'
import { Icon } from './Icon'
import styles from './sentence.module.css'

type LineState = { checked: boolean; amount: string }

export function PutAway() {
  const { now, field } = useHour()
  const navigate = useNavigate()
  const toast = useToast()
  const { reload } = usePantry()
  const [plan, setPlan] = useState<PutAwayPlan | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [lines, setLines] = useState<Record<string, LineState>>({})
  const [levels, setLevels] = useState<Record<string, Level>>({})
  const [clientId] = useState(() => newClientId())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<ReactNode>(null)

  useEffect(() => {
    let live = true
    api.shopping
      .putAwayPlan()
      .then((p) => {
        if (!live) return
        const next: Record<string, LineState> = {}
        for (const l of p.lines) next[l.pantryItemId] = { checked: l.checked && l.suggested !== null, amount: l.suggested === null ? '' : trimNumber(l.suggested) }
        const lv: Record<string, Level> = {}
        for (const l of p.levelLines) lv[l.pantryItemId] = 'full'
        setLines(next)
        setLevels(lv)
        setPlan(p)
      })
      .catch((e: unknown) => live && setLoadError(errorMessage(e)))
    return () => {
      live = false
    }
  }, [])

  const setLine = (id: string, patch: Partial<LineState>) => setLines((cur) => ({ ...cur, [id]: { ...cur[id]!, ...patch } }))

  async function confirm() {
    if (busy || !plan) return
    setBusy(true)
    setError(null)
    const confirmed = plan.lines.flatMap((l) => {
      const s = lines[l.pantryItemId]
      const amount = Number(s?.amount)
      return s && s.checked && Number.isFinite(amount) && amount > 0
        ? [{ lineId: l.lineId, pantryItemId: l.pantryItemId, amount, clientId: `${clientId}:${l.pantryItemId}` }]
        : []
    })
    const levelChanges = plan.levelLines.map((l) => ({
      lineId: l.lineId,
      pantryItemId: l.pantryItemId,
      level: levels[l.pantryItemId] ?? 'full',
      clientId: `${clientId}:${l.pantryItemId}`,
    }))
    try {
      const r = await api.shopping.putAway({ confirmed, levels: levelChanges })
      reload()
      announceShoppingChange()
      const n = r.adjustments.length
      toast(n ? `Put away ${n}. The list is clear.` : 'The list is clear.')
      navigate('/#list', { replace: true })
    } catch (e) {
      setError(<>{errorMessage(e)}</>)
      setBusy(false)
    }
  }

  const ticked = plan ? plan.lines.filter((l) => lines[l.pantryItemId]?.checked).length + plan.levelLines.length : 0
  const nothing = plan && plan.lines.length === 0 && plan.levelLines.length === 0

  return (
    <Layer field={field}>
      <Head now={now} right={<Word to="/#list">List</Word>} />

      <section className={styles.lead}>
        <p className={styles.sentence}>The bags are in.</p>
        <p className={styles.aside}>
          {loadError
            ? loadError
            : !plan
              ? 'Working out what came.'
              : nothing
                ? plan.untracked.length
                  ? 'Nothing here is tracked by quantity, so there is nothing to put away. Confirm to clear the list.'
                  : 'Nothing was delivered.'
                : 'Confirm what goes into the pantry. Edit any amount. Nothing changes until you confirm.'}
        </p>
        {plan && nothing && plan.untracked.length === 0 ? (
          <p className={styles.actions}>
            <Word to="/#list" className={styles.primary}>
              Back to the list
            </Word>
          </p>
        ) : plan ? (
          <p className={styles.actions}>
            <Word onClick={() => void confirm()} disabled={busy} className={styles.primary}>
              {nothing ? 'Clear the list' : `Put away ${ticked}`}
            </Word>
            <span className={styles.sep}> · </span>
            <Word to="/#list">Not yet</Word>
          </p>
        ) : null}
        {error ? (
          <p className={cx(styles.reply, styles.flagWord)} role="alert">
            {error}
          </p>
        ) : null}
      </section>

      {plan && plan.lines.length > 0 ? (
        <section id="into" className={styles.part}>
          <h2 className={styles.caps}><Icon name="jar" />Into the pantry</h2>
          <ul className={styles.lines}>
            {plan.lines.map((l) => {
              const s = lines[l.pantryItemId]
              if (!s) return null
              return (
                <li key={l.pantryItemId} className={styles.line}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={s.checked}
                    aria-label={`Put away ${l.name}`}
                    className={styles.tick}
                    onClick={() => setLine(l.pantryItemId, { checked: !s.checked })}
                  >
                    <span className={styles.box} aria-hidden="true" />
                  </button>
                  <span>
                    <span className={cx(styles.lineName, !s.checked && styles.lineMuted)}>{l.name}</span>
                    {l.note ? <span className={cx(styles.lineNote, l.suggested === null && styles.flagWord)}>{l.note}</span> : null}
                  </span>
                  <span className={styles.lineAmount}>
                    <input
                      className={styles.amountInput}
                      aria-label={`Amount of ${l.name} put away`}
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
        <section id="levels" className={styles.part}>
          <h2 className={styles.caps}><Icon name="shaker" />Back to full</h2>
          <ul className={styles.lines}>
            {plan.levelLines.map((l) => (
              <li key={l.pantryItemId} className={cx(styles.line, styles.lineStatic)}>
                <span>
                  <span className={styles.lineName}>{l.name}</span>
                  <span className={styles.lineNote}>was {l.currentLevel}</span>
                </span>
                <span className={styles.lineAmount} role="group" aria-label={`Level of ${l.name}`}>
                  {(['full', 'half', 'low'] as const).map((lv, i) => (
                    <span key={lv}>
                      {i > 0 ? <span className={styles.dot}> · </span> : null}
                      <Word className={cx((levels[l.pantryItemId] ?? 'full') === lv && styles.chosen)} onClick={() => setLevels((cur) => ({ ...cur, [l.pantryItemId]: lv }))}>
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
        <section id="untracked" className={styles.part}>
          <h2 className={styles.caps}><Icon name="bag" />Not tracked</h2>
          <p className={styles.run}>
            {plan.untracked.map((u, i) => (
              <span key={u.lineId} className={styles.inline}>
                {i > 0 ? <span className={styles.dot}> · </span> : null}
                <span className={cx(styles.item, styles.itemStatic)}>
                  {u.qty !== null ? <span className={styles.qty}>{fmtAmt(u.qty, u.unit)} </span> : null}
                  {u.name}
                </span>
              </span>
            ))}
          </p>
          <p className={styles.runQuiet}>These lines clear with the rest. To track one, add it on Home with an amount.</p>
        </section>
      ) : null}

      <Foot
        parts={[
          ...(plan && plan.lines.length ? [{ id: 'into', label: 'Into the pantry', count: plan.lines.length }] : []),
          ...(plan && plan.levelLines.length ? [{ id: 'levels', label: 'Levels', count: plan.levelLines.length }] : []),
          ...(plan && plan.untracked.length ? [{ id: 'untracked', label: 'Not tracked', count: plan.untracked.length }] : []),
        ]}
      />
    </Layer>
  )
}
