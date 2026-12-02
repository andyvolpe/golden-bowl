import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { fmtAmt, fmtQty, ingredientStatus, scaleRecipe } from '@core/index'
import type { Gap, Ingredient, PantryItem, Recipe } from '@core/index'
import { api } from '../api/client'
import {
  Button,
  MicroLabel,
  QuantityCell,
  Row,
  Sheet,
  Stepper,
  StatusMarker,
  useToast,
} from '../components'
import { readCookSession, startCookSession, usePantry, useResource } from '../data'
import { errorMessage, words } from '../lib/labels'
import { formatTimer } from '../lib/recipeForm'
import page from './page.module.css'
import styles from './RecipeDetail.module.css'
import { RecipeEditSheet } from './RecipeEditSheet'

export function RecipeDetail() {
  const { id = '' } = useParams()
  const res = useResource(() => api.recipes.get(id), [id])
  if (res.error) {
    return (
      <>
        <h1 className={`t-display-2 ${page.title}`}>Not found</h1>
        <p className={`t-body ${page.lede}`}>{errorMessage(res.error)}</p>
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

function Detail({ recipe, refetch }: { recipe: Recipe; refetch: () => void }) {
  const navigate = useNavigate()
  const toast = useToast()
  const { items } = usePantry()
  const [servings, setServings] = useState(recipe.servings)
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [abandoning, setAbandoning] = useState(false)

  const scaled = useMemo(() => scaleRecipe(recipe, servings), [recipe, servings])
  const byId = useMemo(() => new Map<string, PantryItem>(items.map((i) => [i.id, i])), [items])
  const groups = useMemo(() => groupIngredients(recipe.ingredients), [recipe.ingredients])
  const scaledByPosition = useMemo(
    () => new Map(scaled.ingredients.map((i) => [i.position, i])),
    [scaled.ingredients],
  )

  const [gaps, setGaps] = useState<Gap[] | null>(null)
  const [gapError, setGapError] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    const t = window.setTimeout(() => {
      api.recipes
        .gaps(recipe.id, servings)
        .then((g) => {
          if (!live) return
          setGaps(g)
          setGapError(null)
        })
        .catch((e: unknown) => live && setGapError(errorMessage(e)))
    }, 250)
    return () => {
      live = false
      window.clearTimeout(t)
    }
    // Pantry changes shift the gaps too, so the item list is a dependency.
  }, [recipe.id, servings, items])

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

  const source = recipe.source
  const sourceIsUrl = source !== null && /^https?:\/\//i.test(source)
  const shownGaps = (gaps ?? []).filter(isGap)

  return (
    <>
      <header className={styles.header}>
        <h1 className={`t-display-2 ${page.title}`}>{recipe.title}</h1>
        {recipe.subtitle ? <p className={`t-lede ${page.lede}`}>{recipe.subtitle}</p> : null}
        <div className={`t-micro ${styles.micro}`}>
          <span>{words(recipe.category)}</span>
          <span>{recipe.servings} servings</span>
          {recipe.timeActive ? <span>Active {recipe.timeActive}</span> : null}
          {recipe.timeTotal ? <span>Total {recipe.timeTotal}</span> : null}
        </div>
        {recipe.tags.length > 0 ? (
          <ul className={styles.tags} aria-label="Tags">
            {recipe.tags.map((t) => (
              <li key={t} className={`t-small ${styles.tag}`}>
                {t}
              </li>
            ))}
          </ul>
        ) : null}
        {recipe.provenance || source ? (
          <p className={`t-small ${styles.provenance}`}>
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

      <div className={styles.actions}>
        <Button variant="accent" onClick={startCook}>
          Cook
        </Button>
        <Button variant="quiet" onClick={() => void copyMarkdown()}>
          Copy markdown
        </Button>
        <Button variant="quiet" onClick={() => setEditing(true)}>
          Edit
        </Button>
        <Button variant="quiet" onClick={() => setDeleting(true)}>
          Delete
        </Button>
      </div>

      <section className={page.section} aria-labelledby="ing-h">
        <div className={page.sectionHead}>
          <MicroLabel as="h2" id="ing-h">
            Ingredients
          </MicroLabel>
          <div className={styles.servings}>
            <MicroLabel as="span">Servings</MicroLabel>
            <Stepper
              value={servings}
              disableLess={servings <= 1}
              onLess={() => setServings((s) => Math.max(1, s - 1))}
              onMore={() => setServings((s) => s + 1)}
            />
          </div>
        </div>
        <div className={styles.ingredients}>
          {groups.map((g) => (
            <div key={g.group || 'main'} className={styles.group}>
              {g.group ? <MicroLabel className={styles.groupHead}>{g.group}</MicroLabel> : null}
              {g.items.map((ing) => {
                const item = ing.pantryItemId ? (byId.get(ing.pantryItemId) ?? null) : null
                const st = ingredientStatus(ing, item, servings, recipe.servings).status
                const amount = scaledByPosition.get(ing.position)?.amount ?? null
                return (
                  <Row key={ing.position} className={styles.ingRow}>
                    <span className={styles.marker}>
                      <StatusMarker status={st} />
                    </span>
                    <div className={styles.ingName}>
                      <span className="t-body">{ing.name}</span>
                      {ing.optional ? <span className={`t-micro ${page.meta}`}>optional</span> : null}
                      {ing.note ? <span className={`t-small ${page.meta}`}>{ing.note}</span> : null}
                    </div>
                    <QuantityCell>{fmtAmt(amount, ing.unit)}</QuantityCell>
                  </Row>
                )
              })}
            </div>
          ))}
        </div>
      </section>

      <section className={page.section} aria-labelledby="gaps-h">
        <div className={page.sectionHead}>
          <MicroLabel as="h2" id="gaps-h">
            Gaps
          </MicroLabel>
        </div>
        {gapError ? <p className={`t-small ${page.error} ${styles.gapNote}`}>{gapError}</p> : null}
        {gaps && shownGaps.length === 0 ? <p className={`t-body ${page.empty}`}>Nothing missing.</p> : null}
        {shownGaps.map((g) => (
          <Row key={g.ingredientPosition} className={styles.gapRow}>
            <span className="t-body">{g.ingredientName}</span>
            <StatusMarker status={g.status} />
            {g.manual ? (
              <span className={`t-micro ${page.meta}`}>manual</span>
            ) : g.shortfall !== null ? (
              <QuantityCell>{fmtQty(g.shortfall, g.unit ?? '')}</QuantityCell>
            ) : (
              <span />
            )}
          </Row>
        ))}
      </section>

      <section className={page.section} aria-labelledby="steps-h">
        <div className={page.sectionHead}>
          <MicroLabel as="h2" id="steps-h">
            Steps
          </MicroLabel>
        </div>
        <ol className={styles.steps}>
          {[...recipe.steps]
            .sort((a, b) => a.position - b.position)
            .map((s, i) => (
              <li key={s.position} className={styles.step}>
                <MicroLabel>
                  Step {i + 1}
                  {s.timerSeconds ? `, timer ${formatTimer(s.timerSeconds)}` : ''}
                </MicroLabel>
                {s.title ? <h3 className={`t-display-3 ${styles.stepTitle}`}>{s.title}</h3> : null}
                <p className={`t-body ${styles.stepBody}`}>{s.body}</p>
              </li>
            ))}
        </ol>
      </section>

      <RecipeEditSheet open={editing} recipe={recipe} onClose={() => setEditing(false)} onSaved={refetch} />

      <Sheet open={deleting} onClose={() => setDeleting(false)} title={`Delete ${recipe.title}?`}>
        <p className={`t-body ${page.meta}`} style={{ margin: 0 }}>
          Cooks you logged keep its name.
        </p>
        <DeleteActions recipe={recipe} onCancel={() => setDeleting(false)} />
      </Sheet>

      <Sheet open={abandoning} onClose={() => setAbandoning(false)} title="Abandon the cook in progress?">
        <p className={`t-body ${page.meta}`} style={{ margin: 0 }}>
          Another recipe is mid cook on this device. Abandoning it records nothing.
        </p>
        <div className={page.actions} style={{ justifyContent: 'flex-end' }}>
          <Button variant="quiet" onClick={() => setAbandoning(false)}>
            Keep
          </Button>
          <Button
            onClick={() => {
              startCookSession(recipe.id, servings)
              setAbandoning(false)
              openCook()
            }}
          >
            Abandon
          </Button>
        </div>
      </Sheet>
    </>
  )
}

function DeleteActions({ recipe, onCancel }: { recipe: Recipe; onCancel: () => void }) {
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
    <>
      {error ? (
        <p role="alert" className={`t-small ${page.error}`}>
          {error}
        </p>
      ) : null}
      <div className={page.actions} style={{ justifyContent: 'flex-end' }}>
        <Button variant="quiet" onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={() => void remove()} disabled={busy}>
          Delete
        </Button>
      </div>
    </>
  )
}
