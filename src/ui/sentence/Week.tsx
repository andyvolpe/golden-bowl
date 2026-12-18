/**
 * The week, one line a day. Press a day and the acts line opens under it: the readiest recipes
 * as words, a short input for a recipe or a note, Clear. Under the week, what the whole week is
 * short, and the days behind from the cook log, folded.
 */
import { useEffect, useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { buyable, mergeShortfalls, readiness } from '@core/index'
import type { CookLogEntry, Dinner, Gap } from '@core/index'
import { api } from '../api/client'
import type { RecipeSummary } from '../api/client'
import { addDays, announceDinnerChange, announceShoppingChange, dateKey, dayWord, pastDayWord, usePantry } from '../data'
import { cx } from '../lib/cx'
import { errorMessage } from '../lib/labels'
import { Handoff, Word, list, rlink, shortFlag } from './shared'
import { Icon } from './Icon'
import styles from './sentence.module.css'

export const WEEK_DAYS = 7
/** A leftovers note, as the day picker writes it, with the dish it is of. */
const LEFTOVERS = /^leftovers of (.+)$/i

export function Week({
  today,
  dinners,
  ranked,
  readiest,
  pantryReady,
}: {
  today: string
  /** Null while loading. */
  dinners: Dinner[] | null
  /** Every recipe, for looking a set dinner up. */
  ranked: RecipeSummary[]
  /** The recipes the week may propose, dinners only, readiest first. */
  readiest: RecipeSummary[]
  pantryReady: boolean
}) {
  const days = useMemo(() => Array.from({ length: WEEK_DAYS }, (_, i) => addDays(today, i)), [today])
  const { items } = usePantry()
  const byDate = useMemo(() => new Map((dinners ?? []).map((d) => [d.date, d])), [dinners])
  const recipeOf = (d: Dinner | undefined) => (d?.recipeId ? ranked.find((r) => r.id === d.recipeId) ?? null : null)
  const [open, setOpen] = useState<string | null>(null)
  const [reply, setReply] = useState<ReactNode>(null)
  const [earlier, setEarlier] = useState(false)

  /* ---- leftovers are always of something: the night before's dinner, or the latest cook. ---- */
  const [recentCooks, setRecentCooks] = useState<CookLogEntry[]>([])
  useEffect(() => {
    let live = true
    const [y, m, d] = addDays(today, -3).split('-').map(Number) as [number, number, number]
    api.cooks
      .list({ since: new Date(y, m - 1, d).toISOString(), limit: 5 })
      .then((c) => live && setRecentCooks(c))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [today])
  const leftoversOf = (key: string): string | null => {
    const prev = byDate.get(addDays(key, -1))
    if (prev?.title) return prev.title
    const m = prev?.note ? LEFTOVERS.exec(prev.note) : null
    if (m) return m[1]!
    if (key === today || key === addDays(today, 1)) return recentCooks[0]?.title ?? null
    return null
  }

  /* ---- gaps per day. The recipe list carries gaps at its own servings; any other count is fetched. ---- */
  const [extra, setExtra] = useState<Record<string, Gap[]>>({})
  const wanted = useMemo(
    () =>
      (dinners ?? [])
        .filter((d) => d.recipeId && d.servings !== null && d.servings !== recipeOf(d)?.servings)
        .map((d) => `${d.recipeId}:${d.servings}`),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dinners, ranked],
  )
  useEffect(() => {
    let live = true
    for (const key of wanted) {
      if (extra[key]) continue
      const [rid, n] = key.split(':') as [string, string]
      api.recipes
        .gaps(rid, Number(n))
        .then((g) => live && setExtra((cur) => ({ ...cur, [key]: g })))
        .catch(() => {})
    }
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted])
  const gapsFor = (d: Dinner | undefined): Gap[] | null => {
    const r = recipeOf(d)
    if (!d || !r) return null
    if (d.servings !== null && d.servings !== r.servings) return extra[`${d.recipeId}:${d.servings}`] ?? null
    return r.gaps ?? null
  }

  const weekShort = useMemo(() => {
    const all: Gap[] = []
    for (const key of days) {
      const g = gapsFor(byDate.get(key))
      if (g) all.push(...g)
    }
    return mergeShortfalls(all)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days, byDate, ranked, extra])

  async function set(date: string, body: { recipeId?: string; note?: string }) {
    try {
      await api.dinners.set(date, body)
      announceDinnerChange()
      setOpen(null)
      setReply(null)
    } catch (e) {
      setReply(<>{errorMessage(e)}</>)
    }
  }
  async function clear(date: string) {
    try {
      await api.dinners.clear(date)
      announceDinnerChange()
      setOpen(null)
      setReply(null)
    } catch (e) {
      setReply(<>{errorMessage(e)}</>)
    }
  }
  async function addWeekToList() {
    const lines = weekShort.map((s) => {
      const item = items.find((i) => i.id === s.pantryItemId)
      const pkg = item?.packageUnit ? { unit: item.packageUnit, contains: item.packageContains } : null
      const b = buyable(s.shortfall, s.unit ?? '', pkg)
      return {
        name: s.name,
        qty: b.qty,
        unit: b.unit,
        note: [b.note, 'For the week'].filter(Boolean).join('; '),
        pantryItemId: s.pantryItemId,
        replace: true,
      }
    })
    try {
      await api.shopping.add(lines)
      announceShoppingChange()
      setReply(<>{lines.length === 1 ? 'It is' : `All ${lines.length} are`} on the list.</>)
    } catch (e) {
      setReply(<>{errorMessage(e)}</>)
    }
  }

  return (
    <section id="week" className={styles.part}>
      <h2 className={styles.caps}><Icon name="calendar" />Week</h2>
      {dinners === null ? (
        <p className={styles.runQuiet}>Loading.</p>
      ) : (
        days.map((key) => {
          const d = byDate.get(key)
          const r = recipeOf(d)
          const g = gapsFor(d)
          const st = g && pantryReady ? readiness(g) : null
          const flag = st ? (st.state === 'ready' ? 'ready' : st.state === 'short' ? shortFlag(st.short.length) : 'unsure') : ''
          const isOpen = open === key
          return (
            <div key={key} className={styles.day}>
              <span className={styles.dayWord}>{dayWord(key, today)}</span>
              <span className={styles.dayBody}>
                <button
                  type="button"
                  className={cx(styles.item, st && st.state !== 'ready' && styles.flagWord, isOpen && styles.itemOpen)}
                  aria-expanded={isOpen}
                  aria-label={`${dayWord(key, today)}, ${r ? r.title : d?.note ? d.note : 'nothing yet'}`}
                  onClick={() => {
                    setOpen(isOpen ? null : key)
                    setReply(null)
                  }}
                >
                  {r ? (
                    <>
                      {r.title}
                      {d?.servings && d.servings !== r.servings ? <span className={styles.qty}> for {d.servings}</span> : null}
                      {key === today && recentCooks.some((c) => c.recipeId === r.id && dateKey(new Date(c.at)) === today) ? (
                        <span className={styles.qty}>, cooked</span>
                      ) : flag ? (
                        <span className={styles.qty}>, {flag}</span>
                      ) : null}
                      {d?.note ? <span className={styles.muted}>, {d.note}</span> : null}
                    </>
                  ) : d?.note ? (
                    d.note
                  ) : d?.recipeId ? (
                    <span className={styles.muted}>a recipe that is gone</span>
                  ) : (
                    <span className={styles.muted}>nothing yet</span>
                  )}
                </button>
                {isOpen ? (
                  <DayActs
                    ranked={ranked}
                    readiest={readiest}
                    current={d}
                    date={key}
                    recipe={r}
                    leftoversOf={leftoversOf(key)}
                    onPick={(rid) => void set(key, { recipeId: rid })}
                    onNote={(note) => void set(key, { note })}
                    onClear={() => void clear(key)}
                    onClose={() => setOpen(null)}
                    reply={reply}
                  />
                ) : null}
              </span>
            </div>
          )
        })
      )}

      {weekShort.length ? (
        <p className={styles.runQuiet}>
          Short for the week: {shortNames(weekShort.map((s) => s.name.toLowerCase()))}.{' '}
          <Word onClick={() => void addWeekToList()}>Add missing for the week to list</Word>
          {!open && reply ? <span className={styles.replyInline}> {reply}</span> : null}
        </p>
      ) : !open && reply ? (
        <p className={cx(styles.runQuiet, styles.replyInline)}>{reply}</p>
      ) : null}

      <p className={styles.hints}>
        <Handoff prompt="plan_week">Ask Claude to plan the week</Handoff>
      </p>
      <p className={styles.runQuiet}>
        {earlier ? <Word onClick={() => setEarlier(false)}>Earlier, fold</Word> : <Word onClick={() => setEarlier(true)}>Earlier</Word>}
      </p>
      {earlier ? <Earlier today={today} /> : null}
    </section>
  )
}

/** The acts line under a day: readiest recipes as words, a short input, Clear, close. */
function DayActs({
  ranked,
  readiest: proposable,
  current,
  date,
  recipe,
  leftoversOf,
  onPick,
  onNote,
  onClear,
  onClose,
  reply,
}: {
  ranked: RecipeSummary[]
  readiest: RecipeSummary[]
  current: Dinner | undefined
  /** The day, as a date key, for the pick that sets it. */
  date: string
  recipe: RecipeSummary | null
  /** What leftovers tonight would be of, when the app can tell. */
  leftoversOf: string | null
  onPick: (recipeId: string) => void
  onNote: (note: string) => void
  onClear: () => void
  onClose: () => void
  reply: ReactNode
}) {
  const [text, setText] = useState('')
  const q = text.trim().toLowerCase()
  const matches = q.length >= 2 ? ranked.filter((r) => r.title.toLowerCase().includes(q)).slice(0, 4) : []
  const readiest = proposable.filter((r) => r.id !== recipe?.id).slice(0, 3)
  // A leftovers note names its recipe, so the acts line can open it.
  const leftoverMatch = current?.note ? LEFTOVERS.exec(current.note) : null
  const leftoverRecipe = leftoverMatch ? ranked.find((r) => r.title.toLowerCase() === leftoverMatch[1]!.toLowerCase()) ?? null : null
  const leftoversWord = leftoversOf ? `leftovers of ${leftoversOf}` : 'leftovers'
  const leftoversNote = leftoversOf ? `Leftovers of ${leftoversOf}` : 'Leftovers'
  function submit(e: FormEvent) {
    e.preventDefault()
    const t = text.trim()
    if (!t) return
    const exact = ranked.find((r) => r.title.toLowerCase() === t.toLowerCase()) ?? (matches.length === 1 ? matches[0] : undefined)
    if (exact) onPick(exact.id)
    else onNote(t)
    setText('')
  }
  return (
    <span className={styles.acts} role="group" aria-label="Set the dinner">
      {recipe ? <Word to={rlink(recipe)}>open recipe</Word> : null}
      {leftoverRecipe ? <Word to={rlink(leftoverRecipe)}>open {leftoverRecipe.title}</Word> : null}
      {readiest.map((r) => (
        <Word key={r.id} onClick={() => onPick(r.id)}>
          {r.title}
        </Word>
      ))}
      <Word to={`/pick?for=dinner&day=${date}`}>pick</Word>
      {current?.note?.toLowerCase() !== leftoversNote.toLowerCase() ? <Word onClick={() => onNote(leftoversNote)}>{leftoversWord}</Word> : null}
      <form onSubmit={submit} className={styles.dayForm}>
        <input
          className={styles.dayInput}
          aria-label="A recipe or a note"
          placeholder="A recipe, or a note such as out"
          value={text}
          autoFocus
          autoComplete="off"
          enterKeyHint="done"
          onChange={(e) => setText(e.target.value)}
        />
      </form>
      {matches.length ? (
        <span className={styles.dayMatches}>
          {matches.map((r) => (
            <Word key={r.id} onClick={() => onPick(r.id)}>
              {r.title}
            </Word>
          ))}
        </span>
      ) : null}
      {current ? <Word onClick={onClear}>clear</Word> : null}
      <Word onClick={onClose}>close</Word>
      {reply ? <span className={cx(styles.replyInline, styles.flagWord)}>{reply}</span> : null}
    </span>
  )
}

/** The seven days behind, from the cook log, with what had been set when it differs. */
function Earlier({ today }: { today: string }) {
  const from = addDays(today, -7)
  const to = addDays(today, -1)
  const [cooks, setCooks] = useState<CookLogEntry[] | null>(null)
  const [set, setSet] = useState<Dinner[] | null>(null)
  useEffect(() => {
    let live = true
    const [y, m, d] = from.split('-').map(Number) as [number, number, number]
    api.cooks
      .list({ since: new Date(y, m - 1, d).toISOString(), limit: 50 })
      .then((c) => live && setCooks(c))
      .catch(() => live && setCooks([]))
    api.dinners
      .list({ from, to })
      .then((x) => live && setSet(x))
      .catch(() => live && setSet([]))
    return () => {
      live = false
    }
  }, [from, to])
  if (cooks === null || set === null) return <p className={styles.runQuiet}>Loading.</p>
  const cookedOn = new Map<string, CookLogEntry[]>()
  for (const c of cooks) {
    const key = dateKey(new Date(c.at))
    cookedOn.set(key, [...(cookedOn.get(key) ?? []), c])
  }
  const setOn = new Map(set.map((d) => [d.date, d]))
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, -1 - i))
  return (
    <>
      {days.map((key) => {
        const cooked = cookedOn.get(key) ?? []
        const had = setOn.get(key)
        const hadText = had ? (had.title ?? had.note ?? null) : null
        const cookedTitles = cooked.map((c) => c.title)
        const matched = hadText !== null && cookedTitles.some((t) => t === hadText)
        return (
          <div key={key} className={cx(styles.day, styles.dayPast)}>
            <span className={styles.dayWord}>{pastDayWord(key, today)}</span>
            <span className={styles.dayBody}>
              {cooked.length ? (
                cooked.map((c, i) => (
                  <span key={c.id}>
                    {i > 0 ? ', ' : ''}
                    {c.recipeId ? <Word to={rlink({ id: c.recipeId })}>{c.title}</Word> : c.title}
                  </span>
                ))
              ) : had && !had.recipeId && had.note ? (
                had.note
              ) : (
                <span className={styles.muted}>nothing cooked</span>
              )}
              {hadText !== null && !matched && (cooked.length || had?.recipeId) ? <span className={styles.muted}>, had set {hadText}</span> : null}
            </span>
          </div>
        )
      })}
    </>
  )
}

/** The first few names, then a count, so the week's line stays one sentence. */
const shortNames = (names: string[]) => (names.length <= 5 ? list(names) : `${names.slice(0, 4).join(', ')}, and ${names.length - 4} more`)
