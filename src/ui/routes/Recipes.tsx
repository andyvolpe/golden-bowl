import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { gaps as computeGaps } from '@core/index'
import type { Gap, PantryItem, Recipe, RecipeCategory } from '@core/index'
import { api } from '../api/client'
import type { RecipeSummary } from '../api/client'
import {
  Button,
  Chip,
  ChipRow,
  EmptyState,
  Icon,
  PageHead,
  Pill,
  Row,
  RowLink,
  SearchField,
  Toolbar,
} from '../components'
import { usePantry, useResource } from '../data'
import { errorMessage, words } from '../lib/labels'
import page from './page.module.css'
import styles from './Recipes.module.css'
import { RecipeEditSheet } from './RecipeEditSheet'

/** Fixed display order for category chips. */
const CATEGORY_ORDER: RecipeCategory[] = ['dinner', 'breakfast', 'kids-lunch', 'snack', 'baking', 'dessert', 'basics']

/** A gap worth counting: something to buy, something to enter by hand, or nothing left. */
function isGap(g: Gap): boolean {
  return g.manual || (g.shortfall !== null && g.shortfall > 0) || g.status === 'out'
}

/** Non optional ingredients the pantry cannot cover, from core against the live pantry. */
function missingCount(recipe: Recipe, items: PantryItem[]): number {
  const optional = new Set(recipe.ingredients.filter((i) => i.optional).map((i) => i.position))
  return computeGaps(recipe, items, recipe.servings).filter((g) => isGap(g) && !optional.has(g.ingredientPosition)).length
}

export function Recipes() {
  const recipes = useResource(() => api.recipes.list(), [])
  // Readiness needs ingredients, which the summaries leave out, so fetch each recipe once.
  const details = useResource(async () => {
    const list = await api.recipes.list()
    return Promise.all(list.map((r) => api.recipes.get(r.id)))
  }, [])
  const { items, loading: pantryLoading } = usePantry()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | 'ready' | RecipeCategory>('all')
  const [creating, setCreating] = useState(false)

  const all = recipes.data ?? []
  const missing = useMemo(() => {
    const out = new Map<string, number>()
    if (pantryLoading || !details.data) return out
    for (const r of details.data) out.set(r.id, missingCount(r, items))
    return out
  }, [details.data, items, pantryLoading])

  const q = query.trim().toLowerCase()
  const matchesQuery = (r: RecipeSummary) =>
    q === '' || r.title.toLowerCase().includes(q) || r.tags.some((t) => t.toLowerCase().includes(q))
  const searched = all.filter(matchesQuery)
  const readyCount = searched.filter((r) => missing.get(r.id) === 0).length
  const categories = CATEGORY_ORDER.map((c) => ({ category: c, count: searched.filter((r) => r.category === c).length })).filter(
    (c) => c.count > 0,
  )
  const visible = searched
    .filter((r) => (filter === 'all' ? true : filter === 'ready' ? missing.get(r.id) === 0 : r.category === filter))
    .sort((a, b) => a.title.localeCompare(b.title))

  const totalReady = all.filter((r) => missing.get(r.id) === 0).length
  const lede =
    all.length === 0
      ? 'Nothing here yet.'
      : `${all.length} ${all.length === 1 ? 'recipe' : 'recipes'}.${missing.size > 0 ? ` ${totalReady} you can cook tonight.` : ''}`

  return (
    <>
      <PageHead title="The library" lede={lede} />

      {all.length > 0 ? (
        <Toolbar>
          <ChipRow>
            <Chip selected={filter === 'all'} count={searched.length} onClick={() => setFilter('all')}>
              All
            </Chip>
            <Chip tone="brass" selected={filter === 'ready'} count={readyCount} onClick={() => setFilter('ready')}>
              Ready to cook
            </Chip>
            {categories.map((c) => (
              <Chip key={c.category} selected={filter === c.category} count={c.count} onClick={() => setFilter(c.category)}>
                {words(c.category)}
              </Chip>
            ))}
          </ChipRow>
          <SearchField
            label="Search recipes"
            placeholder="Search by title or tag"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className={styles.search}
          />
        </Toolbar>
      ) : null}

      {recipes.error ? <p className={`t-small ${page.error} ${styles.state}`}>{errorMessage(recipes.error)}</p> : null}

      {!recipes.loading && !recipes.error && all.length === 0 ? (
        <EmptyState
          title="No recipes yet"
          action={
            <Button onClick={() => setCreating(true)}>
              <Icon name="plus" />
              New recipe
            </Button>
          }
        >
          Ask Claude to add one, or write the first yourself.
        </EmptyState>
      ) : null}

      {all.length > 0 && visible.length === 0 ? (
        <EmptyState
          title="No recipes match"
          action={
            <Button
              variant="quiet"
              onClick={() => {
                setQuery('')
                setFilter('all')
              }}
            >
              Clear the filter
            </Button>
          }
        >
          Nothing in the library fits that search. Try fewer words.
        </EmptyState>
      ) : null}

      {visible.length > 0 ? (
        <ul className={styles.list} aria-label="Recipes">
          {visible.map((r) => (
            <li key={r.id}>
              <RecipeRow recipe={r} missing={missing.get(r.id)} />
            </li>
          ))}
        </ul>
      ) : null}

      <RecipeEditSheet open={creating} recipe={null} onClose={() => setCreating(false)} onSaved={(r) => {
          recipes.refetch()
          navigate(`/recipes/${encodeURIComponent(r.id)}`)
        }} />
    </>
  )
}

function RecipeRow({ recipe, missing }: { recipe: RecipeSummary; missing: number | undefined }) {
  return (
    <Row className={styles.row}>
      <div className={styles.nameCell}>
        <RowLink to={`/recipes/${encodeURIComponent(recipe.id)}`} className={styles.title}>
          {recipe.title}
        </RowLink>
        {recipe.subtitle ? <span className={styles.subtitle}>{recipe.subtitle}</span> : null}
        <span className={styles.tagline}>
          <span className="t-micro">{words(recipe.category)}</span>
          {recipe.timeTotal ? <span className={styles.time}>{recipe.timeTotal}</span> : null}
        </span>
      </div>
      <div className={styles.facts}>
        {missing === undefined ? null : missing === 0 ? (
          <Pill tone="sage">Ready to cook</Pill>
        ) : (
          <Pill tone={missing <= 3 ? 'amber' : 'clay'}>Missing {missing}</Pill>
        )}
        <span className={styles.serves}>Serves {recipe.servings}</span>
      </div>
    </Row>
  )
}
