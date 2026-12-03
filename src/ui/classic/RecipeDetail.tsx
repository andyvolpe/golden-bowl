import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { fmtAmt, gaps as computeGaps, ingredientStatus, readiness, scaleRecipe } from '@core/index'
import type { Ingredient, PantryItem, Recipe, ShoppingLineInput, StockStatus } from '@core/index'
import { api, newClientId } from '../api/client'
import {
  ActionBar,
  Button,
  Icon,
  IconButton,
  MicroLabel,
  PageHead,
  SectionHead,
  Sheet,
  Spacer,
  StatusMarker,
  Stepper,
  useToast,
} from '../components'
import { announceShoppingChange, readCookSession, setTonight, startCookSession, usePantry, useResource, useTonight } from '../data'
import { cx } from '../lib/cx'
import { errorMessage, trimNumber, words } from '../lib/labels'
import { formatTimer } from '../lib/recipeForm'
import page from './page.module.css'
import styles from './RecipeDetail.module.css'
import { RecipeEditSheet } from './RecipeEditSheet'
import { WithdrawalSheet } from './WithdrawalSheet'

export function RecipeDetail() {
  const { id = '' } = useParams()
  const res = useResource(() => api.recipes.get(id), [id])
  if (res.error) {
    return (
      <>
        <Link to="/classic/recipes" className={page.back}>
          <Icon name="chevronLeft" size={14} />
          Recipes
        </Link>
        <PageHead title="Not found" lede={errorMessage(res.error)} />
      </>
    )
  }
  if (!res.data) return null
  return <Detail key={res.data.id} recipe={res.data} refetch={res.refetch} />
}

function groupIngredients(ings: Ingredient[]): { group: string; items: Ingredient[] }[] {
  const out: { group: string; items: Ingredient[] }[] = []
  for (const ing of [...ings].sort((a, b) => a.position - b.position)) {
    let g = out.find((x) => x.group === ing.group)
    if (!g) {
      g = { group: ing.group, items: [] }
      out.push(g)
    }
    g.items.push(ing)
  }
  return out
}

const STATUS_WORD: Record<StockStatus, string> = { have: 'in stock', low: 'low', out: 'out', untracked: 'not tracked' }

function Detail({ recipe, refetch }: { recipe: Recipe; refetch: () => void }) {
  const navigate = useNavigate()
  const toast = useToast()
  const { items, loading: pantryLoading } = usePantry()
  const tonightId = useTonight()
  const [servings, setServings] = useState(recipe.servings)
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [abandoning, setAbandoning] = useState(false)
  const [withdrawing, setWithdrawing] = useState(false)
  const [more, setMore] = useState(false)
  const [adding, setAdding] = useState(false)
  // One id per visit, so reopening the withdrawal sheet after a lost response never records twice.
  const [freshClientId] = useState(() => newClientId())

  const scaled = useMemo(() => scaleRecipe(recipe, servings), [recipe, servings])
  const byId = useMemo(() => new Map<string, PantryItem>(items.map((i) => [i.id, i])), [items])
  const groups = useMemo(() => groupIngredients(recipe.ingredients), [recipe.ingredients])
  const scaledByPosition = useMemo(() => new Map(scaled.ingredients.map((i) => [i.position, i])), [scaled.ingredients])
  const ingByPosition = useMemo(() => new Map(recipe.ingredients.map((i) => [i.position, i])), [recipe.ingredients])
  const steps = useMemo(() => [...recipe.steps].sort((a, b) => a.position - b.position), [recipe.steps])

  // Gaps come from core against the pantry store, so they work offline and move with every tap.
  const gaps = useMemo(() => (pantryLoading ? null : computeGaps(recipe, items, servings)), [recipe, items, servings, pantryLoading])
  const ready = gaps ? readiness(gaps) : null
  const shortLines = ready ? [...ready.short, ...ready.unknown] : []

  const openCook = () => navigate(`/classic/recipes/${encodeURIComponent(recipe.id)}/cook`, { state: { servings } })

  function startCook() {
    const current = readCookSession()
    if (current && current.recipeId !== recipe.id) {
      setAbandoning(true)
      return
    }
    if (!current) startCookSession(recipe.id, servings)
    openCook()
  }

  async function copyMarkdown() {
    try {
      const md = await api.recipes.markdown(recipe.id)
      await navigator.clipboard.writeText(md)
      toast('Copied as text')
    } catch (e) {
      toast(`Could not copy. ${errorMessage(e)}`, 'clay')
    }
  }

  async function addToList(lines: ShoppingLineInput[], what: string) {
    if (adding || lines.length === 0) return
    setAdding(true)
    try {
      await api.shopping.add(lines)
      announceShoppingChange()
      toast(`Added ${what} to the list`)
    } catch (e) {
      toast(`Could not add to the list. ${errorMessage(e)}`, 'clay')
    } finally {
      setAdding(false)
    }
  }

  const note = `For ${recipe.title}`
  const addMissing = () =>
    void addToList(
      shortLines.map((g) => {
        const ing = ingByPosition.get(g.ingredientPosition)
        return {
          name: g.itemName ?? g.ingredientName,
          qty: g.manual ? null : g.shortfall,
          unit: g.manual || g.unit === null ? '' : g.unit,
          note,
          pantryItemId: ing?.pantryItemId ?? null,
        }
      }),
      `${shortLines.length} missing`,
    )
  const addEvery = () =>
    void addToList(
      [...recipe.ingredients]
        .sort((a, b) => a.position - b.position)
        .map((ing) => ({
          name: ing.name,
          qty: scaledByPosition.get(ing.position)?.amount ?? null,
          unit: ing.unit,
          note,
          pantryItemId: ing.pantryItemId,
        })),
      `${recipe.ingredients.length} ingredients`,
    )

  const source = recipe.source
  const sourceIsUrl = source !== null && /^https?:\/\//i.test(source)
  const ratio = servings / recipe.servings
  const withdrawClientId = (() => {
    const s = readCookSession()
    return s && s.recipeId === recipe.id ? s.clientId : freshClientId
  })()
  const isTonight = tonightId === recipe.id

  return (
    <>
      <Link to="/classic/recipes" className={page.back}>
        <Icon name="chevronLeft" size={14} />
        Recipes
      </Link>

      <header className={styles.head}>
        <MicroLabel as="p">{words(recipe.category)}</MicroLabel>
        <h1 className={cx('t-h1', styles.title)}>{recipe.title}</h1>
        {recipe.subtitle ? <p className={cx('t-lede', styles.lede)}>{recipe.subtitle}</p> : null}
        {recipe.provenance || source ? (
          <p className={styles.provenance}>
            {recipe.provenance}
            {recipe.provenance && source ? ' ' : null}
            {source ? (
              sourceIsUrl ? (
                <a href={source} target="_blank" rel="noopener noreferrer" className={styles.sourceLink}>
                  {source}
                </a>
              ) : (
                <span>{source}</span>
              )
            ) : null}
          </p>
        ) : null}
      </header>

      <dl className={styles.meta}>
        <div className={styles.cell}>
          <dt className="t-caps">Serves</dt>
          <dd>
            <Stepper
              itemName="servings"
              value={servings}
              disableLess={servings <= 1}
              onLess={() => setServings((s) => Math.max(1, s - 1))}
              onMore={() => setServings((s) => s + 1)}
            />
          </dd>
        </div>
        {recipe.timeActive ? (
          <div className={styles.cell}>
            <dt className="t-caps">Hands on</dt>
            <dd className={styles.value}>{recipe.timeActive}</dd>
          </div>
        ) : null}
        {recipe.timeTotal ? (
          <div className={styles.cell}>
            <dt className="t-caps">Total</dt>
            <dd className={styles.value}>{recipe.timeTotal}</dd>
          </div>
        ) : null}
        <div className={styles.cell}>
          <dt className="t-caps">Pantry</dt>
          <dd className={styles.value}>
            {ready === null ? (
              <span className={page.muted}>Checking</span>
            ) : ready.state === 'ready' ? (
              <StatusMarker status="have" word="All here" />
            ) : ready.state === 'short' ? (
              <StatusMarker status={ready.short.some((g) => g.status === 'out') ? 'out' : 'low'} word={`Short ${ready.short.length}`} />
            ) : (
              <StatusMarker status="unknown" word="Can’t tell" />
            )}
          </dd>
        </div>
      </dl>

      <div className={styles.columns}>
        <section aria-labelledby="ing-h" className={styles.ingredients}>
          <SectionHead
            id="ing-h"
            note={
              <span className={styles.ingNote}>
                {servings !== recipe.servings ? <span>scaled {trimNumber(ratio)}x</span> : null}
                {shortLines.length > 0 ? (
                  <Button variant="bare" size="sm" onClick={addMissing} disabled={adding}>
                    <Icon name="cart" size={14} />
                    Add {shortLines.length} missing to list
                  </Button>
                ) : null}
              </span>
            }
          >
            Ingredients
          </SectionHead>
          {groups.map((g) => (
            <div key={g.group || 'main'} className={styles.group}>
              {g.group ? <MicroLabel as="h3" className={styles.groupHead}>{g.group}</MicroLabel> : null}
              <ul>
                {g.items.map((ing) => {
                  const item = ing.pantryItemId ? (byId.get(ing.pantryItemId) ?? null) : null
                  const st = ingredientStatus(ing, item, servings, recipe.servings).status
                  const amount = scaledByPosition.get(ing.position)?.amount ?? null
                  const flag = st === 'out' || st === 'low'
                  return (
                    <li key={ing.position} className={styles.ing}>
                      <span className={cx('t-num', styles.amount)}>{fmtAmt(amount, ing.unit)}</span>
                      <span className={styles.ingText}>
                        <span className={styles.ingName}>
                          {ing.name}
                          {ing.optional ? <span className={styles.tag}>optional</span> : null}
                          <span className="sr-only">{`, ${STATUS_WORD[st]}`}</span>
                        </span>
                        {ing.note ? <span className={styles.ingNote}>{ing.note}</span> : null}
                      </span>
                      {flag ? <StatusMarker status={st} className={styles.ingStatus} /> : null}
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </section>

        <section aria-labelledby="steps-h" className={styles.method}>
          <SectionHead id="steps-h" note={`${steps.length} ${steps.length === 1 ? 'step' : 'steps'}`}>
            Method
          </SectionHead>
          <ol className={styles.steps}>
            {steps.map((s, i) => (
              <li key={s.position} className={styles.step}>
                <span className={cx('t-num', styles.stepNum)} aria-hidden="true">
                  {i + 1}
                </span>
                <div className={styles.stepText}>
                  <span className="sr-only">Step {i + 1}. </span>
                  {s.title ? <h3 className={styles.stepTitle}>{s.title}</h3> : null}
                  <p className={styles.stepBody}>{s.body}</p>
                  {s.timerSeconds ? (
                    <span className={cx('t-small', styles.timer)}>
                      <Icon name="clock" size={13} />
                      {formatTimer(s.timerSeconds)}
                    </span>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
          {recipe.notes ? (
            <aside className={styles.notes} aria-labelledby="notes-h">
              <MicroLabel as="h2" id="notes-h">
                Notes
              </MicroLabel>
              <p className={styles.notesBody}>{recipe.notes}</p>
            </aside>
          ) : null}
        </section>
      </div>

      <ActionBar>
        <Button onClick={startCook}>
          <Icon name="flame" />
          Cook this
        </Button>
        <Button
          variant="quiet"
          onClick={() => {
            setTonight(isTonight ? null : recipe.id)
            toast(isTonight ? 'Taken off tonight' : 'Planned for tonight')
          }}
        >
          {isTonight ? 'Planned for tonight' : 'Plan for tonight'}
        </Button>
        <Spacer />
        <IconButton aria-label="More" onClick={() => setMore(true)}>
          <Icon name="dots" size={18} />
        </IconButton>
      </ActionBar>

      <Sheet open={more} onClose={() => setMore(false)} title={recipe.title}>
        <ul className={styles.menu}>
          <li>
            <button type="button" className={styles.menuItem} onClick={() => { setMore(false); setWithdrawing(true) }}>
              <Icon name="check" size={16} />
              <span>
                Cooked it already
                <span className={styles.menuHint}>Log the cook and withdraw from the pantry</span>
              </span>
            </button>
          </li>
          {shortLines.length > 0 ? (
            <li>
              <button type="button" className={styles.menuItem} onClick={() => { setMore(false); void addMissing() }} disabled={adding}>
                <Icon name="cart" size={16} />
                <span>Add {shortLines.length} missing to the list</span>
              </button>
            </li>
          ) : null}
          <li>
            <button type="button" className={styles.menuItem} onClick={() => { setMore(false); void addEvery() }}>
              <Icon name="cart" size={16} />
              <span>Add every ingredient to the list</span>
            </button>
          </li>
          <li>
            <button type="button" className={styles.menuItem} onClick={() => { setMore(false); setEditing(true) }}>
              <Icon name="edit" size={16} />
              <span>Edit</span>
            </button>
          </li>
          <li>
            <button type="button" className={styles.menuItem} onClick={() => { setMore(false); void copyMarkdown() }}>
              <Icon name="copy" size={16} />
              <span>Copy as text</span>
            </button>
          </li>
          <li>
            <button type="button" className={cx(styles.menuItem, styles.menuDanger)} onClick={() => { setMore(false); setDeleting(true) }}>
              <Icon name="trash" size={16} />
              <span>Delete</span>
            </button>
          </li>
        </ul>
      </Sheet>

      <RecipeEditSheet open={editing} recipe={recipe} onClose={() => setEditing(false)} onSaved={refetch} />
      <DeleteSheet recipe={recipe} open={deleting} onClose={() => setDeleting(false)} />

      <Sheet
        open={abandoning}
        onClose={() => setAbandoning(false)}
        title="Abandon the cook in progress?"
        lede="Another recipe is mid cook on this device. Abandoning it records nothing."
        foot={
          <>
            <Button variant="quiet" onClick={() => setAbandoning(false)}>
              Keep
            </Button>
            <Spacer />
            <Button
              onClick={() => {
                startCookSession(recipe.id, servings)
                setAbandoning(false)
                openCook()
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
        open={withdrawing}
        onClose={() => setWithdrawing(false)}
        recipeId={recipe.id}
        title={recipe.title}
        servings={servings}
        clientId={withdrawClientId}
      />
    </>
  )
}

function DeleteSheet({ recipe, open, onClose }: { recipe: Recipe; open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function remove() {
    setBusy(true)
    setError(null)
    try {
      await api.recipes.delete(recipe.id)
      toast(`Deleted ${recipe.title}`)
      navigate('/classic/recipes')
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Delete ${recipe.title}?`}
      lede="Cooks you logged keep its name."
      foot={
        <>
          <Button variant="quiet" onClick={onClose}>
            Cancel
          </Button>
          <Spacer />
          <Button onClick={() => void remove()} disabled={busy}>
            Delete
          </Button>
        </>
      }
    >
      {error ? (
        <p role="alert" className={cx('t-small', page.error)}>
          {error}
        </p>
      ) : (
        <span />
      )}
    </Sheet>
  )
}
