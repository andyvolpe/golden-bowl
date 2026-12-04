/**
 * The first page. One sentence says what you can cook; one line takes what happened; the
 * list, the pantry and the recipes follow as prose you can press.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { RecipeCategory, fmtAmt, fmtQty, isCount, pluralUnit, readiness } from '@core/index'
import type { Gap, PantryItem, ShoppingLine } from '@core/index'
import { api, newClientId } from '../api/client'
import type { RecipeSummary } from '../api/client'
import {
  addDays,
  announceDinnerChange,
  announceShoppingChange,
  clearCookSession,
  dayWord,
  isOpen,
  startCookSession,
  todayKey,
  useCookSession,
  useDinners,
  usePantry,
  useRefetchOnReturn,
  useResource,
} from '../data'
import { cx } from '../lib/cx'
import { CATEGORY_ORDER, errorMessage, itemStatus, quantityText, stepFor, words } from '../lib/labels'
import { matchItem, parseLine } from '../lib/parseLine'
import { takeLastVisit, traceSentence } from '../lib/trace'
import { Confirm, Foot, Handoff, Head, Layer, Tell, Word, gapName, ilink, list, rlink, shortFlag, useHashScroll, useHour, whenWord } from './shared'
import { WEEK_DAYS, Week } from './Week'
import styles from './sentence.module.css'

const EXAMPLES = ['3 lemons', 'cooked the ragu', 'what is low', 'paprika']

/** "celery, chicken thighs and 4 more" */
function someNames(xs: ShoppingLine[]): string {
  const names = xs.map((l) => l.name.toLowerCase())
  return names.length > 3 ? `${list(names.slice(0, 2))} and ${names.length - 2} more` : list(names)
}


/** The unit an item is held in, as a cook says it. */
function unitName(unit: string): string {
  if (unit === 'g') return 'grams'
  if (unit === 'ml') return 'millilitres'
  return unit ? pluralUnit(unit, 2) : 'whole ones'
}

export function Home() {
  const { now, hour, field } = useHour()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const recipes = useResource(() => api.recipes.list({ readiness: true }), [])
  const shopping = useResource(() => api.shopping.list({ includeBought: true }), [])
  const { items, adjust, upsert, loading } = usePantry()
  const session = useCookSession()
  const today = todayKey()
  const { dinners, refetch: refetchDinners } = useDinners(today, addDays(today, WEEK_DAYS - 1))
  const tonight = dinners?.find((d) => d.date === today) ?? null
  const [tonightGaps, setTonightGaps] = useState<Gap[] | null>(null)
  const [reply, setReply] = useState<ReactNode>(null)
  const [lines, setLines] = useState<ShoppingLine[]>([])
  const [abandoning, setAbandoning] = useState(false)
  // The previous visit's time, taken once, so the trace line holds while the owner reads it.
  const [since] = useState(() => takeLastVisit())
  const trace = traceSentence(dinners ?? [], lines, since, (d) => dayWord(d, today))
  // Claude's Sunday plan or cart should show without a reload when the owner comes back.
  const refetchShopping = shopping.refetch
  const refetchRecipes = recipes.refetch
  useRefetchOnReturn(
    useCallback(() => {
      refetchShopping()
      refetchDinners()
      refetchRecipes()
    }, [refetchShopping, refetchDinners, refetchRecipes]),
  )
  // Removed items are fetched only when asked for; null means not shown.
  const [removed, setRemoved] = useState<PantryItem[] | null>(null)
  async function showRemoved() {
    try {
      const all = await api.pantry.list({ includeArchived: true })
      setRemoved(all.filter((i) => i.archivedAt))
    } catch (e) {
      setReply(<>{errorMessage(e)}</>)
    }
  }
  async function restore(item: PantryItem) {
    try {
      const back = await api.pantry.restore(item.id)
      upsert(back)
      setRemoved((cur) => (cur ? cur.filter((i) => i.id !== item.id) : cur))
    } catch (e) {
      setReply(<>{errorMessage(e)}</>)
    }
  }
  useEffect(() => {
    if (shopping.data) setLines(shopping.data)
  }, [shopping.data])
  useHashScroll(!loading && recipes.data !== undefined)

  // A page can hand the tell line a start, such as "bay leaves" from the withdrawal.
  const tellStart = params.get('tell') ?? ''
  useEffect(() => {
    if (params.has('tell')) {
      const next = new URLSearchParams(params)
      next.delete('tell')
      setParams(next, { replace: true })
    }
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const live = items.filter((i) => !i.archivedAt)
  const low = live.filter((i) => itemStatus(i) !== 'have')
  const ranked = useMemo(() => {
    const rank = (r: RecipeSummary) => {
      const s = readiness(r.gaps ?? [])
      return s.state === 'ready' ? 0 : s.state === 'unknown' ? 1 : 2 + s.short.length
    }
    return [...(recipes.data ?? [])].sort((a, b) => rank(a) - rank(b))
  }, [recipes.data])
  // Tonight proposes dinners only. A breakfast or a dessert is set on purpose, never suggested.
  const dinnersRanked = useMemo(() => ranked.filter((r) => r.category === 'dinner'), [ranked])
  const planned = tonight?.recipeId ? ranked.find((r) => r.id === tonight.recipeId) ?? null : null
  const plannedServings = planned ? tonight?.servings ?? planned.servings : null
  // The recipe list carries gaps at its own servings; tonight at another count is fetched.
  useEffect(() => {
    let live = true
    if (!planned || plannedServings === null || plannedServings === planned.servings) {
      setTonightGaps(null)
      return
    }
    api.recipes.gaps(planned.id, plannedServings).then((g) => live && setTonightGaps(g)).catch(() => {})
    return () => {
      live = false
    }
  }, [planned, plannedServings])
  const noteOnly = tonight && !planned && tonight.note ? tonight.note : null
  const cooking = session ? ranked.find((r) => r.id === session.recipeId) ?? null : null
  const first = planned ?? (noteOnly ? undefined : dinnersRanked[0])
  const firstState = first ? readiness((planned && tonightGaps) || first.gaps || []) : null
  const others = dinnersRanked.filter((r) => r.id !== first?.id).slice(0, 2)
  const open = lines.filter(isOpen)
  const ordered = lines.filter((l) => l.status === 'ordered')
  const delivered = lines.filter((l) => l.status === 'delivered')
  const bought = lines.filter((l) => l.status === 'bought')
  const cartUrl = ordered.find((l) => l.orderUrl)?.orderUrl ?? null

  const start = (r: RecipeSummary) => {
    startCookSession(r.id, r.id === planned?.id && plannedServings ? plannedServings : r.servings)
    navigate(`/recipes/${encodeURIComponent(r.id)}/cook`)
  }
  async function clearTonight() {
    try {
      await api.dinners.clear(today)
      announceDinnerChange()
    } catch (e) {
      setReply(<>{errorMessage(e)}</>)
    }
  }

  async function putOnList(item: PantryItem) {
    const added = await api.shopping.add([{ name: item.name, qty: null, pantryItemId: item.id, note: 'Running low' }])
    announceShoppingChange()
    setLines((cur) => {
      const ids = new Set(added.map((a) => a.id))
      return [...cur.filter((l) => !ids.has(l.id)), ...added]
    })
  }

  async function boughtOne(line: ShoppingLine) {
    const res = await api.shopping.bought(line.id, { restock: false })
    setLines((cur) => cur.map((l) => (l.id === line.id ? res.line : l)))
    announceShoppingChange()
  }
  async function markDelivered() {
    try {
      const updated = await api.shopping.mark(ordered.map((l) => l.id), 'delivered')
      const byId = new Map(updated.map((l) => [l.id, l]))
      setLines((cur) => cur.map((l) => byId.get(l.id) ?? l))
      announceShoppingChange()
    } catch (e) {
      setReply(<>{errorMessage(e)}</>)
    }
  }

  /** "5 onions" for an item held in grams: one correction row, par and package cleared. */
  async function switchUnit(it: PantryItem, unit: string, qty: number) {
    try {
      const updated = await api.pantry.changeUnit(it.id, { unit, qty, clientId: newClientId() })
      upsert(updated)
      setReply(
        <>
          Now {isCount(unit) ? 'counted' : 'measured'}: {quantityText(updated)}{' '}
          <Word to={ilink(updated)}>{updated.name.toLowerCase()}</Word>. Set a par on its page if you want it to count as low.
        </>,
      )
    } catch (e) {
      setReply(<>{errorMessage(e)}</>)
    }
  }

  /* ---- the one input. Deterministic: the app parses, it does not guess. ---- */
  async function tell(text: string) {
    const t = text.trim()
    if (!t) return
    const m = /^(?:cooked|made)\s+(?:the\s+)?(.+)$/i.exec(t)
    if (m) {
      const r = ranked.find((x) => x.title.toLowerCase().includes(m[1]!.toLowerCase()))
      setReply(
        r ? (
          <>
            Open <Word to={rlink(r)}>{r.title}</Word> to log what you used.
          </>
        ) : (
          <>No recipe called {m[1]}.</>
        ),
      )
      return
    }
    if (/^(what'?s|whats|what is)?\s*(running\s+)?low\??$/i.test(t)) {
      setReply(low.length ? <>Low on {list(low.map((i) => i.name.toLowerCase()))}.</> : <>Nothing is running low.</>)
      return
    }
    const parsed = parseLine(t)
    if (parsed.error) {
      setReply(<>{parsed.error}.</>)
      return
    }
    if (parsed.qty !== null) {
      let existing = matchItem(live, parsed.name, { suffix: false })
      if (!existing) {
        // No live item by that name. A removed Carrots outranks a live Baby carrots, so look at
        // everything before settling for the suffix match; a removed hit comes back, not a twin.
        const hit = matchItem(await api.pantry.list({ includeArchived: true }), parsed.name)
        const gone = hit?.archivedAt ? hit : null
        if (hit && !hit.archivedAt) existing = hit
        if (gone) {
          const res = await api.pantry.add({
            id: gone.id,
            name: gone.name,
            category: gone.category,
            location: gone.location,
            tags: gone.tags,
            clientId: newClientId(),
            trackingMode: 'quantity',
            unit: parsed.unit,
            qty: parsed.qty,
            par: 0,
            packageUnit: null,
            packageContains: null,
          })
          upsert(res.item)
          setRemoved((cur) => (cur ? cur.filter((i) => i.id !== gone.id) : cur))
          setReply(
            <>
              Back in the pantry: {quantityText(res.item)} <Word to={ilink(res.item)}>{res.item.name.toLowerCase()}</Word>.
            </>,
          )
          return
        }
      }
      if (existing && existing.trackingMode === 'level') {
        setReply(
          <>
            <Word to={ilink(existing)}>{existing.name}</Word> is tracked by level. Say full, half, low or out on its page.
          </>,
        )
        return
      }
      if (existing && (existing.unit === parsed.unit || (isCount(existing.unit) && parsed.unit === ''))) {
        await adjust(existing.id, { delta: parsed.qty, reason: 'restocked' })
        setReply(
          <>
            Added {fmtAmt(parsed.qty, existing.unit)} to <Word to={ilink(existing)}>{existing.name.toLowerCase()}</Word>.
          </>,
        )
        return
      }
      if (existing) {
        // Held in one unit, told in another: the owner says what they have, one word switches it.
        const { unit, qty } = parsed
        setReply(
          <>
            <Word to={ilink(existing)}>{existing.name}</Word>, held in {unitName(existing.unit)}.{' '}
            <Word onClick={() => void switchUnit(existing, unit, qty)}>
              {isCount(unit) ? 'Count' : 'Measure'} {unit ? `by the ${unit}` : 'one by one'} instead, {fmtQty(qty, unit)} on hand
            </Word>
            .
          </>,
        )
        return
      }
      const res = await api.pantry.add({
        name: parsed.name,
        category: 'pantry',
        location: 'pantry',
        tags: [],
        clientId: newClientId(),
        trackingMode: 'quantity',
        unit: parsed.unit,
        qty: parsed.qty,
        par: 0,
        packageUnit: null,
        packageContains: null,
      })
      upsert(res.item)
      setReply(
        <>
          Noted, {quantityText(res.item)} {res.item.name.toLowerCase()}, new in the <Word to={ilink(res.item)}>pantry</Word>.
        </>,
      )
      return
    }
    const q = t.toLowerCase()
    const rs = ranked.filter((r) => r.title.toLowerCase().includes(q))
    const ps = live.filter((i) => i.name.toLowerCase().includes(q))
    if (rs.length === 0 && ps.length === 0) {
      setReply(
        <>
          No match for {t}. To put it in the pantry, say how many, such as 2 {t.toLowerCase()}. Or{' '}
          <Word to={`/recipes/new?title=${encodeURIComponent(t)}`}>add it as a recipe</Word>.
        </>,
      )
      return
    }
    setReply(
      <>
        {rs.map((r, i) => (
          <span key={r.id}>
            {i > 0 ? ', ' : ''}
            <Word to={rlink(r)}>{r.title}</Word>
          </span>
        ))}
        {rs.length && ps.length ? '. ' : ''}
        {ps.map((p, i) => (
          <span key={p.id}>
            {i > 0 ? ', ' : ''}
            <Word to={ilink(p)}>{p.name}</Word>, {quantityText(p)}
          </span>
        ))}
        .
      </>,
    )
  }

  const suggestions = (q: string) => {
    const s = q.trim().toLowerCase()
    if (s.length < 2 || /^\d/.test(s)) return []
    return [
      ...ranked.filter((r) => r.title.toLowerCase().includes(s)).map((r) => ({ key: `r-${r.id}`, text: r.title, to: rlink(r) })),
      ...live.filter((i) => i.name.toLowerCase().includes(s)).map((i) => ({ key: `p-${i.id}`, text: i.name, to: ilink(i) })),
    ].slice(0, 4)
  }

  return (
    <Layer field={field}>
      <Head now={now} />

      <section id="tonight" className={styles.lead} aria-live="polite">
        {trace ? <p className={styles.trace}>{trace}</p> : null}
        {session ? (
          <>
            <p className={styles.sentence}>
              You are cooking <em>{cooking?.title ?? session.recipeId}</em>, step {session.stepIndex + 1}.
            </p>
            <p className={styles.actions}>
              <Word to={`/recipes/${encodeURIComponent(session.recipeId)}/cook`} className={styles.primary}>
                Resume
              </Word>
              <span className={styles.sep}> · </span>
              {abandoning ? (
                <Confirm
                  question="Abandon this cook? Nothing is recorded."
                  yes="Abandon"
                  onYes={() => {
                    clearCookSession()
                    setAbandoning(false)
                  }}
                  onNo={() => setAbandoning(false)}
                />
              ) : (
                <Word onClick={() => setAbandoning(true)}>Abandon</Word>
              )}
            </p>
          </>
        ) : noteOnly ? (
          <p className={styles.sentence}>
            <em>{noteOnly.charAt(0).toUpperCase() + noteOnly.slice(1)}</em> {whenWord(hour).toLowerCase()}.
          </p>
        ) : !first ? (
          <p className={styles.sentence}>{recipes.loading || dinners === null ? 'Loading.' : ranked.length ? 'No dinner recipes yet.' : 'No recipes yet.'}</p>
        ) : planned ? (
          <p className={styles.sentence}>
            {whenWord(hour)} is <em>{first.title}</em>
            {plannedServings && plannedServings !== first.servings ? ` for ${plannedServings}` : ''}.{' '}
            {firstState?.state === 'ready'
              ? 'Everything is here.'
              : firstState?.state === 'short'
                ? `You are short ${list(firstState.short.slice(0, 3).map(gapName))}${firstState.short.length > 3 ? ', and a little more' : ''}.`
                : firstState?.unknown[0]
                  ? `Check the ${gapName(firstState.unknown[0])}.`
                  : ''}
          </p>
        ) : firstState?.state === 'ready' ? (
          <p className={styles.sentence}>
            {whenWord(hour)} you can make <em>{first.title}</em>. Everything is here.
          </p>
        ) : firstState?.state === 'short' ? (
          <p className={styles.sentence}>
            <em>{first.title}</em> is the closest thing to dinner. You are short {list(firstState.short.slice(0, 3).map(gapName))}
            {firstState.short.length > 3 ? ', and a little more' : ''}.
          </p>
        ) : (
          <p className={styles.sentence}>
            <em>{first.title}</em> is probably possible. {firstState?.unknown[0] ? `Check the ${gapName(firstState.unknown[0])}.` : ''}
          </p>
        )}

        {first && !session ? (
          <p className={styles.actions}>
            <Word onClick={() => start(first)} className={styles.primary}>
              Start cooking
            </Word>
            <span className={styles.sep}> · </span>
            <Word to={rlink(first)}>Open recipe</Word>
            {planned ? (
              <>
                <span className={styles.sep}> · </span>
                <Word onClick={() => void clearTonight()}>Clear</Word>
              </>
            ) : others.length ? (
              <span className={styles.else}>
                {' '}
                or{' '}
                {others.map((r, i) => (
                  <span key={r.id}>
                    {i > 0 ? ' or ' : ''}
                    <Word to={rlink(r)}>{r.title}</Word>
                  </span>
                ))}
              </span>
            ) : null}
          </p>
        ) : null}
        {noteOnly && !session ? (
          <p className={styles.actions}>
            <Word onClick={() => void clearTonight()} className={styles.primary}>
              Clear
            </Word>
            {dinnersRanked.length ? (
              <span className={styles.else}>
                {' '}
                or cook{' '}
                {dinnersRanked.slice(0, 2).map((r, i) => (
                  <span key={r.id}>
                    {i > 0 ? ' or ' : ''}
                    <Word to={rlink(r)}>{r.title}</Word>
                  </span>
                ))}
              </span>
            ) : null}
          </p>
        ) : null}
        {!first && !noteOnly && !recipes.loading && dinners !== null ? (
          <p className={styles.actions}>
            <Word to="/recipes/new" className={styles.primary}>
              Add a {ranked.length ? 'dinner' : 'recipe'}
            </Word>
          </p>
        ) : null}
        {!session ? (
          <p className={styles.hints}>
            <Handoff prompt="cook_tonight">Ask Claude what to make</Handoff>
          </p>
        ) : null}
      </section>

      <Tell key={tellStart} onTell={tell} reply={reply} suggest={suggestions} examples={EXAMPLES} initial={tellStart} />

      <Week today={today} dinners={dinners} ranked={ranked} readiest={dinnersRanked} pantryReady={!loading} />

      <section id="list" className={styles.part}>
        <h2 className={styles.caps}>List</h2>
        {open.length === 0 ? (
          <p className={styles.run}>Nothing to buy.</p>
        ) : (
          <p className={styles.run}>
            {open.map((l, k) => (
              <span key={l.id} className={styles.inline}>
                {k > 0 ? <span className={styles.dot}> · </span> : null}
                <button type="button" className={styles.item} onClick={() => void boughtOne(l)} aria-label={`Bought ${l.name}`}>
                  <span className={styles.box} aria-hidden="true" />
                  {l.qty !== null ? <span className={styles.qty}>{fmtAmt(l.qty, l.unit)} </span> : null}
                  {l.qty !== null && l.pantryItemId ? l.name.toLowerCase() : l.name}
                  {l.note && /^about /.test(l.note) ? <span className={styles.muted}>, {l.note.split('; ')[0]}</span> : null}
                </button>
              </span>
            ))}
          </p>
        )}
        {open.length > 0 && !cartUrl ? (
          <p className={styles.hints}>
            <Handoff prompt="order_list">Order with Instacart</Handoff>
          </p>
        ) : null}
        {ordered.length > 0 ? (
          <p className={styles.runQuiet}>
            Ordered: {someNames(ordered)}.{' '}
            {cartUrl ? (
              <>
                <a href={cartUrl} target="_blank" rel="noopener" className={styles.word}>
                  Cart ready, open it
                </a>
                .{' '}
              </>
            ) : null}
            <Word onClick={() => void markDelivered()}>Delivered?</Word>
          </p>
        ) : null}
        {delivered.length > 0 ? (
          <p className={styles.runQuiet}>
            Delivered: {someNames(delivered)}. <Word to="/list/put-away">Put away</Word>
          </p>
        ) : null}
        {bought.length > 0 ? (
          <p className={styles.runQuiet}>
            Bought: {list(bought.map((l) => l.name.toLowerCase()))}.{' '}
            <Word
              onClick={() => {
                void api.shopping.clear().then(() => {
                  setLines((cur) => cur.filter((l) => l.status !== 'bought'))
                  announceShoppingChange()
                })
              }}
            >
              Clear
            </Word>
          </p>
        ) : null}
      </section>

      <section id="pantry" className={styles.part}>
        <h2 className={styles.caps}>Pantry</h2>
        {low.length ? (
          <p className={styles.runQuiet}>
            Running low on {low.length}. <Word onClick={() => void Promise.all(low.map(putOnList))}>Add all to list</Word>.
          </p>
        ) : null}
        {CATEGORY_ORDER.map((c) => {
          const xs = live.filter((i) => i.category === c).sort((a, b) => a.name.localeCompare(b.name))
          if (!xs.length) return null
          return (
            <p key={c} className={styles.run}>
              <span className={styles.runHead}>{words(c)}</span>
              {xs.map((i, k) => (
                <HouseItem key={i.id} item={i} first={k === 0} adjust={adjust} onList={lines.some((l) => l.pantryItemId === i.id && isOpen(l))} putOnList={putOnList} />
              ))}
            </p>
          )
        })}
        {removed === null ? (
          <p className={styles.runQuiet}>
            <Word onClick={() => void showRemoved()}>Show removed</Word>
          </p>
        ) : removed.length === 0 ? (
          <p className={styles.runQuiet}>
            Nothing removed. <Word onClick={() => setRemoved(null)}>Hide</Word>
          </p>
        ) : (
          <p className={styles.run}>
            <span className={styles.runHead}>Removed</span>
            {removed
              .slice()
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((i, k) => (
                <span key={i.id} className={styles.inline}>
                  {k > 0 ? <span className={styles.dot}> · </span> : null}
                  <span className={cx(styles.item, styles.itemStatic)}>
                    {i.name}
                    <span className={styles.qty}> ● removed</span>
                  </span>{' '}
                  <Word onClick={() => void restore(i)}>Restore</Word>
                </span>
              ))}
            <span className={styles.inline}>
              <span className={styles.dot}> · </span>
              <Word onClick={() => setRemoved(null)}>Hide</Word>
            </span>
          </p>
        )}
      </section>

      <section id="recipes" className={styles.part}>
        <h2 className={styles.caps}>Recipes</h2>
        {RecipeCategory.options.map((c) => {
          const xs = ranked.filter((r) => r.category === c)
          if (!xs.length) return null
          return (
            <p key={c} className={styles.run}>
              <span className={styles.runHead}>{words(c)}</span>
              {xs.map((r, k) => {
                const s = readiness(r.gaps ?? [])
                return (
                  <span key={r.id} className={styles.inline}>
                    {k > 0 ? <span className={styles.dot}> · </span> : null}
                    <Link to={rlink(r)} className={styles.item}>
                      {r.title}
                      <span className={cx(styles.qty, s.state !== 'ready' && styles.flagWord)}>
                        {', '}
                        {s.state === 'ready' ? 'ready' : s.state === 'short' ? shortFlag(s.short.length) : 'unsure'}
                      </span>
                    </Link>
                  </span>
                )
              })}
            </p>
          )
        })}
        <p className={styles.runQuiet}>
          <Word to="/recipes/new">Add a recipe</Word>
        </p>
      </section>

      <Foot
        parts={[
          { id: 'tonight', label: 'Tonight' },
          { id: 'week', label: 'Week' },
          { id: 'list', label: 'List', count: open.length },
          { id: 'pantry', label: 'Pantry', count: low.length },
          { id: 'recipes', label: 'Recipes' },
        ]}
      />
    </Layer>
  )
}

/** A pantry item as a word. Press it and it opens a line of things you can do to it, right there. */
function HouseItem({
  item,
  first,
  adjust,
  onList,
  putOnList,
}: {
  item: PantryItem
  first: boolean
  adjust: (id: string, req: { delta?: number; level?: 'full' | 'half' | 'low' | 'out'; reason: 'used' | 'restocked' | 'correction' }) => Promise<boolean>
  onList: boolean
  putOnList: (item: PantryItem) => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  const st = itemStatus(item)
  const level = item.trackingMode === 'level'
  const step = stepFor(item)
  const flag = st === 'have' ? '' : level ? '' : st === 'low' ? ', low' : ', out'
  return (
    <span className={styles.inline}>
      {!first ? <span className={styles.dot}> · </span> : null}
      <button
        type="button"
        className={cx(styles.item, st !== 'have' && styles.flagWord, open && styles.itemOpen)}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {item.name}
        <span className={styles.qty}> {quantityText(item)}</span>
        {flag}
      </button>
      {open ? (
        <span className={styles.acts} role="group" aria-label={`${item.name} actions`}>
          {level ? (
            (['full', 'half', 'low', 'out'] as const).map((l) => (
              <Word key={l} onClick={() => void adjust(item.id, { level: l, reason: 'correction' })}>
                {l}
              </Word>
            ))
          ) : (
            <>
              <Word onClick={() => void adjust(item.id, { delta: -Math.min(step, item.qty), reason: 'used' })}>
                used {fmtAmt(step, item.unit)}
              </Word>
              <Word onClick={() => void adjust(item.id, { delta: step, reason: 'restocked' })}>added {fmtAmt(step, item.unit)}</Word>
              {item.qty > 0 ? <Word onClick={() => void adjust(item.id, { delta: -item.qty, reason: 'used' })}>all gone</Word> : null}
            </>
          )}
          {onList ? <span className={styles.muted}>on the list</span> : <Word onClick={() => void putOnList(item)}>add to list</Word>}
          <Word to={ilink(item)}>details</Word>
          <Word onClick={() => setOpen(false)}>close</Word>
        </span>
      ) : null}
    </span>
  )
}
