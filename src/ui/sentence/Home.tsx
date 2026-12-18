/**
 * The first page. One sentence says what you can cook; one line takes what happened; the
 * list, the pantry and the recipes follow as prose you can press.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { RecipeCategory, aisleFor, isCandidate, conv, family, fmtAmt, fmtQty, isCount, asPackageOf, matchItem, packageDefaultsFor, toldInItemUnit, parseSay, pluralUnit, readiness, roundUnit } from '@core/index'
import type { CookLogEntry, Gap, PantryItem, ShoppingLine } from '@core/index'
import { api, newClientId } from '../api/client'
import type { RecipeSummary } from '../api/client'
import {
  addDays,
  announceDinnerChange,
  dateKey,
  announceShoppingChange,
  clearCookSession,
  onShoppingChange,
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
import { takeLastVisit, traceSentence } from '../lib/trace'
import { Confirm, Foot, Handoff, Head, Layer, Tell, Word, gapName, ilink, list, rlink, shortFlag, unsureWords, useHashScroll, useHour } from './shared'
import { WEEK_DAYS, Week } from './Week'
import { Icon } from './Icon'
import { PANTRY_ICON, RECIPE_ICON } from './icons'
import styles from './sentence.module.css'

const EXAMPLES = ['3 lemons', 'used all the garlic', 'how much butter', 'what is low']

/** "celery, chicken thighs and 4 more" */
function someNames(xs: ShoppingLine[]): string {
  const names = xs.map((l) => l.name.toLowerCase())
  return names.length > 3 ? `${list(names.slice(0, 2))} and ${names.length - 2} more` : list(names)
}


/** "7:12 pm" from an ISO time. */
function clockWord(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).toLowerCase()
}

/** The unit an item is held in, as a cook says it. */
function unitName(unit: string): string {
  if (unit === 'g') return 'grams'
  if (unit === 'ml') return 'millilitres'
  return unit ? pluralUnit(unit, 2) : 'whole ones'
}

export function Home() {
  const { now, field } = useHour()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const recipes = useResource(() => api.recipes.list({ readiness: true, includeCandidates: true }), [])
  const shopping = useResource(() => api.shopping.list({ includeBought: true }), [])
  const { items, adjust, upsert, remove, loading } = usePantry()
  const session = useCookSession()
  const today = todayKey()
  const { dinners, refetch: refetchDinners } = useDinners(today, addDays(today, WEEK_DAYS - 1))
  const tonight = dinners?.find((d) => d.date === today) ?? null
  const [tonightGaps, setTonightGaps] = useState<Gap[] | null>(null)
  const [reply, setReply] = useState<ReactNode>(null)
  const [lines, setLines] = useState<ShoppingLine[]>([])
  const [abandoning, setAbandoning] = useState(false)
  // Tonight knows what was already cooked today, so a finished dinner is not proposed again.
  const [cooksToday, setCooksToday] = useState<CookLogEntry[]>([])
  const refetchCooks = useCallback(() => {
    const [y, m, d] = today.split('-').map(Number) as [number, number, number]
    api.cooks
      .list({ since: new Date(y, m - 1, d).toISOString(), limit: 10 })
      .then((c) => setCooksToday(c.filter((x) => dateKey(new Date(x.at)) === today)))
      .catch(() => {})
  }, [today])
  useEffect(() => refetchCooks(), [refetchCooks])
  // A reply belongs to the moment it answered. Moving to another part of the page clears it.
  const { hash } = useLocation()
  useEffect(() => setReply(null), [hash])
  // The previous visit's time, taken once, so the trace line holds while the owner reads it.
  const [since] = useState(() => takeLastVisit())
  const trace = traceSentence(dinners ?? [], lines, since, (d) => dayWord(d, today))
  // Claude's Sunday plan or cart should show without a reload when the owner comes back.
  const refetchShopping = shopping.refetch
  const refetchRecipes = recipes.refetch
  // The list changes from the week, a recipe page or a row: Home's copy of it follows.
  useEffect(() => onShoppingChange(refetchShopping), [refetchShopping])
  // Readiness is computed on the server from the pantry: any change here refreshes it.
  useEffect(() => {
    if (!loading) refetchRecipes()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items])
  useRefetchOnReturn(
    useCallback(() => {
      refetchShopping()
      refetchDinners()
      refetchRecipes()
      refetchCooks()
    }, [refetchShopping, refetchDinners, refetchRecipes, refetchCooks]),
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
    return (recipes.data ?? []).filter((r) => !isCandidate(r)).sort((a, b) => rank(a) - rank(b))
  }, [recipes.data])
  // Candidates were written for a pick and are not in the library until the owner says yes.
  const candidates = useMemo(() => (recipes.data ?? []).filter(isCandidate), [recipes.data])
  const [clearingCandidates, setClearingCandidates] = useState(false)
  async function clearCandidates() {
    try {
      await Promise.all(candidates.map((c) => api.recipes.delete(c.id)))
    } catch (e) {
      setReply(<>{errorMessage(e)}</>)
    }
    setClearingCandidates(false)
    refetchRecipes()
  }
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
  const cookedTonight = first ? cooksToday.find((c) => c.recipeId === first.id) ?? null : null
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

  /** Ticking a line means it is in the bags: Put away restocks it, the same as a delivery. */
  async function boughtOne(line: ShoppingLine) {
    const [updated] = await api.shopping.mark([line.id], 'delivered')
    setLines((cur) => cur.map((l) => (l.id === line.id ? updated ?? l : l)))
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
  const findLive = (name: string) => matchItem(live, name)
  const title = (name: string) => name.charAt(0).toUpperCase() + name.slice(1)

  /** The told amount in the item's unit, with a note when it came by the item's package. Null when it would be a guess. */
  const inItemUnit = (it: PantryItem, qty: number, unit: string) => toldInItemUnit(it, qty, unit)

  /** "2 sticks butter" names no item as such: read it as 2 sticks of the item packed that way. */
  const resolve = (name: string, unit: string, exact = false): { it: PantryItem | null; unit: string } => {
    const it = exact ? matchItem(live, name, { suffix: false }) : findLive(name)
    if (it) return { it, unit }
    const pk = asPackageOf(live, name)
    return pk ? { it: pk.item, unit: pk.packageUnit } : { it: null, unit }
  }

  /** A reply that says what changed, the new amount, and one word to undo it. */
  function changed(it: PantryItem, what: ReactNode, before: number, after: number, extra?: ReactNode) {
    setReply(
      <>
        <Word to={ilink(it)}>{it.name}</Word>, {what ? <>{what}, </> : null}now {fmtAmt(after, it.unit)}.{' '}
        {extra}
        <Word
          onClick={() => {
            void adjust(it.id, { delta: before - after, reason: 'correction', note: 'undo' }).then((ok) => {
              if (ok) setReply(<>Undone. {it.name}, back at {fmtAmt(before, it.unit)}.</>)
            })
          }}
        >
          Undo
        </Word>
      </>,
    )
  }
  const listWord = (it: PantryItem) =>
    lines.some((l) => l.pantryItemId === it.id && isOpen(l)) ? (
      <span className={styles.muted}>On the list. </span>
    ) : (
      <>
        <Word onClick={() => void putOnList(it).then(() => setReply(<>{it.name} is on the list.</>))}>Add to list</Word>
        <span className={styles.sep}> · </span>
      </>
    )
  const levelReply = (it: PantryItem) => (
    <>
      <Word to={ilink(it)}>{it.name}</Word> is tracked by level. Say {it.name.toLowerCase()} is half, or full, low or out on its page.
    </>
  )
  const noMatch = (name: string) => {
    const near = live.filter((i) => i.name.toLowerCase().includes(name.toLowerCase())).slice(0, 3)
    setReply(
      <>
        No {name} in the pantry.{' '}
        {near.length ? (
          <>
            Did you mean{' '}
            {near.map((p, i) => (
              <span key={p.id}>
                {i > 0 ? ', ' : ''}
                <Word to={ilink(p)}>{p.name}</Word>
              </span>
            ))}
            ?{' '}
          </>
        ) : null}
        To add it, say how many, such as 2 {name}.
      </>,
    )
  }

  /** A brand new item: the aisle from its name, grams and millilitres whatever the label said, level tracked when the aisle is. */
  async function createNew(name: string, qty: number, unit: string, level: 'full' | 'half' | 'low' | null) {
    const aisle = aisleFor(name)
    const defaults = packageDefaultsFor(aisle.category)
    const asLevel = level !== null || defaults.trackingMode === 'level'
    let keepUnit = unit
    let keepQty = qty
    const fam = family(unit)
    if (!asLevel && fam === 'mass' && unit !== 'g') {
      keepQty = roundUnit(conv(qty, unit, 'g') ?? qty, 'g')
      keepUnit = 'g'
    }
    if (!asLevel && fam === 'volume' && unit !== 'ml') {
      keepQty = roundUnit(conv(qty, unit, 'ml') ?? qty, 'ml')
      keepUnit = 'ml'
    }
    const pkg = unit && isCount(unit) ? unit : defaults.packageUnit
    const res = await api.pantry.add({
      name: title(name),
      category: aisle.category,
      location: aisle.location,
      tags: [],
      clientId: newClientId(),
      trackingMode: asLevel ? 'level' : 'quantity',
      unit: asLevel ? pkg : keepUnit,
      qty: asLevel ? 0 : keepQty,
      ...(asLevel ? { level: level ?? 'full' } : {}),
      par: 0,
      packageUnit: asLevel ? pkg : null,
      packageContains: null,
    })
    upsert(res.item)
    setReply(
      <>
        Noted, {asLevel ? `${res.item.name.toLowerCase()}, ${level ?? 'full'}` : `${quantityText(res.item)} ${res.item.name.toLowerCase()}`}, new under{' '}
        {words(aisle.category).toLowerCase()}. <Word to={ilink(res.item)}>Open it</Word> to set a par or move it.
      </>,
    )
  }

  /** A removed item by that name comes back rather than getting a twin. True when it did. */
  async function bringBack(name: string, qty: number, unit: string): Promise<boolean> {
    const hit = matchItem(await api.pantry.list({ includeArchived: true }), name)
    if (!hit?.archivedAt) return false
    const res = await api.pantry.add({
      id: hit.id,
      name: hit.name,
      category: hit.category,
      location: hit.location,
      tags: hit.tags,
      clientId: newClientId(),
      trackingMode: 'quantity',
      unit,
      qty,
      par: 0,
      packageUnit: null,
      packageContains: null,
    })
    upsert(res.item)
    setRemoved((cur) => (cur ? cur.filter((i) => i.id !== hit.id) : cur))
    setReply(
      <>
        Back in the pantry: {quantityText(res.item)} <Word to={ilink(res.item)}>{res.item.name.toLowerCase()}</Word>.
      </>,
    )
    return true
  }

  async function tell(text: string) {
    const t = text.trim()
    if (!t) return
    const say = parseSay(t)
    if ('error' in say && say.error) {
      setReply(<>{say.error}.</>)
      return
    }
    switch (say.kind) {
      case 'cooked': {
        const r = ranked.find((x) => x.title.toLowerCase().includes(say.query.toLowerCase()))
        setReply(
          r ? (
            <>
              Open <Word to={rlink(r)}>{r.title}</Word> to log what you used.
            </>
          ) : (
            <>No recipe called {say.query}.</>
          ),
        )
        return
      }
      case 'low':
        setReply(low.length ? <>Low on {list(low.map((i) => i.name.toLowerCase()))}.</> : <>Nothing is running low.</>)
        return
      case 'dinner': {
        // What is ready now, then the closest thing. After tonight's dinner is cooked it steps aside.
        const pool = dinnersRanked.filter((r) => !(cookedTonight && r.id === first?.id))
        const ready = pool.filter((r) => readiness(r.gaps ?? []).state === 'ready').slice(0, 3)
        const next = pool.find((r) => !ready.includes(r))
        const ns = next ? readiness(next.gaps ?? []) : null
        const go = ready[0] ?? next
        setReply(
          !pool.length ? (
            <>No dinner recipes yet.</>
          ) : (
            <>
              {cookedTonight ? `${first?.title} is done. ` : ''}
              {ready.length ? (
                <>
                  Ready now:{' '}
                  {ready.map((r, i) => (
                    <span key={r.id}>
                      {i > 0 ? ', ' : ''}
                      <Word to={rlink(r)}>{r.title}</Word>
                    </span>
                  ))}
                  .{' '}
                </>
              ) : null}
              {next && ns ? (
                <>
                  {ready.length ? 'Nearly: ' : ''}
                  <Word to={rlink(next)}>{next.title}</Word>
                  {ns.state === 'short' ? `, short ${list(ns.short.slice(0, 3).map(gapName))}` : `, probably possible. ${unsureWords(ns)}`.replace(/\. $/, '')}.{' '}
                </>
              ) : null}
              {go ? <Word onClick={() => start(go)}>Start cooking</Word> : null}
            </>
          ),
        )
        return
      }
      case 'howmuch': {
        const it = findLive(say.name)
        if (!it) return noMatch(say.name)
        setReply(
          <>
            <Word to={ilink(it)}>{it.name}</Word>,{' '}
            {it.trackingMode !== 'level' && it.qty <= 0 ? 'none left' : quantityText(it)}
            {it.trackingMode === 'level' || itemStatus(it) !== 'low' ? '' : ', running low'}.
          </>,
        )
        return
      }
      case 'remove': {
        const it = findLive(say.name)
        if (!it) return noMatch(say.name)
        await api.pantry.archive(it.id)
        remove(it.id)
        setReply(
          <>
            Removed {it.name}. Recipes still name it.{' '}
            <Word
              onClick={() => {
                void restore(it).then(() => setReply(<>{it.name} is back.</>))
              }}
            >
              Undo
            </Word>
          </>,
        )
        return
      }
      case 'list': {
        const it = findLive(say.name)
        const added = await api.shopping.add([{ name: it?.name ?? title(say.name), qty: say.qty, unit: say.unit, pantryItemId: it?.id ?? null, note: null }])
        announceShoppingChange()
        setLines((cur) => {
          const ids = new Set(added.map((a) => a.id))
          return [...cur.filter((l) => !ids.has(l.id)), ...added]
        })
        setReply(
          <>
            On the <a href="#list" className={styles.word}>list</a>: {(it?.name ?? say.name).toLowerCase()}.
          </>,
        )
        return
      }
      case 'out': {
        const it = findLive(say.name)
        if (!it) return noMatch(say.name)
        if (it.trackingMode === 'level') {
          if (await adjust(it.id, { level: 'out', reason: 'used' })) setReply(<><Word to={ilink(it)}>{it.name}</Word>, out. {listWord(it)}</>)
          return
        }
        if (it.qty <= 0) {
          setReply(<><Word to={ilink(it)}>{it.name}</Word>, already out. {listWord(it)}</>)
          return
        }
        if (await adjust(it.id, { delta: -it.qty, reason: 'used' })) changed(it, 'out', it.qty, 0, listWord(it))
        return
      }
      case 'used': {
        const { it, unit } = resolve(say.name, say.unit)
        if (!it) return noMatch(say.name)
        if (it.trackingMode === 'level') {
          const lv = say.portion === 'all' ? 'out' : say.portion === 'half' ? 'half' : say.portion === 'most' || say.portion === 'some' ? 'low' : null
          if (!lv) return setReply(levelReply(it))
          if (await adjust(it.id, { level: lv, reason: 'used' })) setReply(<><Word to={ilink(it)}>{it.name}</Word>, {lv}.</>)
          return
        }
        let after: number
        let pkgNote: string | null = null
        if (say.qty !== null) {
          const told = inItemUnit(it, say.qty, unit)
          const n = told?.amount ?? null
          pkgNote = told?.note ?? null
          if (n === null) {
            setReply(
              <>
                <Word to={ilink(it)}>{it.name}</Word> is held in {unitName(it.unit)}. Say used {it.unit === 'g' ? '200 g' : it.unit === 'ml' ? '100 ml' : `2 ${pluralUnit(it.unit || 'whole', 2)}`}, or
                used half.
              </>,
            )
            return
          }
          after = Math.max(0, it.qty - n)
        } else {
          const portion = say.portion ?? 'some'
          after =
            portion === 'all' ? 0 : portion === 'half' ? roundUnit(it.qty / 2, it.unit) : portion === 'most' ? roundUnit(it.qty / 4, it.unit) : Math.max(0, it.qty - stepFor(it))
        }
        if (it.qty <= 0) {
          setReply(<><Word to={ilink(it)}>{it.name}</Word>, already out. {listWord(it)}</>)
          return
        }
        const note = say.portion && say.qty === null ? `used ${say.portion}` : (pkgNote ?? undefined)
        if (await adjust(it.id, { delta: after - it.qty, reason: 'used', ...(note ? { note } : {}) })) {
          changed(it, after === 0 ? 'all gone' : `${pkgNote ?? fmtAmt(it.qty - after, it.unit)} used`, it.qty, after, after === 0 ? listWord(it) : undefined)
        }
        return
      }
      case 'have': {
        const { it, unit: told } = resolve(say.name, say.unit)
        if (!it) {
          if (await bringBack(say.name, say.qty, say.unit)) return
          return createNew(say.name, say.qty, say.unit, null)
        }
        if (it.trackingMode === 'level') return setReply(levelReply(it))
        const tn = inItemUnit(it, say.qty, told)
        const n = tn?.amount ?? null
        if (n === null) {
          const { unit, qty } = say
          setReply(
            <>
              <Word to={ilink(it)}>{it.name}</Word>, held in {unitName(it.unit)}.{' '}
              <Word onClick={() => void switchUnit(it, unit, qty)}>
                {isCount(unit) ? 'Count' : 'Measure'} {unit ? `by the ${unit}` : 'one by one'} instead, {fmtQty(qty, unit)} on hand
              </Word>
              .
            </>,
          )
          return
        }
        if (n === it.qty) {
          setReply(<><Word to={ilink(it)}>{it.name}</Word>, already at {fmtAmt(n, it.unit)}.</>)
          return
        }
        if (await adjust(it.id, { qty: n, reason: 'correction', ...(tn?.note ? { note: tn.note } : {}) })) changed(it, tn?.note ?? null, it.qty, n)
        return
      }
      case 'add': {
        let { it, unit: told } = resolve(say.name, say.unit, true)
        if (!it) {
          // No live item by that name. A removed Carrots outranks a live Baby carrots, so look at
          // everything before settling for the suffix match; a removed hit comes back, not a twin.
          if (await bringBack(say.name, say.qty, say.unit)) return
          it = findLive(say.name)
        }
        if (!it) return createNew(say.name, say.qty, say.unit, say.level)
        if (it.trackingMode === 'level') {
          const lv = say.level ?? 'full'
          if (await adjust(it.id, { level: lv, reason: 'restocked' })) setReply(<><Word to={ilink(it)}>{it.name}</Word>, {lv}.</>)
          return
        }
        if (say.level) {
          setReply(
            <>
              <Word to={ilink(it)}>{it.name}</Word> is counted, {quantityText(it)}. Say how many, such as 2 {say.name}, or {say.name} is {say.level} to track it by level.
            </>,
          )
          return
        }
        const tn = inItemUnit(it, say.qty, told)
        const n = tn?.amount ?? null
        if (n === null) {
          // Held in one unit, told in another family: nothing is added. The owner either says it in
          // the item's unit, or switches the item to theirs from now on, one word.
          const { unit, qty } = say
          const held = it
          const example = isCount(held.unit) ? `2 ${say.name}` : `${held.unit === 'ml' ? '250 ml' : '250 g'} ${say.name}`
          setReply(
            <>
              <Word to={ilink(held)}>{held.name}</Word> is {quantityText(held)}, kept in {unitName(held.unit)}, so nothing was added. Say {example}, or{' '}
              <Word onClick={() => void switchUnit(held, unit, qty)}>
                {isCount(unit) ? 'count' : 'measure'} it {unit ? `by the ${unit}` : 'one by one'} from now on, {fmtQty(qty, unit)} on hand
              </Word>
              .
            </>,
          )
          return
        }
        if (await adjust(it.id, { delta: n, reason: 'restocked', ...(tn?.note ? { note: tn.note } : {}) })) changed(it, `${tn?.note ?? fmtAmt(n, it.unit)} added`, it.qty, it.qty + n)
        return
      }
      case 'lookup': {
        const q = say.query.toLowerCase()
        const rs = ranked.filter((r) => r.title.toLowerCase().includes(q))
        const ps = live.filter((i) => i.name.toLowerCase().includes(q))
        const one = ps.length === 0 ? findLive(say.query) : null
        if (one) ps.push(one)
        if (rs.length === 0 && ps.length === 0) {
          setReply(
            <>
              No match for {say.query}. To put it in the pantry, say how many, such as 2 {q}. Or{' '}
              <Word to={`/recipes/new?title=${encodeURIComponent(say.query)}`}>add it as a recipe</Word>.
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
        return
      }
    }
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
              You are cooking{cooking ? <> <em>{cooking.title}</em></> : ''}, step {session.stepIndex + 1}.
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
            <em>{noteOnly.charAt(0).toUpperCase() + noteOnly.slice(1)}</em> tonight.
          </p>
        ) : !first ? (
          <p className={styles.sentence}>{recipes.loading || dinners === null ? 'Loading.' : ranked.length ? 'No dinner recipes yet.' : 'No recipes yet.'}</p>
        ) : cookedTonight ? (
          <p className={styles.sentence}>
            Tonight was <em>{first.title}</em>, cooked at {clockWord(cookedTonight.at)}.
          </p>
        ) : planned ? (
          <p className={styles.sentence}>
            Tonight is <em>{first.title}</em>
            {plannedServings && plannedServings !== first.servings ? ` for ${plannedServings}` : ''}.{' '}
            {firstState?.state === 'ready'
              ? 'Everything is here.'
              : firstState?.state === 'short'
                ? `You are short ${list(firstState.short.slice(0, 3).map(gapName))}${firstState.short.length > 3 ? `, and ${firstState.short.length - 3} more` : ''}.`
                : firstState
                  ? unsureWords(firstState)
                  : ''}
          </p>
        ) : firstState?.state === 'ready' ? (
          <p className={styles.sentence}>
            Tonight you can make <em>{first.title}</em>. Everything is here.
          </p>
        ) : firstState?.state === 'short' ? (
          <p className={styles.sentence}>
            <em>{first.title}</em> is the closest thing to dinner. You are short {list(firstState.short.slice(0, 3).map(gapName))}
            {firstState.short.length > 3 ? `, and ${firstState.short.length - 3} more` : ''}.
          </p>
        ) : (
          <p className={styles.sentence}>
            <em>{first.title}</em> is probably possible. {firstState ? unsureWords(firstState) : ''}
          </p>
        )}

        {first && !session ? (
          <p className={styles.actions}>
            <Word onClick={() => start(first)} className={cx(!cookedTonight && styles.primary)}>
              {cookedTonight ? 'Cook again' : 'Start cooking'}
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
            <span className={styles.else}>
              {' '}
              or <Word to="/pick?for=dinner">pick one</Word>
            </span>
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
            {ranked.length > 0 ? (
              <>
                <span className={styles.sep}> · </span>
                <Word to="/pick?for=any">Pick one</Word>
              </>
            ) : null}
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
        <h2 className={styles.caps}><Icon name="basket" />List</h2>
        {open.length === 0 ? (
          // Coming back from Put away the list is empty for the moment before it loads: say nothing until it has.
          shopping.data === undefined && !shopping.error ? null : (
            <p className={cx(styles.run, styles.empty)}>
              <Icon name="basket" size={36} />
              Nothing to buy.
            </p>
          )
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
            In the bags: {someNames(delivered)}. <Word to="/list/put-away">Put away</Word>
          </p>
        ) : null}
        {bought.length > 0 ? (
          <p className={styles.runQuiet}>
            Put away: {list(bought.map((l) => l.name.toLowerCase()))}.{' '}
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
        <h2 className={styles.caps}><Icon name="jar" />Pantry</h2>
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
              <span className={styles.runHead}>
                <Icon name={PANTRY_ICON[c] ?? 'bag'} size={16} />
                {words(c)}
              </span>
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
        <h2 className={styles.caps}><Icon name="book" />Recipes</h2>
        {RecipeCategory.options.map((c) => {
          const xs = ranked.filter((r) => r.category === c)
          if (!xs.length) return null
          return (
            <p key={c} className={styles.run}>
              <span className={styles.runHead}>
                <Icon name={RECIPE_ICON[c] ?? 'pot'} size={16} />
                {words(c)}
              </span>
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
        {candidates.length > 0 ? (
          <p className={styles.run}>
            <span className={styles.runHead}>Candidates</span>
            {/* Each piece an inline span, so on the phone the run breaks into lines like the others. */}
            <span className={styles.inline}>
              {candidates.length > 3
                ? `${candidates.slice(0, 3).map((c) => c.title).join(', ')}, and ${candidates.length - 3} more`
                : list(candidates.map((c) => c.title))}
            </span>
            <span className={styles.inline}>
              <span className={styles.dot}> · </span>
              <Word to="/pick?for=any">Pick</Word>
            </span>
            <span className={styles.inline}>
              <span className={styles.dot}> · </span>
              {clearingCandidates ? (
                <Confirm
                  question="Delete the candidates? They were written for a pick."
                  yes="Delete"
                  onYes={() => void clearCandidates()}
                  onNo={() => setClearingCandidates(false)}
                />
              ) : (
                <Word onClick={() => setClearingCandidates(true)}>clear</Word>
              )}
            </span>
          </p>
        ) : null}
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
  adjust: (id: string, req: { delta?: number; level?: 'full' | 'half' | 'low' | 'out'; reason: 'used' | 'restocked' | 'correction'; note?: string }) => Promise<boolean>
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
              {isCount(item.unit) ? (
                <>
                  <Word onClick={() => void adjust(item.id, { delta: -Math.min(step, item.qty), reason: 'used' })}>
                    used {fmtAmt(step, item.unit)}
                  </Word>
                  <Word onClick={() => void adjust(item.id, { delta: step, reason: 'restocked' })}>added {fmtAmt(step, item.unit)}</Word>
                </>
              ) : (
                <>
                  {item.qty > 0 ? (
                    <Word onClick={() => void adjust(item.id, { delta: roundUnit(item.qty / 2, item.unit) - item.qty, reason: 'used', note: 'about half left' })}>
                      half left
                    </Word>
                  ) : null}
                  {item.qty > 0 ? (
                    <Word onClick={() => void adjust(item.id, { delta: roundUnit(item.qty / 4, item.unit) - item.qty, reason: 'used', note: 'almost gone' })}>
                      almost gone
                    </Word>
                  ) : null}
                  {item.packageContains ? (
                    <Word onClick={() => void adjust(item.id, { delta: item.packageContains!, reason: 'restocked', note: `added 1 ${item.packageUnit ?? 'package'}` })}>
                      added {item.packageUnit ? `a ${item.packageUnit}` : 'a package'}
                    </Word>
                  ) : (
                    <Word onClick={() => void adjust(item.id, { delta: step, reason: 'restocked' })}>added {fmtAmt(step, item.unit)}</Word>
                  )}
                </>
              )}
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
