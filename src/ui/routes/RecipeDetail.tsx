import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { fmtAmt, gaps as computeGaps, ingredientStatus, scaleRecipe } from '@core/index'
import type { Gap, Ingredient, PantryItem, Recipe, ShoppingLineInput, StockStatus } from '@core/index'
import { api, newClientId } from '../api/client'
import {
  ActionBar,
  Button,
  Icon,
  IconButton,
  MicroLabel,
  Pill,
  SectionHead,
  Sheet,
  Spacer,
  Stepper,
  useToast,
} from '../components'
import { announceShoppingChange, readCookSession, startCookSession, usePantry, useResource } from '../data'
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
        <h1 className={`t-display-2 ${page.title}`}>Not found</h1>
        <p className={`t-body ${page.lede}`}>{errorMessage(res.error)}</p>
        <Link to="/recipes" className={`t-small ${styles.back}`}>
          <Icon name="chevronLeft" size={14} />
          The library
        </Link>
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

/** A gap worth showing: something to buy, something to enter by hand, or nothing left. */
function isGap(g: Gap): boolean {
  return g.manual || (g.shortfall !== null && g.shortfall > 0) || g.status === 'out'
}

const STATUS_WORD: Record<StockStatus, string> = {
  have: 'In stock',
  low: 'Low',
  out: 'Need',
  untracked: 'Not tracked',
}

function Detail({ recipe, refetch }: { recipe: Recipe; refetch: () => void }) {
  const navigate = useNavigate()
  const toast = useToast()
  const { items, loading: pantryLoading } = usePantry()
  const [servings, setServings] = useState(recipe.servings)
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [abandoning, setAbandoning] = useState(false)
  const [withdrawing, setWithdrawing] = useState(false)
  const [adding, setAdding] = useState(false)
  // One id per visit, so reopening the withdrawal sheet after a lost response never records twice.
  const [freshClientId] = useState(() => newClientId())

  const scaled = useMemo(() => scaleRecipe(recipe, servings), [recipe, servings])
  const byId = useMemo(() => new Map<string, PantryItem>(items.map((i) => [i.id, i])), [items])
  const groups = useMemo(() => groupIngredients(recipe.ingredients), [recipe.ingredients])
  const scaledByPosition = useMemo(
    () => new Map(scaled.ingredients.map((i) => [i.position, i])),
    [scaled.ingredients],
  )
  const ingByPosition = useMemo(() => new Map(recipe.ingredients.map((i) => [i.position, i])), [recipe.ingredients])
  const steps = useMemo(() => [...recipe.steps].sort((a, b) => a.position - b.position), [recipe.steps])

  // Gaps come from core against the pantry store, so they work offline and move with every tap.
  const gaps = useMemo(
    () => (pantryLoading ? null : computeGaps(recipe, items, servings)),
    [recipe, items, servings, pantryLoading],
  )
  const shownGaps = useMemo(
    () => (gaps ?? []).filter((g) => isGap(g) && !ingByPosition.get(g.ingredientPosition)?.optional),
    [gaps, ingByPosition],
  )

  const openCook = () => navigate(`/recipes/${encodeURIComponent(recipe.id)}/cook`, { state: { servings } })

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
      toast('Copied')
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
      shownGaps.map((g) => {
        const ing = ingByPosition.get(g.ingredientPosition)
        return {
          name: g.ingredientName,
          qty: g.manual ? null : g.shortfall,
          unit: g.manual || g.unit === null ? '' : g.unit,
          note,
          pantryItemId: ing?.pantryItemId ?? null,
        }
      }),
      `${shownGaps.length} missing`,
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

  return (
    <>
      <Link to="/recipes" className={`t-small ${styles.back}`}>
        <Icon name="chevronLeft" size={14} />
        The library
      </Link>

      <header className={styles.header}>
        <span className={`t-micro ${styles.eyebrow}`}>{words(recipe.category)}</span>
        <h1 className={`t-display-1 ${styles.title}`}>{recipe.title}</h1>
        {recipe.subtitle ? <p className={`t-lede ${styles.lede}`}>{recipe.subtitle}</p> : null}
        {recipe.provenance || source ? (
          <p className={styles.provenance}>
            {recipe.provenance}
            {recipe.provenance && source ? ' ' : null}
            {source ? (
              sourceIsUrl ? (
                <a href={source} target="_blank" rel="noopener noreferrer" className={styles.link}>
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
          <dt className="t-micro">Serves</dt>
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
            <dt className="t-micro">Hands on</dt>
            <dd className={styles.value}>{recipe.timeActive}</dd>
          </div>
        ) : null}
        {recipe.timeTotal ? (
          <div className={styles.cell}>
            <dt className="t-micro">Total</dt>
            <dd className={styles.value}>{recipe.timeTotal}</dd>
          </div>
        ) : null}
        <div className={styles.cell}>
          <dt className="t-micro">Pantry</dt>
          <dd className={styles.value}>
            {gaps === null ? (
              <Pill>Checking</Pill>
            ) : shownGaps.length === 0 ? (
              <Pill tone="sage">All here</Pill>
            ) : (
              <Pill tone={shownGaps.length <= 3 ? 'amber' : 'clay'}>Missing {shownGaps.length}</Pill>
            )}
          </dd>
        </div>
      </dl>

      <div className={styles.columns}>
        <section aria-labelledby="ing-h" className={styles.ingredients}>
          <SectionHead id="ing-h" note={servings !== recipe.servings ? `scaled ${trimNumber(ratio)}x` : undefined}>
            Ingredients
          </SectionHead>
          {groups.map((g) => (
            <div key={g.group || 'main'} className={styles.group}>
              {g.group ? <MicroLabel className={styles.groupHead}>{g.group}</MicroLabel> : null}
              <ul className={styles.ingList}>
                {g.items.map((ing) => {
                  const item = ing.pantryItemId ? (byId.get(ing.pantryItemId) ?? null) : null
                  const st = ingredientStatus(ing, item, servings, recipe.servings).status
                  const amount = scaledByPosition.get(ing.position)?.amount ?? null
                  return (
                    <li key={ing.position} className={styles.ing}>
                      <span className={`${styles.dot} ${styles[st]}`} aria-hidden="true" />
                      <span className={`t-quantity ${styles.amount}`}>{fmtAmt(amount, ing.unit)}</span>
                      <div className={styles.ingText}>
                        <span className={styles.ingName}>
                          {ing.name}
                          {st === 'low' || st === 'out' ? (
                            <span className={`t-micro ${styles.tiny} ${styles[`tiny_${st}`]}`}>
                              {st === 'out' ? 'need' : 'low'}
                            </span>
                          ) : null}
                          {ing.optional ? <span className={`t-micro ${styles.tiny}`}>optional</span> : null}
                          <span className="sr-only">{`, ${STATUS_WORD[st]}`}</span>
                        </span>
                        {ing.note ? <span className={styles.ingNote}>{ing.note}</span> : null}
                      </div>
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
                <span className={`t-quantity ${styles.stepNum}`} aria-hidden="true">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <div className={styles.stepText}>
                  <span className="sr-only">Step {i + 1}. </span>
                  {s.title ? <h3 className={styles.stepTitle}>{s.title}</h3> : null}
                  <p className={styles.stepBody}>{s.body}</p>
                  {s.timerSeconds ? (
                    <span className={styles.timerPill}>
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
              <MicroLabel as="h2" id="notes-h" className={styles.notesHead}>
                Notes
              </MicroLabel>
              <p className={styles.notesBody}>{recipe.notes}</p>
            </aside>
          ) : null}
        </section>
      </div>

      <ActionBar>
        <Button variant="primary" onClick={startCook}>
          <Icon name="flame" />
          Cook this
        </Button>
        <Button variant="quiet" onClick={addMissing} disabled={adding || shownGaps.length === 0}>
          Add {shownGaps.length} missing to list
        </Button>
        <Button variant="quiet" onClick={addEvery} disabled={adding}>
          Add every ingredient
        </Button>
        <Spacer />
        <Button variant="quiet" bare onClick={() => setWithdrawing(true)}>
          Cooked it already
        </Button>
        <IconButton aria-label="Copy as markdown" onClick={() => void copyMarkdown()}>
          <Icon name="copy" />
        </IconButton>
        <IconButton aria-label="Edit recipe" onClick={() => setEditing(true)}>
          <Icon name="edit" />
        </IconButton>
        <IconButton aria-label="Delete recipe" onClick={() => setDeleting(true)}>
          <Icon name="trash" />
        </IconButton>
      </ActionBar>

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
      navigate('/recipes')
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
        <p role="alert" className={`t-small ${page.error}`}>
          {error}
        </p>
      ) : (
        <span />
      )}
    </Sheet>
  )
}
