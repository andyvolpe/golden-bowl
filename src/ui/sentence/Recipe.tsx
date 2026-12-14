/** A recipe, in the same voice: a sentence says whether you can make it, the rest is prose. */
import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import { buyable, fmtAmt, gaps as computeGaps, readiness, scaleNote, scaleRecipe } from '@core/index'
import { api } from '../api/client'
import { addDays, announceDinnerChange, announceShoppingChange, dayWord, startCookSession, todayKey, useDinners, useOpenLines, usePantry, useResource } from '../data'
import { cx } from '../lib/cx'
import { errorMessage, words } from '../lib/labels'
import { Confirm, Foot, gapName, Head, Layer, list, unsureWords, useHour, Word } from './shared'
import { Icon } from './Icon'
import styles from './sentence.module.css'

export function Recipe() {
  const { id = '' } = useParams()
  const { now, field } = useHour()
  const navigate = useNavigate()
  const recipe = useResource(() => api.recipes.get(id), [id])
  const { items, loading } = usePantry()
  const today = todayKey()
  const { dinners } = useDinners(today, addDays(today, 6))
  const openLines = useOpenLines()
  const [servings, setServings] = useState<number | null>(null)
  const [reply, setReply] = useState<ReactNode>(null)
  const [deleting, setDeleting] = useState(false)
  const [busy, setBusy] = useState(false)
  const r = recipe.data
  const n = servings ?? r?.servings ?? 0
  const scaled = useMemo(() => (r ? scaleRecipe(r, n) : null), [r, n])
  const live = useMemo(() => items.filter((i) => !i.archivedAt), [items])
  const gaps = useMemo(() => (r && !loading ? computeGaps(r, live, n) : null), [r, live, n, loading])
  const state = gaps ? readiness(gaps) : null
  const amountOf = new Map((scaled?.ingredients ?? []).map((i) => [i.position, i.amount]))
  const gapOf = new Map((gaps ?? []).map((g) => [g.ingredientPosition, g]))

  if (recipe.error) {
    return (
      <Layer field={field}>
        <Head now={now} right={<Word to="/">Home</Word>} />
        <p className={styles.sentence}>Recipe not found.</p>
        <p className={styles.actions}>
          <Word to="/">Home</Word>
        </p>
      </Layer>
    )
  }
  if (!r) {
    return (
      <Layer field={field}>
        <Head now={now} right={<Word to="/">Home</Word>} />
      </Layer>
    )
  }

  const short = state?.short ?? []
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i))
  const setFor = (dinners ?? []).filter((d) => d.recipeId === r.id).map((d) => d.date)
  async function setDinner(date: string) {
    try {
      await api.dinners.set(date, { recipeId: r!.id, servings: n !== r!.servings ? n : null })
      announceDinnerChange()
      setReply(null)
    } catch (e) {
      setReply(<>{errorMessage(e)}</>)
    }
  }
  async function clearDinner(date: string) {
    try {
      await api.dinners.clear(date)
      announceDinnerChange()
    } catch (e) {
      setReply(<>{errorMessage(e)}</>)
    }
  }
  // Every short line already open on the list, by pantry item: the add word steps aside.
  const onList = short.length > 0 && short.every((g) => g.pantryItemId && openLines.some((l) => l.pantryItemId === g.pantryItemId))
  async function putMissing() {
    const lines = short.map((g) => {
      const item = g.pantryItemId ? live.find((i) => i.id === g.pantryItemId) : undefined
      const pkg = item?.packageUnit ? { unit: item.packageUnit, contains: item.packageContains } : null
      const b = buyable(g.manual ? null : g.shortfall, g.unit ?? '', pkg)
      return {
        name: g.itemName ?? g.ingredientName,
        qty: b.qty,
        unit: b.unit,
        note: [b.note, `For ${r!.title}`].filter(Boolean).join('; '),
        pantryItemId: g.pantryItemId,
        replace: true,
      }
    })
    try {
      await api.shopping.add(lines)
      announceShoppingChange()
      setReply(<>{short.length === 1 ? 'It is' : `All ${short.length} are`} on the list.</>)
    } catch (e) {
      setReply(<>{errorMessage(e)}</>)
    }
  }
  async function remove() {
    setBusy(true)
    try {
      await api.recipes.delete(r!.id)
      navigate('/', { replace: true })
    } catch (e) {
      setReply(<>{errorMessage(e)}</>)
      setBusy(false)
      setDeleting(false)
    }
  }

  const steps = [...r.steps].sort((a, b) => a.position - b.position)
  const groups = new Map<string, typeof r.ingredients>()
  for (const ing of [...r.ingredients].sort((a, b) => a.position - b.position)) {
    groups.set(ing.group, [...(groups.get(ing.group) ?? []), ing])
  }

  return (
    <Layer field={field}>
      <Head now={now} right={<Word to="/">Home</Word>} />

      <section className={styles.lead}>
        <p className={styles.eyebrow}>
          {words(r.category)}
          {r.timeTotal ? ` · ${r.timeTotal}` : ''}
          {r.timeActive ? ` · ${r.timeActive} hands on` : ''}
          {r.origin === 'claude' ? ' · from Claude' : ''}
        </p>
        <h1 className={styles.sentence}>
          <em>{r.title}</em>
        </h1>
        {r.subtitle ? <p className={styles.aside}>{r.subtitle}</p> : null}
        <p className={styles.actions}>
          <Word
            className={styles.primary}
            onClick={() => {
              startCookSession(r.id, n)
              navigate(`/recipes/${encodeURIComponent(r.id)}/cook`)
            }}
          >
            Start cooking
          </Word>
          <span className={styles.sep}> · </span>
          <span className={styles.muted}>Serves </span>
          <span className={styles.serves}>{n}</span>
          <span className={styles.sep}> · </span>
          <Word onClick={() => setServings(Math.max(1, n - 1))}>fewer</Word>
          <span className={styles.sep}> · </span>
          <Word onClick={() => setServings(n + 1)}>more</Word>
        </p>
        <p className={styles.aside}>
          {state === null
            ? 'Checking the pantry.'
            : state.state === 'ready'
              ? 'Everything is here.'
              : state.state === 'short'
                ? `Short ${list(short.map(gapName))}.`
                : `Probably fine. ${unsureWords(state)}`}{' '}
          {short.length ? onList ? <span className={styles.muted}>On the list.</span> : <Word onClick={() => void putMissing()}>Add {short.length === 1 ? 'it' : 'missing'} to list</Word> : null}
          {reply ? <span className={styles.replyInline}> {reply}</span> : null}
        </p>
        <p className={styles.hints}>
          <span className={styles.muted}>Dinner{n !== r.servings ? ` for ${n}` : ''}: </span>
          {days.map((key, i) => (
            <span key={key}>
              {i > 0 ? <span className={styles.dot}> · </span> : null}
              {setFor.includes(key) ? (
                <>
                  <span className={styles.muted}>{dayWord(key, today).toLowerCase()}, set</span>
                  {', '}
                  <Word onClick={() => void clearDinner(key)}>clear</Word>
                </>
              ) : (
                <Word onClick={() => void setDinner(key)}>{dayWord(key, today).toLowerCase()}</Word>
              )}
            </span>
          ))}
        </p>
        <p className={styles.hints}>
          <Word to={`/recipes/${encodeURIComponent(r.id)}/edit`}>edit</Word>
          <span className={styles.dot}> · </span>
          {deleting ? (
            <Confirm question="Delete this recipe?" yes="Delete" onYes={() => void remove()} onNo={() => setDeleting(false)} busy={busy} />
          ) : (
            <Word onClick={() => setDeleting(true)}>delete</Word>
          )}
        </p>
      </section>

      <section id="ingredients" className={styles.part}>
        <h2 className={styles.caps}><Icon name="basket" />Ingredients{n !== r.servings ? `, scaled for ${n}` : ''}</h2>
        {[...groups.entries()].map(([g, ings]) => (
          <p key={g || 'main'} className={styles.run}>
            {g ? <span className={styles.runHead}>{g}</span> : null}
            {ings.map((ing, k) => {
              const gap = gapOf.get(ing.position)
              const flag = gap && !gap.optional && (gap.status === 'out' || gap.shortfall !== null)
              return (
                <span key={ing.position} className={styles.inline}>
                  {k > 0 ? <span className={styles.dot}> · </span> : null}
                  <span className={cx(styles.item, styles.itemStatic, flag && styles.flagWord)}>
                    <span className={styles.qty}>{fmtAmt(amountOf.get(ing.position) ?? ing.amount, ing.unit)} </span>
                    {ing.name}
                    {ing.note ? <span className={styles.muted}>, {scaleNote(ing.note, r.servings, n)}</span> : null}
                    {gap && !gap.optional && gap.status === 'untracked' ? <span className={styles.muted}>, not in the pantry</span> : null}
                    {ing.optional ? <span className={styles.muted}>, optional</span> : null}
                    {flag ? (gap.status === 'out' ? ', out' : ', short') : ''}
                  </span>
                </span>
              )
            })}
          </p>
        ))}
      </section>

      <section id="method" className={styles.part}>
        <h2 className={styles.caps}><Icon name="pot" />Method</h2>
        <ol className={styles.steps}>
          {steps.map((s, k) => (
            <li key={s.position} className={styles.step}>
              <span className={styles.stepNum}>{k + 1}</span>
              <div>
                {s.title ? <p className={styles.stepTitle}>{s.title}</p> : null}
                <p className={styles.stepBody}>{s.body}</p>
                {s.timerSeconds ? <p className={styles.muted}>{Math.round(s.timerSeconds / 60)} min on the clock</p> : null}
              </div>
            </li>
          ))}
        </ol>
      </section>

      {r.notes || r.source || r.provenance ? (
        <section className={styles.part}>
          <h2 className={styles.caps}><Icon name="book" />Notes</h2>
          {r.notes ? <p className={styles.run}>{r.notes}</p> : null}
          {r.provenance || r.source ? <p className={styles.runQuiet}>{[r.provenance, r.source].filter(Boolean).join('. ')}</p> : null}
        </section>
      ) : null}

      <Foot
        parts={[
          { id: 'ingredients', label: 'Ingredients', count: short.length },
          { id: 'method', label: 'Method' },
        ]}
      />
    </Layer>
  )
}
