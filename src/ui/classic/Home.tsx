import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { readiness, status as stockStatus } from '@core/index'
import type { Gap, PantryItem } from '@core/index'
import { api } from '../api/client'
import type { RecipeSummary } from '../api/client'
import {
  Button,
  EmptyState,
  Icon,
  IconButton,
  MicroLabel,
  RecipeRow,
  Row,
  RowControl,
  RowLink,
  SectionHead,
  Sheet,
  Spacer,
  StatusMarker,
  readinessMarker,
  recipeMeta,
  useToast,
} from '../components'
import {
  announceShoppingChange,
  clearCookSession,
  setTonight,
  startCookSession,
  useCookSession,
  usePantry,
  useResource,
  useTonight,
} from '../data'
import type { StoredCookSession } from '../data'
import { cx } from '../lib/cx'
import { errorMessage, quantityText } from '../lib/labels'
import { fmtClock, useNow } from '../lib/timers'
import page from './page.module.css'
import styles from './Home.module.css'

const DATE = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long' })

/** Fewest short lines first, then unknowns, then by title. */
function rank(a: RecipeSummary, b: RecipeSummary): number {
  const ra = readiness(a.gaps ?? [])
  const rb = readiness(b.gaps ?? [])
  const order = { ready: 0, unknown: 1, short: 2 }
  if (order[ra.state] !== order[rb.state]) return order[ra.state] - order[rb.state]
  if (ra.short.length !== rb.short.length) return ra.short.length - rb.short.length
  return a.title.localeCompare(b.title)
}

/** The first screen: the date, tonight's dish and whether it is possible, then what is ready and what is low. */
export function Home() {
  const recipes = useResource(() => api.recipes.list({ readiness: true }), [])
  const session = useCookSession()
  const tonightId = useTonight()
  const { items } = usePantry()

  const ranked = [...(recipes.data ?? [])].sort(rank)
  const anyReady = ranked.some((r) => r.gaps && readiness(r.gaps).state === 'ready')
  // What can be cooked now, or, when nothing can, the few that are closest.
  const ready = (anyReady ? ranked.filter((r) => r.gaps && readiness(r.gaps).state !== 'short') : ranked).slice(0, 5)
  const tonight = tonightId ? (recipes.data ?? []).find((r) => r.id === tonightId) ?? null : null
  const suggestion = ranked.find((r) => r.gaps && readiness(r.gaps).state === 'ready') ?? ranked[0] ?? null

  const low = items
    .filter((i) => !i.archivedAt && stockStatus(i) !== 'have')
    .sort((a, b) => (stockStatus(a) === stockStatus(b) ? a.name.localeCompare(b.name) : stockStatus(a) === 'out' ? -1 : 1))

  return (
    <div className={styles.home}>
      <header className={styles.date}>
        <MicroLabel as="p">Tonight</MicroLabel>
        <h1 className={cx('t-date', styles.dateLine)}>{DATE.format(new Date())}</h1>
      </header>

      {session ? (
        <ResumePanel session={session} />
      ) : recipes.error ? (
        <p className={cx('t-small', page.error)}>{errorMessage(recipes.error)}</p>
      ) : recipes.loading ? (
        <div className={cx(styles.panel, styles.panelQuiet)} aria-busy="true" />
      ) : (recipes.data ?? []).length === 0 ? (
        <EmptyState
          title="Nothing in the library yet."
          action={
            <Button onClick={() => (window.location.href = '/classic/recipes')}>
              <Icon name="plus" />
              Add a recipe
            </Button>
          }
        >
          Add one by hand, or ask Claude to add one over MCP.
        </EmptyState>
      ) : tonight ? (
        <TonightPanel recipe={tonight} chosen />
      ) : suggestion ? (
        <TonightPanel recipe={suggestion} chosen={false} />
      ) : null}

      {ready.length > 0 ? (
        <section className={page.section} aria-labelledby="ready-h">
          <SectionHead id="ready-h" note={<Link to="/classic/recipes">All recipes</Link>}>
            {anyReady ? 'Ready to cook' : 'Closest to ready'}
          </SectionHead>
          <ul>
            {ready.map((r) => (
              <li key={r.id}>
                <RecipeRow recipe={r} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {low.length > 0 ? (
        <section className={page.section} aria-labelledby="low-h">
          <SectionHead id="low-h" note={<Link to="/classic/pantry">See pantry</Link>}>
            Running low
          </SectionHead>
          <ul>
            {low.slice(0, 6).map((i) => (
              <LowRow key={i.id} item={i} />
            ))}
          </ul>
          {low.length > 6 ? (
            <p className={cx('t-small', styles.more)}>
              <Link to="/classic/pantry">{low.length - 6} more in the pantry</Link>
            </p>
          ) : null}
        </section>
      ) : null}
    </div>
  )
}

/** The pantry item's name when there is one; a recipe line like "garlic, minced" otherwise loses its note. */
const gapName = (g: Gap) => (g.itemName ?? g.ingredientName.split(',')[0] ?? g.ingredientName).toLowerCase()

/** Tonight's dish, whether it is possible, and the one button. */
function TonightPanel({ recipe, chosen }: { recipe: RecipeSummary; chosen: boolean }) {
  const navigate = useNavigate()
  const r = readiness(recipe.gaps ?? [])
  const marker = readinessMarker(recipe.gaps)
  let line = 'Checking the pantry'
  if (r.state === 'ready') line = 'Everything on hand'
  else if (r.state === 'short') {
    const names = r.short.slice(0, 2).map((g) => gapName(g))
    line = `Short ${r.short.length === 1 ? '' : `${r.short.length}, `}${names.join(', ')}${r.short.length > 2 ? ' and more' : ''}`
  } else if (r.state === 'unknown') line = `Can’t tell, ${r.unknown[0] ? gapName(r.unknown[0]) : 'something'} needs a look`

  const start = () => {
    startCookSession(recipe.id, recipe.servings)
    navigate(`/classic/recipes/${encodeURIComponent(recipe.id)}/cook`)
  }

  return (
    <section className={styles.panel} aria-label="Tonight">
      <MicroLabel as="p" className={styles.panelLabel}>
        {chosen ? 'Planned' : 'Suggested'}
      </MicroLabel>
      <Link to={`/classic/recipes/${encodeURIComponent(recipe.id)}`} className={cx('t-h2', styles.panelTitle)}>
        {recipe.title}
      </Link>
      <p className={cx('t-small', styles.panelMeta)}>{recipeMeta(recipe)}</p>
      {marker ? <StatusMarker status={marker.status} word={line} className={styles.panelStatus} /> : null}
      <div className={styles.panelActions}>
        <Button size="lg" onClick={start}>
          <Icon name="flame" />
          Start cooking
        </Button>
        {chosen ? (
          <Button variant="bare" onClick={() => setTonight(null)}>
            Change
          </Button>
        ) : (
          <Button variant="bare" onClick={() => navigate('/classic/recipes')}>
            Choose another
          </Button>
        )}
      </div>
    </section>
  )
}

/** A cook in progress replaces the tonight panel. */
function ResumePanel({ session }: { session: StoredCookSession }) {
  const navigate = useNavigate()
  const recipe = useResource(() => api.recipes.get(session.recipeId), [session.recipeId])
  const [confirming, setConfirming] = useState(false)
  const anyRunning = Object.values(session.timerTargets).some((t) => t !== null)
  const now = useNow(anyRunning)
  const soonest = Object.values(session.timerTargets)
    .filter((t): t is number => t !== null)
    .map((t) => Math.max(0, t - now))
    .sort((a, b) => a - b)[0]
  const total = recipe.data?.steps.length
  const step = total ? Math.min(session.stepIndex + 1, total) : session.stepIndex + 1

  return (
    <section className={cx(styles.panel, styles.panelLive)} aria-label="Cooking now">
      <MicroLabel as="p" className={styles.panelLabel}>
        Cooking now
      </MicroLabel>
      <p className={cx('t-h2', styles.panelTitle)}>{recipe.data?.title ?? session.recipeId}</p>
      <p className={cx('t-small', styles.panelMeta)}>
        Step {step}
        {total ? ` of ${total}` : ''}
        {soonest !== undefined ? (
          <>
            {'  ·  '}
            <span className="t-num">{fmtClock(soonest)}</span> on the timer
          </>
        ) : null}
      </p>
      <div className={styles.panelActions}>
        <Button size="lg" onClick={() => navigate(`/classic/recipes/${encodeURIComponent(session.recipeId)}/cook`)}>
          Resume
        </Button>
        <Button variant="bare" onClick={() => setConfirming(true)}>
          Abandon
        </Button>
      </div>
      <Sheet
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Abandon this cook?"
        lede="Nothing is recorded and the timers are cleared."
        foot={
          <>
            <Button variant="quiet" onClick={() => setConfirming(false)}>
              Keep
            </Button>
            <Spacer />
            <Button
              onClick={() => {
                clearCookSession()
                setConfirming(false)
              }}
            >
              Abandon
            </Button>
          </>
        }
      >
        <span />
      </Sheet>
    </section>
  )
}

function LowRow({ item }: { item: PantryItem }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const st = stockStatus(item)
  const add = async () => {
    setBusy(true)
    try {
      await api.shopping.add([{ name: item.name, unit: item.unit, pantryItemId: item.id, note: st === 'out' ? 'Out' : 'Running low' }])
      announceShoppingChange()
      toast(`${item.name} added to the list`)
    } catch (e) {
      toast(errorMessage(e), 'clay')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Row className={styles.lowRow}>
      <RowLink to={`/classic/pantry/${encodeURIComponent(item.id)}`} className={styles.lowName}>
        {item.name}
      </RowLink>
      <span className={cx('t-num', 't-small', styles.lowQty)}>{quantityText(item)}</span>
      <StatusMarker status={st} />
      <RowControl>
        <IconButton aria-label={`Add ${item.name} to the list`} onClick={add} disabled={busy}>
          <Icon name="cart" size={17} />
        </IconButton>
      </RowControl>
    </Row>
  )
}
