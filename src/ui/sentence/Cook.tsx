/**
 * Cook mode. One step at a time, the step as the sentence, the clock as large as the page
 * allows, the words to press in the foot. Holds a wake lock. Timers store a target timestamp.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { fmtAmt, gaps as computeGaps, readiness, scaleRecipe } from '@core/index'
import type { Ingredient, Recipe } from '@core/index'
import { api } from '../api/client'
import { clearCookSession, readCookSession, startCookSession, updateCookSession, useCookSession, usePantry, useResource } from '../data'
import type { StoredCookSession } from '../data'
import { cx } from '../lib/cx'
import { fmtClock, primeAudio, useNow, useWakeLock } from '../lib/timers'
import { Confirm, Head, Layer, Word, gapName, list, unsureWords, useHour } from './shared'
import { Withdraw } from './Withdraw'
import { Icon } from './Icon'
import styles from './sentence.module.css'

export function Cook() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { now, field } = useHour()
  const recipe = useResource(() => api.recipes.get(id), [id])
  const session = useCookSession()
  const started = useRef(false)

  useEffect(() => {
    started.current = false
  }, [id])

  const data = recipe.data
  useEffect(() => {
    if (!data || started.current) return
    started.current = true
    const current = readCookSession()
    if (current && current.recipeId !== data.id) {
      navigate(`/recipes/${encodeURIComponent(data.id)}`, { replace: true })
      return
    }
    if (!current) {
      const fromState = (location.state as { servings?: number } | null)?.servings
      startCookSession(data.id, typeof fromState === 'number' && fromState > 0 ? fromState : data.servings)
    }
    // Once per recipe load; later session changes are the cook's own doing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data])

  if (recipe.error) {
    return (
      <Layer field={field}>
        <Head now={now} right={<Word to="/">Home</Word>} />
        <p className={styles.sentence}>Recipe not found.</p>
      </Layer>
    )
  }
  if (!data || !session || session.recipeId !== data.id) {
    return (
      <Layer field={field}>
        <Head now={now} />
      </Layer>
    )
  }
  return <CookView recipe={data} session={session} now={now} field={field} />
}

const STOP = new Set(['fresh', 'ground', 'large', 'small', 'whole', 'dried', 'chopped', 'sliced', 'diced', 'with', 'from'])
const stem = (w: string) => w.replace(/(es|s)$/, '')

/** Ingredients a step shows: the ones it links, or, when no step links any, the ones its text names. */
function stepIngredients(recipe: Recipe, stepIdx: number, ordered: Recipe['steps']): Ingredient[] {
  const sorted = [...recipe.ingredients].sort((a, b) => a.position - b.position)
  const linked = ordered.some((s) => s.ingredientPositions.length > 0)
  if (!linked) {
    const text = `${ordered[stepIdx]?.title ?? ''} ${ordered[stepIdx]?.body ?? ''}`.toLowerCase()
    const found = new Set((text.match(/[a-z]+/g) ?? []).map(stem))
    return sorted.filter((i) => {
      const parts = (i.name.toLowerCase().match(/[a-z]+/g) ?? []).filter((w) => w.length >= 4 && !STOP.has(w))
      return parts.some((w) => found.has(stem(w)))
    })
  }
  const claimed = new Set(ordered.flatMap((s) => s.ingredientPositions))
  const own = new Set(ordered[stepIdx]?.ingredientPositions ?? [])
  return sorted.filter((i) => own.has(i.position) || (stepIdx === 0 && !claimed.has(i.position)))
}

/** A step with a title uses it; otherwise the first sentence of a longer body is the heading. */
function stepHeading(step: Recipe['steps'][number], n: number): { title: string; body: string } {
  if (step.title.trim()) return { title: step.title.trim(), body: step.body }
  const m = /^\s*([^.!?\n]{3,80}[.!?])\s+([\s\S]+)$/.exec(step.body)
  if (m) return { title: m[1]!.replace(/[.]$/, ''), body: m[2]! }
  return { title: `Step ${n}`, body: step.body }
}

function CookView({
  recipe,
  session,
  now: clockNow,
  field,
}: {
  recipe: Recipe
  session: StoredCookSession
  now: Date
  field: ReturnType<typeof useHour>['field']
}) {
  const navigate = useNavigate()
  useWakeLock()

  const steps = useMemo(() => [...recipe.steps].sort((a, b) => a.position - b.position), [recipe.steps])
  const scaled = useMemo(() => scaleRecipe(recipe, session.servings), [recipe, session.servings])
  const last = steps.length - 1
  const idx = Math.min(Math.max(session.stepIndex, 0), Math.max(last, 0))
  const step = steps[idx]
  const durationMs = step?.timerSeconds ? step.timerSeconds * 1000 : null

  const { items, loading } = usePantry()
  const live = useMemo(() => items.filter((i) => !i.archivedAt), [items])
  const state = useMemo(() => (loading ? null : readiness(computeGaps(recipe, live, session.servings))), [recipe, live, session.servings, loading])

  const [abandoning, setAbandoning] = useState(false)
  const [finishing, setFinishing] = useState(false)

  const anyRunning = Object.values(session.timerTargets).some((t) => t !== null)
  const now = useNow(anyRunning)

  const remainingFor = useCallback(
    (i: number, total: number | null): number | null => {
      if (total === null) return null
      const target = session.timerTargets[String(i)]
      if (target !== null && target !== undefined) return Math.max(0, target - now)
      return session.timerRemaining[String(i)] ?? total
    },
    [session.timerTargets, session.timerRemaining, now],
  )
  const remaining = remainingFor(idx, durationMs)
  const running = session.timerTargets[String(idx)] != null
  const finished = !running && session.timerRemaining[String(idx)] === 0 && durationMs !== null
  const paused = !running && !finished && durationMs !== null && remaining !== null && remaining < durationMs

  // Any other step's timer still running is worth a line.
  const elsewhere = useMemo(() => {
    const out: { step: number; left: number }[] = []
    for (const [k, t] of Object.entries(session.timerTargets)) {
      if (t === null || Number(k) === idx || Number.isNaN(Number(k))) continue
      out.push({ step: Number(k), left: Math.max(0, t - now) })
    }
    return out.sort((a, b) => a.left - b.left)
  }, [session.timerTargets, now, idx])

  const soonest = useMemo(() => {
    let best: number | null = null
    for (const [k, t] of Object.entries(session.timerTargets)) {
      if (t === null || Number.isNaN(Number(k))) continue
      const left = Math.max(0, t - now)
      if (best === null || left < best) best = left
    }
    return best
  }, [session.timerTargets, now])
  useEffect(() => {
    const base = document.title
    if (soonest !== null) document.title = `${fmtClock(soonest)} ${recipe.title}`
    return () => {
      document.title = base
    }
  }, [soonest, recipe.title])

  useEffect(() => {
    window.scrollTo({ top: 0 })
    document.querySelector(`.${styles.layer}`)?.scrollTo({ top: 0 })
  }, [idx, finishing])

  const goTo = useCallback(
    (n: number) => updateCookSession((s) => ({ ...s, stepIndex: Math.min(Math.max(n, 0), Math.max(last, 0)) })),
    [last],
  )
  const startTimer = useCallback(() => {
    if (durationMs === null) return
    primeAudio()
    updateCookSession((s) => {
      const key = String(idx)
      const left = s.timerRemaining[key]
      const ms = left !== undefined && left > 0 ? left : durationMs
      const timerRemaining = { ...s.timerRemaining }
      delete timerRemaining[key]
      return { ...s, timerTargets: { ...s.timerTargets, [key]: Date.now() + ms }, timerRemaining }
    })
  }, [durationMs, idx])
  const pauseTimer = useCallback(() => {
    updateCookSession((s) => {
      const key = String(idx)
      const target = s.timerTargets[key]
      if (target === null || target === undefined) return s
      return {
        ...s,
        timerTargets: { ...s.timerTargets, [key]: null },
        timerRemaining: { ...s.timerRemaining, [key]: Math.max(0, target - Date.now()) },
      }
    })
  }, [idx])
  const resetTimer = useCallback(() => {
    updateCookSession((s) => {
      const key = String(idx)
      const timerRemaining = { ...s.timerRemaining }
      delete timerRemaining[key]
      return { ...s, timerTargets: { ...s.timerTargets, [key]: null }, timerRemaining }
    })
  }, [idx])

  const recipePath = `/recipes/${encodeURIComponent(recipe.id)}`
  /** Leaving keeps the session; Tonight offers to pick it up. */
  const leave = useCallback(() => navigate('/'), [navigate])
  const next = () => (idx >= last ? setFinishing(true) : goTo(idx + 1))

  const keys = useRef({ idx, last, running, hasTimer: durationMs !== null, finishing })
  keys.current = { idx, last, running, hasTimer: durationMs !== null, finishing }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = keys.current
      if (k.finishing || e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        if (k.idx >= k.last) setFinishing(true)
        else goTo(k.idx + 1)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        goTo(k.idx - 1)
      } else if (e.key === ' ' || e.code === 'Space') {
        if (target?.closest('button, a')) return
        e.preventDefault()
        if (!k.hasTimer) return
        if (k.running) pauseTimer()
        else startTimer()
      } else if (e.key === 'Escape') {
        e.preventDefault()
        leave()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [goTo, pauseTimer, startTimer, leave])

  if (!step) {
    return (
      <Layer field={field}>
        <Head now={clockNow} right={<Word onClick={leave}>Step away</Word>} />
        <p className={styles.sentence}>This recipe has no steps yet.</p>
        <p className={styles.actions}>
          <Word to={`${recipePath}/edit`}>Add steps</Word>
        </p>
      </Layer>
    )
  }

  if (finishing) {
    return (
      <Layer field={field}>
        <Head now={clockNow} right={<Word onClick={() => setFinishing(false)}>Back to steps</Word>} />
        <Withdraw recipeId={recipe.id} title={recipe.title} servings={session.servings} clientId={session.clientId} onBack={() => setFinishing(false)} />
      </Layer>
    )
  }

  const heading = stepHeading(step, idx + 1)
  const ingredients = stepIngredients(recipe, idx, steps)
  const amountOf = (pos: number) => scaled.ingredients.find((i) => i.position === pos)?.amount ?? null

  return (
    <Layer field={field}>
      <Head now={clockNow} right={<Word onClick={leave}>Step away</Word>} />

      <div
        className={styles.progress}
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={steps.length}
        aria-valuenow={idx + 1}
        aria-valuetext={`Step ${idx + 1} of ${steps.length}`}
      >
        {steps.map((s, i) => (
          <span key={s.position} className={i < idx ? styles.doneSeg : i === idx ? styles.nowSeg : undefined} />
        ))}
      </div>

      <section className={cx(styles.lead, styles.cookLead)} key={idx}>
        <p className={styles.eyebrow}>
          {recipe.title} · for {session.servings} · step {idx + 1} of {steps.length}
        </p>
        {idx === 0 && state !== null && state.state !== 'ready' ? (
          <p className={cx(styles.aside, styles.cookWarn)}>
            {state.state === 'short' ? (
              <>
                <span className={styles.flagWord}>Short {list(state.short.map(gapName))}.</span>{' '}
                <Word to={recipePath}>Check the recipe</Word>, or cook on.
              </>
            ) : (
              `Probably fine. ${unsureWords(state)}`
            )}
          </p>
        ) : null}
        <h1 className={styles.sentence}>
          <em>{heading.title}</em>
        </h1>
        <p className={styles.cookBody}>{heading.body}</p>

        {durationMs !== null && remaining !== null ? (
          <section aria-label="Timer">
            <p className={cx(styles.clock, finished && styles.clockDone)} role="timer" aria-live="off">
              {fmtClock(remaining)}
            </p>
            <p className={styles.actions}>
              {finished ? (
                <>
                  <span className={styles.muted}>Done. </span>
                  <Word onClick={resetTimer} className={styles.primary}>
                    Reset
                  </Word>
                </>
              ) : running ? (
                <>
                  <Word onClick={pauseTimer} className={styles.primary}>
                    Pause
                  </Word>
                  <span className={styles.sep}> · </span>
                  <Word onClick={resetTimer}>Reset</Word>
                </>
              ) : (
                <>
                  <Word onClick={startTimer} className={styles.primary}>
                    {paused ? 'Resume' : 'Start timer'}
                  </Word>
                  {paused ? (
                    <>
                      <span className={styles.sep}> · </span>
                      <Word onClick={resetTimer}>Reset</Word>
                    </>
                  ) : null}
                </>
              )}
            </p>
          </section>
        ) : null}

        {elsewhere.length ? (
          <p className={styles.runQuiet}>
            {elsewhere.map((t, i) => (
              <span key={t.step}>
                {i > 0 ? ', ' : ''}
                <Word onClick={() => goTo(t.step)}>step {t.step + 1}</Word> has {fmtClock(t.left)} left
              </span>
            ))}
            .
          </p>
        ) : null}

        {ingredients.length ? (
          <section className={styles.forStep}>
            <h2 className={styles.caps}><Icon name="basket" />For this step</h2>
            <p className={styles.run}>
              {ingredients.map((ing, k) => (
                <span key={ing.position} className={styles.inline}>
                  {k > 0 ? <span className={styles.dot}> · </span> : null}
                  <span className={cx(styles.item, styles.itemStatic)}>
                    <span className={styles.qty}>{fmtAmt(amountOf(ing.position), ing.unit)} </span>
                    {ing.name}
                    {ing.optional ? <span className={styles.muted}>, optional</span> : null}
                  </span>
                </span>
              ))}
            </p>
          </section>
        ) : null}

        <p className={styles.runQuiet} style={{ marginTop: 40 }}>
          {abandoning ? (
            <Confirm
              question="Abandon this cook? Nothing is recorded and the timers stop."
              yes="Abandon"
              no="Keep cooking"
              onYes={() => {
                clearCookSession()
                navigate(recipePath, { replace: true })
              }}
              onNo={() => setAbandoning(false)}
            />
          ) : (
            <Word onClick={() => setAbandoning(true)}>Abandon cook</Word>
          )}
        </p>
      </section>

      <nav className={cx(styles.foot, styles.cookFoot)} aria-label="Steps">
        {idx > 0 ? (
          <button type="button" className={styles.footWord} onClick={() => goTo(idx - 1)}>
            Back
          </button>
        ) : (
          <span className={cx(styles.footWord, styles.muted)} aria-hidden="true">
            Back
          </span>
        )}
        <span className={cx(styles.footWord, styles.footCounter)} aria-hidden="true">
          {idx + 1} / {steps.length}
        </span>
        <button type="button" className={cx(styles.footWord, styles.footPrimary)} onClick={next}>
          {idx >= last ? 'Finish' : 'Next step'}
        </button>
      </nav>
    </Layer>
  )
}
