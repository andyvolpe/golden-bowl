import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { fmtAmt, scaleRecipe } from '@core/index'
import type { Ingredient, Recipe } from '@core/index'
import { api } from '../api/client'
import { Button, QuantityCell, Sheet, useToast } from '../components'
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
import { chime, fmtClock, primeAudio, useNow, useWakeLock } from '../lib/timers'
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

/** Ingredient positions a step shows. Ingredients no step claims belong to the first step. */
function stepIngredients(recipe: Recipe, stepIdx: number, ordered: Recipe['steps']): Ingredient[] {
  const claimed = new Set(ordered.flatMap((s) => s.ingredientPositions))
  const own = new Set(ordered[stepIdx]?.ingredientPositions ?? [])
  return [...recipe.ingredients]
    .sort((a, b) => a.position - b.position)
    .filter((i) => own.has(i.position) || (stepIdx === 0 && !claimed.has(i.position)))
}

function CookView({ recipe, session }: { recipe: Recipe; session: StoredCookSession }) {
  const navigate = useNavigate()
  const toast = useToast()
  useWakeLock()

  const steps = useMemo(() => [...recipe.steps].sort((a, b) => a.position - b.position), [recipe.steps])
  const scaled = useMemo(() => scaleRecipe(recipe, session.servings), [recipe, session.servings])
  const last = steps.length - 1
  const idx = Math.min(Math.max(session.stepIndex, 0), Math.max(last, 0))
  const step = steps[idx]
  const durationMs = step?.timerSeconds ? step.timerSeconds * 1000 : null

  const [leaving, setLeaving] = useState(false)
  const [abandoning, setAbandoning] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const sheetOpen = leaving || abandoning || finishing

  const anyRunning = Object.values(session.timerTargets).some((t) => t !== null)
  const now = useNow(anyRunning)

  // A timer that has reached its target becomes finished: no target, nothing remaining.
  useEffect(() => {
    const due = Object.entries(session.timerTargets).filter(([, t]) => t !== null && t <= now)
    if (due.length === 0) return
    updateCookSession((s) => {
      const timerTargets = { ...s.timerTargets }
      const timerRemaining = { ...s.timerRemaining }
      for (const [k] of due) {
        timerTargets[k] = null
        timerRemaining[k] = 0
      }
      return { ...s, timerTargets, timerRemaining }
    })
    chime()
    const other = due.find(([k]) => Number(k) !== idx)
    toast(other ? `Timer done: ${steps[Number(other[0])]?.title || `step ${Number(other[0]) + 1}`}` : 'Timer done', 'clay')
  }, [now, session.timerTargets, idx, steps, toast])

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

  const next = () => (idx >= last ? setFinishing(true) : goTo(idx + 1))

  // Keyboard path: arrows move, space toggles the timer, escape asks to leave.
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
        setLeaving(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [goTo, pauseTimer, startTimer])

  const recipePath = `/recipes/${encodeURIComponent(recipe.id)}`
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

  return (
    <div className={styles.view}>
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
          <span key={s.position} className={i <= idx ? styles.segmentOn : styles.segment} />
        ))}
      </div>

      <div className={styles.top}>
        <span className="t-micro">
          Step {idx + 1} of {steps.length}
        </span>
        <span className={styles.topActions}>
          <Button variant="quiet" className={styles.touch} onClick={() => setLeaving(true)}>
            Leave
          </Button>
          <Button variant="quiet" className={styles.touch} onClick={() => setAbandoning(true)}>
            Abandon
          </Button>
        </span>
      </div>

      <main className={styles.main}>
        <div key={idx} className={styles.step}>
          {step.title ? <h1 className={`t-display-2 ${styles.title}`}>{step.title}</h1> : <h1 className="t-micro">Step {idx + 1}</h1>}
          <p className={`t-body-cook ${styles.body}`}>{step.body}</p>

          {durationMs !== null && remaining !== null ? (
            <section className={styles.timer} aria-label="Timer">
              <div
                className={`${styles.clock} ${finished ? styles.clockDone : ''}`}
                role="timer"
                aria-live="off"
              >
                {fmtClock(remaining)}
              </div>
              <div className={`t-micro ${styles.timerState}`}>
                {running ? 'Running' : finished ? 'Timer done' : paused ? 'Paused' : 'Ready'}
              </div>
              <div className={styles.timerButtons}>
                {running ? (
                  <Button variant="primary" className={styles.touch} onClick={pauseTimer}>
                    Pause
                  </Button>
                ) : (
                  <Button variant="accent" className={styles.touch} onClick={startTimer}>
                    {paused ? 'Resume' : 'Start'}
                  </Button>
                )}
                <Button
                  variant="quiet"
                  className={styles.touch}
                  onClick={resetTimer}
                  disabled={!running && !finished && !paused}
                >
                  Reset
                </Button>
              </div>
            </section>
          ) : null}

          {ingredients.length > 0 ? (
            <ul className={styles.ingredients} aria-label="Ingredients for this step">
              {ingredients.map((ing) => (
                <li key={ing.position} className={styles.ing}>
                  <span className={`t-body-cook ${styles.ingName}`}>
                    {ing.name}
                    {ing.optional ? <span className={`t-micro ${styles.optional}`}>optional</span> : null}
                  </span>
                  <QuantityCell tone="brass" className={styles.qty}>
                    {fmtAmt(amountOf(ing.position), ing.unit)}
                  </QuantityCell>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </main>

      <nav className={styles.nav} aria-label="Steps">
        <Button variant="quiet" className={styles.touch} onClick={() => goTo(idx - 1)} disabled={idx === 0}>
          Previous
        </Button>
        <Button variant={idx >= last ? 'accent' : 'primary'} className={styles.touch} onClick={next}>
          {idx >= last ? 'Finish' : 'Next'}
        </Button>
      </nav>

      <Sheet open={leaving} onClose={() => setLeaving(false)} title="Leave the cook?">
        <p className={`t-body ${page.meta}`} style={{ margin: 0 }}>
          Your step and timers are kept. Resume from the home screen.
        </p>
        <div className={page.actions} style={{ justifyContent: 'flex-end' }}>
          <Button variant="quiet" onClick={() => setLeaving(false)}>
            Stay
          </Button>
          <Button onClick={() => navigate(recipePath)}>Leave</Button>
        </div>
      </Sheet>

      <Sheet open={abandoning} onClose={() => setAbandoning(false)} title="Abandon this cook?">
        <p className={`t-body ${page.meta}`} style={{ margin: 0 }}>
          Nothing is recorded and the timers are cleared.
        </p>
        <div className={page.actions} style={{ justifyContent: 'flex-end' }}>
          <Button variant="quiet" onClick={() => setAbandoning(false)}>
            Keep cooking
          </Button>
          <Button
            onClick={() => {
              clearCookSession()
              navigate(recipePath, { replace: true })
            }}
          >
            Abandon
          </Button>
        </div>
      </Sheet>

      <WithdrawalSheet
        open={finishing}
        onClose={() => setFinishing(false)}
        recipeId={recipe.id}
        title={recipe.title}
        servings={session.servings}
      />
    </div>
  )
}
