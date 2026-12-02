import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { fmtAmt, scaleRecipe } from '@core/index'
import type { Ingredient, Recipe } from '@core/index'
import { api } from '../api/client'
import { Button, Icon, IconButton, MicroLabel, Sheet, Spacer } from '../components'
import {
  clearCookSession,
  readCookSession,
  startCookSession,
  updateCookSession,
  useCookSession,
  useResource,
} from '../data'
import type { StoredCookSession } from '../data'
import { errorMessage } from '../lib/labels'
import { fmtClock, primeAudio, useNow, useWakeLock } from '../lib/timers'
import page from './page.module.css'
import styles from './Cook.module.css'
import { WithdrawalSheet } from './WithdrawalSheet'

/**
 * A fixed full viewport layer over the Shell. It lives in a portal, and the app root is made
 * inert while it is mounted so keyboard focus cannot wander into the hidden page.
 */
function Layer({ children }: { children: ReactNode }) {
  useEffect(() => {
    const root = document.getElementById('root')
    root?.setAttribute('inert', '')
    return () => root?.removeAttribute('inert')
  }, [])
  return createPortal(<div className={styles.layer}>{children}</div>, document.body)
}

export function Cook() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const recipe = useResource(() => api.recipes.get(id), [id])
  const session = useCookSession()
  const started = useRef(false)

  // A different recipe id is a fresh start, so the once-per-recipe guard resets first.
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
    // Runs once per recipe load; later session changes are the cook's own doing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data])

  if (recipe.error) {
    return (
      <Layer>
        <div className={styles.message}>
          <h1 className={`t-display-2 ${page.title}`}>Not found</h1>
          <p className={`t-body ${page.lede}`}>{errorMessage(recipe.error)}</p>
          <Link to="/recipes" className={`t-small ${styles.back}`}>
            Back to recipes
          </Link>
        </div>
      </Layer>
    )
  }

  return (
    <Layer>
      {data && session && session.recipeId === data.id ? <CookView recipe={data} session={session} /> : null}
    </Layer>
  )
}

const STOP = new Set(['fresh', 'ground', 'large', 'small', 'whole', 'dried', 'chopped', 'sliced', 'diced', 'with', 'from'])

/** Singular-ish stem so "tomatoes" in a step finds "tomato" in the list. */
const stem = (w: string) => w.replace(/(es|s)$/, '')

/**
 * Ingredients a step shows. The data model links each step to ingredient positions, and
 * ingredients no step claims belong to the first step. A recipe whose steps link nothing at all
 * falls back to ingredients whose names appear in the step text, matched case insensitively by word.
 */
function stepIngredients(recipe: Recipe, stepIdx: number, ordered: Recipe['steps']): Ingredient[] {
  const sorted = [...recipe.ingredients].sort((a, b) => a.position - b.position)
  const linked = ordered.some((s) => s.ingredientPositions.length > 0)
  if (!linked) {
    const text = `${ordered[stepIdx]?.title ?? ''} ${ordered[stepIdx]?.body ?? ''}`.toLowerCase()
    const words = new Set((text.match(/[a-z]+/g) ?? []).map(stem))
    return sorted.filter((i) => {
      const parts = (i.name.toLowerCase().match(/[a-z]+/g) ?? []).filter((w) => w.length >= 4 && !STOP.has(w))
      return parts.some((w) => words.has(stem(w)))
    })
  }
  const claimed = new Set(ordered.flatMap((s) => s.ingredientPositions))
  const own = new Set(ordered[stepIdx]?.ingredientPositions ?? [])
  return sorted.filter((i) => own.has(i.position) || (stepIdx === 0 && !claimed.has(i.position)))
}

/**
 * A step's heading and the body that goes under it. A step with a title uses it. Otherwise the
 * first sentence of a longer body becomes the heading and is taken out of the body, and a short
 * single sentence step is headed "Step N".
 */
function stepHeading(step: Recipe['steps'][number], n: number): { title: string; body: string } {
  if (step.title.trim()) return { title: step.title.trim(), body: step.body }
  const m = /^\s*([^.!?\n]{3,80}[.!?])\s+([\s\S]+)$/.exec(step.body)
  if (m) return { title: m[1]!.replace(/[.]$/, ''), body: m[2]! }
  return { title: `Step ${n}`, body: step.body }
}

function CookView({ recipe, session }: { recipe: Recipe; session: StoredCookSession }) {
  const navigate = useNavigate()
  useWakeLock()

  const steps = useMemo(() => [...recipe.steps].sort((a, b) => a.position - b.position), [recipe.steps])
  const scaled = useMemo(() => scaleRecipe(recipe, session.servings), [recipe, session.servings])
  const last = steps.length - 1
  const idx = Math.min(Math.max(session.stepIndex, 0), Math.max(last, 0))
  const step = steps[idx]
  const durationMs = step?.timerSeconds ? step.timerSeconds * 1000 : null

  const [abandoning, setAbandoning] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const sheetOpen = abandoning || finishing

  const anyRunning = Object.values(session.timerTargets).some((t) => t !== null)
  const now = useNow(anyRunning)

  // Due timers are finished, chimed, and toasted by TimerWatcher in the Shell, on any page.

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

  // The tab title shows the soonest running timer.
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

  // Each step starts at the top of its own text.
  const bodyRef = useRef<HTMLElement>(null)
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 })
  }, [idx])

  const goTo = useCallback((n: number) => {
    updateCookSession((s) => ({ ...s, stepIndex: Math.min(Math.max(n, 0), Math.max(last, 0)) }))
  }, [last])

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
  /** Leaving keeps the session, so the cook can be resumed from the home screen. */
  const leave = useCallback(() => navigate(recipePath), [navigate, recipePath])

  const next = () => (idx >= last ? setFinishing(true) : goTo(idx + 1))

  // Keyboard path: arrows move, space toggles the timer, escape leaves.
  const keys = useRef({ idx, last, running, hasTimer: durationMs !== null, sheetOpen })
  keys.current = { idx, last, running, hasTimer: durationMs !== null, sheetOpen }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = keys.current
      if (k.sheetOpen || e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement | null
      const typing = target?.closest('input, textarea, select, [contenteditable="true"]')
      if (typing) return
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        if (k.idx >= k.last) setFinishing(true)
        else goTo(k.idx + 1)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        goTo(k.idx - 1)
      } else if (e.key === ' ' || e.code === 'Space') {
        // A focused button handles its own space press.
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

  const ingredients = step ? stepIngredients(recipe, idx, steps) : []
  const amountOf = (pos: number) => scaled.ingredients.find((i) => i.position === pos)?.amount ?? null

  if (!step) {
    return (
      <div className={styles.message}>
        <p className="t-body">This recipe has no steps.</p>
        <Link to={recipePath} className={`t-small ${styles.back}`}>
          Back to the recipe
        </Link>
      </div>
    )
  }

  const heading = stepHeading(step, idx + 1)
  const timerWord = running ? 'Running' : finished ? 'Done' : paused ? 'Paused' : 'Ready'

  return (
    <div className={styles.view}>
      <div className={styles.top}>
        <span className={styles.recipeTitle}>{recipe.title}</span>
        <span className={styles.serves}>Serves {session.servings}</span>
        <IconButton aria-label="Leave the cook, keeping your place" onClick={leave}>
          <Icon name="x" size={18} />
        </IconButton>
      </div>

      <div
        className={styles.progress}
        role="progressbar"
        aria-label="Progress"
        aria-valuemin={1}
        aria-valuemax={steps.length}
        aria-valuenow={idx + 1}
        aria-valuetext={`Step ${idx + 1} of ${steps.length}`}
      >
        {steps.map((s, i) => (
          <span key={s.position} className={i < idx ? styles.done : i === idx ? styles.current : styles.segment} />
        ))}
      </div>

      <main className={styles.main} ref={bodyRef}>
        <div key={idx} className={styles.step}>
          <MicroLabel as="p" className={styles.eyebrow}>
            Step {idx + 1} of {steps.length}
          </MicroLabel>
          <h1 className={styles.title}>{heading.title}</h1>
          <p className={styles.body}>{heading.body}</p>

          {durationMs !== null && remaining !== null ? (
            <section className={styles.timer} aria-label="Timer">
              <div className={styles.timerText}>
                <div className={`t-micro ${styles.timerLabel}`}>
                  Timer <span className={styles.timerState}>{timerWord}</span>
                </div>
                <div
                  className={`${styles.clock} ${finished ? styles.ringing : ''}`}
                  role="timer"
                  aria-live="off"
                >
                  {fmtClock(remaining)}
                </div>
              </div>
              <div className={styles.timerButtons}>
                {finished ? (
                  <Button variant="accent" onClick={resetTimer}>
                    <Icon name="reset" />
                    Reset
                  </Button>
                ) : (
                  <>
                    {running ? (
                      <Button variant="quiet" onClick={pauseTimer}>
                        <Icon name="pause" />
                        Pause
                      </Button>
                    ) : (
                      <Button variant="accent" onClick={startTimer}>
                        <Icon name="play" />
                        {paused ? 'Resume' : 'Start'}
                      </Button>
                    )}
                    <IconButton aria-label="Reset timer" onClick={resetTimer} disabled={!running && !paused}>
                      <Icon name="reset" />
                    </IconButton>
                  </>
                )}
              </div>
            </section>
          ) : null}

          {ingredients.length > 0 ? (
            <section className={styles.forStep} aria-labelledby="for-step-h">
              <MicroLabel as="h2" id="for-step-h" className={styles.forHead}>
                For this step
              </MicroLabel>
              <ul className={styles.ingredients}>
                {ingredients.map((ing) => (
                  <li key={ing.position} className={styles.ing}>
                    <span className={styles.qty}>{fmtAmt(amountOf(ing.position), ing.unit)}</span>
                    <span className={styles.ingName}>
                      {ing.name}
                      {ing.optional ? <span className={`t-micro ${styles.optional}`}>optional</span> : null}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <div className={styles.abandon}>
            <Button variant="quiet" bare size="sm" onClick={() => setAbandoning(true)}>
              Abandon this cook
            </Button>
          </div>
        </div>
      </main>

      <nav className={styles.foot} aria-label="Steps">
        <Button variant="quiet" onClick={() => goTo(idx - 1)} disabled={idx === 0}>
          <Icon name="chevronLeft" />
          Back
        </Button>
        <span className={styles.counter} aria-hidden="true">
          {idx + 1} / {steps.length}
        </span>
        <Spacer />
        {idx >= last ? (
          <Button variant="accent" onClick={next}>
            <Icon name="check" />
            Done, update pantry
          </Button>
        ) : (
          <Button variant="primary" onClick={next}>
            Next step
          </Button>
        )}
      </nav>

      <Sheet
        open={abandoning}
        onClose={() => setAbandoning(false)}
        title="Abandon this cook?"
        lede="Nothing is recorded and the timers are cleared."
        foot={
          <>
            <Button variant="quiet" onClick={() => setAbandoning(false)}>
              Keep cooking
            </Button>
            <Spacer />
            <Button
              onClick={() => {
                clearCookSession()
                navigate(recipePath, { replace: true })
              }}
            >
              Abandon
            </Button>
          </>
        }
      >
        <span />
      </Sheet>

      <WithdrawalSheet
        open={finishing}
        onClose={() => setFinishing(false)}
        recipeId={recipe.id}
        title={recipe.title}
        servings={session.servings}
        clientId={session.clientId}
      />
    </div>
  )
}
