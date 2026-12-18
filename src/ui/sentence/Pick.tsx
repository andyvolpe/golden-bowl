/**
 * The pick: one recipe at a time, yes or no. A sentence narrows the deck, a candidate sits
 * under it with its drawing, and the words Yes, No and More do what a swipe or an arrow key
 * does. The deck's order and the line under the title come from core; this page only shows them.
 * See docs/specs/pick.md.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import {
  ANYWHERE,
  ANY_CATEGORY,
  RecipeCategory,
  categoriesOf,
  cuisinesOf,
  deal,
  dealtLine,
  isCandidate,
  livePasses,
  status,
  useUpExamples,
} from '@core/index'
import type { Passes, Recipe } from '@core/index'
import { api } from '../api/client'
import { announceDinnerChange, usePantry, useResource } from '../data'
import { cx } from '../lib/cx'
import { errorMessage, words } from '../lib/labels'
import { Editable, Handoff, Head, Layer, Word, ilink, rlink, useHour } from './shared'
import { Icon } from './Icon'
import { RECIPE_ICON } from './icons'
import styles from './sentence.module.css'

const PASSES_KEY = 'gb.passes'
const SWIPE = 72
const TYPE_WORD = 'somewhere else'

/** Passes still in force, read from this device and pruned as they are read. */
function readPasses(now: Date): Passes {
  try {
    const raw = JSON.parse(window.localStorage.getItem(PASSES_KEY) ?? '{}') as Passes
    const live = livePasses(raw && typeof raw === 'object' ? raw : {}, now)
    window.localStorage.setItem(PASSES_KEY, JSON.stringify(live))
    return live
  } catch {
    return {}
  }
}
function writePasses(passes: Passes) {
  try {
    window.localStorage.setItem(PASSES_KEY, JSON.stringify(passes))
  } catch {
    // A pass that cannot be remembered still hides for this visit.
  }
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const PLURAL: Record<string, string> = { baking: 'bakes', basics: 'basics', 'kids-lunch': 'kids lunches' }
/** "dinners", or "recipes" when the pick is for anything. */
const plural = (c: string) => (c === ANY_CATEGORY ? 'recipes' : (PLURAL[c] ?? `${c}s`))
const firstSentence = (s: string) => s.trim().split(/(?<=[.!?])\s/)[0] ?? ''
const withStop = (s: string) => (/[.!?]$/.test(s) ? s : `${s}.`)

export function Pick() {
  const { now, field } = useHour()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const { items } = usePantry()
  const day = params.get('day')
  const asked = params.get('for') ?? 'dinner'
  const category = day ? 'dinner' : asked === ANY_CATEGORY || (RecipeCategory.options as readonly string[]).includes(asked) ? asked : 'dinner'
  const from = params.get('from')?.trim() || ANYWHERE
  const using = params.get('using')

  const recipes = useResource(() => api.recipes.list({ readiness: true, includeCandidates: true, ...(using ? { using } : {}) }), [using])
  const cooks = useResource(() => api.cooks.list({ limit: 200 }), [])
  const [passes, setPasses] = useState<Passes>(() => readPasses(new Date()))
  // Candidates the owner turned down are gone from the server; this keeps the deck honest until the next fetch.
  const [gone, setGone] = useState<Set<string>>(() => new Set())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [moreOf, setMoreOf] = useState<string | null>(null)
  const [detail, setDetail] = useState<Recipe | null>(null)
  const [typedItem, setTypedItem] = useState('')
  const [typingCuisine, setTypingCuisine] = useState(false)
  const [dx, setDx] = useState(0)
  const [dragging, setDragging] = useState(false)

  const live = useMemo(() => items.filter((i) => !i.archivedAt), [items])
  const all = useMemo(() => (recipes.data ?? []).filter((r) => !gone.has(r.id)), [recipes.data, gone])
  const categories = useMemo(() => categoriesOf(all, RecipeCategory.options), [all])
  const cuisines = useMemo(() => cuisinesOf(all), [all])
  const deck = useMemo(
    () => deal(all, cooks.data ?? [], { category: category as RecipeCategory | 'any', cuisine: from }, Object.keys(livePasses(passes, now))),
    // The hour ticks every ten seconds; a pass does not expire inside a visit, so `now` is left out.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [all, cooks.data, category, from, passes],
  )
  const r = deck[0]
  const using_ = using ? live.find((i) => i.id === using) : undefined
  const itemName = using_?.name.toLowerCase()
  const loaded = recipes.data !== undefined && cooks.data !== undefined
  const cuisineShown = cuisines.find((c) => c.toLowerCase() === from.toLowerCase()) ?? from

  /* ---- the narrowing sentence ---- */
  function narrow(key: string, value: string | null) {
    const next = new URLSearchParams(params)
    if (value === null) next.delete(key)
    else next.set(key, value)
    setParams(next, { replace: true })
  }
  const categoryTexts = [...categories.map((c) => ({ key: c as string, text: words(c).toLowerCase() })), { key: ANY_CATEGORY, text: 'anything' }]
  if (!categoryTexts.some((c) => c.key === category)) categoryTexts.unshift({ key: category, text: words(category).toLowerCase() })
  const categoryText = categoryTexts.find((c) => c.key === category)?.text ?? category
  const cuisineOptions = [...cuisines, ANYWHERE, TYPE_WORD].map((c) => ({ value: c, text: c }))
  const matches = useMemo(() => {
    const q = typedItem.trim().toLowerCase()
    if (!q) return []
    return live.filter((i) => status(i) !== 'out' && i.name.toLowerCase().includes(q)).slice(0, 4)
  }, [live, typedItem])
  const examples = useMemo(() => useUpExamples(live, 4), [live])
  function chooseItem(id: string) {
    setTypedItem('')
    narrow('using', id)
  }

  /* ---- the candidate's drawer ---- */
  const more = r !== undefined && moreOf === r.id
  useEffect(() => {
    if (!r || moreOf !== r.id || detail?.id === r.id) return
    let alive = true
    api.recipes
      .get(r.id)
      .then((d) => alive && setDetail(d))
      .catch((e) => alive && setError(errorMessage(e)))
    return () => {
      alive = false
    }
  }, [r, moreOf, detail?.id])

  /* ---- yes and no ---- */
  async function yes() {
    if (!r || busy) return
    setBusy(true)
    setError(null)
    try {
      if (isCandidate(r)) await api.recipes.keep(r.id)
      if (day) {
        await api.dinners.set(day, { recipeId: r.id, servings: null })
        announceDinnerChange()
        navigate('/#week')
      } else {
        navigate(rlink(r))
      }
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }
  async function no() {
    if (!r || busy) return
    setBusy(true)
    setError(null)
    try {
      if (isCandidate(r)) {
        await api.recipes.delete(r.id)
        setGone((cur) => new Set(cur).add(r.id))
      } else {
        const next = { ...livePasses(passes, new Date()), [r.id]: new Date().toISOString() }
        writePasses(next)
        setPasses(next)
      }
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  function startOver() {
    writePasses({})
    setPasses({})
  }

  // Arrow keys do what the words do. Never single letters: the narrowing sentence takes typing.
  const act = useRef({ yes, no, busy })
  act.current = { yes, no, busy }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return
      const el = document.activeElement as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
      if (act.current.busy) return
      e.preventDefault()
      void (e.key === 'ArrowRight' ? act.current.yes() : act.current.no())
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  /* ---- the swipe ---- */
  const drag = useRef<{ id: number; x: number; y: number; captured: boolean } | null>(null)
  const dxNow = useRef(0)
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
  function down(e: ReactPointerEvent<HTMLDivElement>) {
    if (busy || (e.pointerType === 'mouse' && e.button !== 0)) return
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, captured: false }
    dxNow.current = 0
  }
  function move(e: ReactPointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || e.pointerId !== d.id) return
    const mx = e.clientX - d.x
    const my = e.clientY - d.y
    dxNow.current = mx
    if (Math.abs(mx) > Math.abs(my) && Math.abs(mx) > 8) {
      // Captured only once it is a swipe, so a press on a word still reaches the word.
      if (!d.captured) {
        d.captured = true
        try {
          e.currentTarget.setPointerCapture(e.pointerId)
        } catch {
          // A pointer that is already gone has nothing to capture.
        }
        setDragging(true)
      }
      if (!reduced()) setDx(mx)
    }
  }
  function up(e: ReactPointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || e.pointerId !== d.id) return
    drag.current = null
    setDragging(false)
    setDx(0)
    if (!d.captured) return
    if (dxNow.current > SWIPE) void yes()
    else if (dxNow.current < -SWIPE) void no()
  }
  function cancel() {
    drag.current = null
    setDragging(false)
    setDx(0)
  }

  const noCuisineAtAll = loaded && from !== ANYWHERE && !all.some((x) => (x.cuisine ?? '').trim().toLowerCase() === from.toLowerCase())
  const handoffArgs = { category, cuisine: from, using: itemName, count: '5' }

  return (
    <Layer field={field}>
      <Head now={now} right={<Word to="/">Home</Word>} />

      <section className={styles.lead}>
        <p className={cx(styles.sentence, styles.pickSentence)}>
          Pick {category === ANY_CATEGORY ? '' : 'a '}
          {day ? (
            <em>dinner</em>
          ) : (
            <Editable
              label="Category"
              value={categoryText}
              options={categoryTexts.map((c) => ({ value: c.text, text: c.text }))}
              onSave={(v) => narrow('for', categoryTexts.find((c) => c.text === v)?.key ?? 'dinner')}
            />
          )}
          , from{' '}
          {typingCuisine ? (
            // Keyed apart from the chooser below: it must mount fresh to begin open.
            <Editable
              key="cuisine-typed"
              label="Cuisine"
              value=""
              placeholder="a cuisine"
              startOpen
              onSave={(v) => narrow('from', v.trim() || ANYWHERE)}
              onClose={() => setTypingCuisine(false)}
            />
          ) : (
            <Editable
              key="cuisine-chosen"
              label="Cuisine"
              value={cuisineShown}
              options={cuisineOptions}
              onSave={(v) => {
                if (v === TYPE_WORD) setTypingCuisine(true)
                else narrow('from', v === ANYWHERE ? null : v)
              }}
            />
          )}
          , using {itemName ? 'the ' : ''}
          <Editable
            key={using ?? 'none'}
            label="Item"
            value={itemName ?? ''}
            placeholder="anything"
            onDraft={setTypedItem}
            onSave={(v) => {
              const q = v.trim().toLowerCase()
              const one = live.find((i) => i.name.toLowerCase() === q) ?? (matches.length === 1 ? matches[0] : undefined)
              if (one) chooseItem(one.id)
            }}
          />
          .
        </p>
        {matches.length ? (
          <p className={styles.hints}>
            {matches.map((i, k) => (
              <span key={i.id}>
                {k > 0 ? <span className={styles.dot}> · </span> : null}
                <Word onClick={() => chooseItem(i.id)}>{i.name.toLowerCase()}</Word>
              </span>
            ))}
          </p>
        ) : !typedItem && !using && examples.length ? (
          <p className={styles.hints}>
            <span className={styles.muted}>Use up: </span>
            {examples.map((i, k) => (
              <span key={i.id}>
                {k > 0 ? <span className={styles.dot}> · </span> : null}
                <Word onClick={() => chooseItem(i.id)}>{i.name.toLowerCase()}</Word>
              </span>
            ))}
          </p>
        ) : using && !typedItem ? (
          <p className={styles.hints}>
            {using_ ? (
              <>
                <Word to={ilink(using_)}>Open {using_.name.toLowerCase()}</Word>
                <span className={styles.dot}> · </span>
              </>
            ) : null}
            <Word onClick={() => narrow('using', null)}>Use anything</Word>
          </p>
        ) : null}
      </section>

      {!loaded ? null : noCuisineAtAll ? (
        <section>
          <p className={styles.sentence}>Nothing {cap(from)} in the book yet.</p>
          <p className={styles.actions}>
            <Handoff prompt="pick_more" args={handoffArgs}>
              Ask Claude for five {cap(from)} {plural(category)}
            </Handoff>
          </p>
        </section>
      ) : !r ? (
        <section>
          <p className={styles.sentence}>That is everything from the book.</p>
          <p className={styles.actions}>
            <Handoff prompt="pick_more" args={handoffArgs}>
              Ask Claude for five more
            </Handoff>
            {Object.keys(livePasses(passes, now)).length ? (
              <>
                <span className={styles.sep}> · </span>
                <Word onClick={startOver}>Start over</Word>
              </>
            ) : null}
          </p>
        </section>
      ) : (
        <section
          key={r.id}
          className={cx(styles.pickCard, dragging && styles.pickDragging)}
          style={dx ? { transform: `translateX(${dx}px)` } : undefined}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={cancel}
          aria-label="Candidate"
        >
          <Icon name={RECIPE_ICON[r.category] ?? 'pot'} size={72} className={styles.pickDrawing} />
          <p className={styles.sentence}>
            <em>{r.title}</em>
          </p>
          <p className={styles.aside}>{dealtLine(r, cooks.data ?? [], now, { sayCuisine: from === ANYWHERE })}</p>
          <p className={styles.actions}>
            <Word onClick={() => void yes()} disabled={busy} className={styles.primary}>
              Yes
            </Word>
            <span className={styles.sep}> · </span>
            <Word onClick={() => void no()} disabled={busy}>
              No
            </Word>
            <span className={styles.sep}> · </span>
            <Word onClick={() => setMoreOf(more ? null : r.id)}>{more ? 'Less' : 'More'}</Word>
          </p>
          {deck.length > 1 ? <p className={styles.pickCount}>{deck.length - 1} more</p> : null}
          {error ? (
            <p className={cx(styles.runQuiet, styles.flagWord)} role="alert">
              {error}
            </p>
          ) : null}
          {more ? <Unfolded r={r} detail={detail?.id === r.id ? detail : null} /> : null}
        </section>
      )}
    </Layer>
  )
}

/** What the candidate is made of, in place: serves and time, the ingredients as prose, one line of where it came from. */
function Unfolded({ r, detail }: { r: { gaps?: { ingredientPosition: number; status: string; shortfall: number | null; optional: boolean }[] }; detail: Recipe | null }) {
  if (!detail) return <p className={styles.runQuiet}>Loading.</p>
  const time = detail.timeLabel ?? detail.timeTotal
  const flag = new Map<number, string>()
  for (const g of r.gaps ?? []) {
    if (g.optional) continue
    if (g.status === 'out') flag.set(g.ingredientPosition, ', out')
    else if (g.shortfall !== null) flag.set(g.ingredientPosition, ', short')
  }
  const ings = [...detail.ingredients].sort((a, b) => a.position - b.position)
  const where = detail.provenance ? firstSentence(detail.provenance) : ''
  return (
    <div className={styles.pickMore}>
      <p className={styles.run}>
        Serves {detail.servings}.{time ? ` ${withStop(cap(time.trim()))}` : ''}
      </p>
      <p className={styles.run}>
        {ings.map((ing, k) => (
          <span key={ing.position} className={styles.inline}>
            {k > 0 ? <span className={styles.dot}> · </span> : null}
            {ing.name}
            {flag.has(ing.position) ? <span className={styles.flagWord}>{flag.get(ing.position)}</span> : null}
          </span>
        ))}
      </p>
      {where ? <p className={styles.runQuiet}>{where}</p> : null}
    </div>
  )
}
