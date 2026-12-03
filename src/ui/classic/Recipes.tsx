import { useState } from 'react'
import { useNavigate } from 'react-router'
import { readiness } from '@core/index'
import type { RecipeCategory } from '@core/index'
import { api } from '../api/client'
import type { RecipeSummary } from '../api/client'
import {
  Button,
  Chip,
  ChipRow,
  EmptyState,
  Icon,
  IconButton,
  PageHead,
  RecipeRow,
  SearchField,
  Toolbar,
} from '../components'
import { useResource } from '../data'
import { cx } from '../lib/cx'
import { errorMessage, words } from '../lib/labels'
import page from './page.module.css'
import { RecipeEditSheet } from './RecipeEditSheet'

const CATEGORY_ORDER: RecipeCategory[] = ['dinner', 'breakfast', 'kids-lunch', 'snack', 'baking', 'dessert', 'basics']

const isReady = (r: RecipeSummary) => r.gaps !== undefined && readiness(r.gaps).state === 'ready'

/** The library: a search, a chip row, and ruled rows with a readiness word. No images. */
export function Recipes() {
  const recipes = useResource(() => api.recipes.list({ readiness: true }), [])
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | 'ready' | RecipeCategory>('all')
  const [creating, setCreating] = useState(false)

  const all = recipes.data ?? []
  const q = query.trim().toLowerCase()
  const searched = all.filter(
    (r) => q === '' || r.title.toLowerCase().includes(q) || r.tags.some((t) => t.toLowerCase().includes(q)),
  )
  const categories = CATEGORY_ORDER.map((c) => ({ category: c, count: searched.filter((r) => r.category === c).length })).filter(
    (c) => c.count > 0,
  )
  const visible = searched
    .filter((r) => (filter === 'all' ? true : filter === 'ready' ? isReady(r) : r.category === filter))
    .sort((a, b) => a.title.localeCompare(b.title))

  const readyCount = searched.filter(isReady).length
  const lede = all.length === 0 ? undefined : `${all.length} ${all.length === 1 ? 'recipe' : 'recipes'}, ${readyCount} ready to cook.`

  const newSheet = (
    <RecipeEditSheet
      open={creating}
      recipe={null}
      onClose={() => setCreating(false)}
      onSaved={(r) => {
        setCreating(false)
        navigate(`/classic/recipes/${encodeURIComponent(r.id)}`)
      }}
    />
  )

  if (recipes.error) {
    return (
      <>
        <PageHead title="Recipes" />
        <p className={cx('t-small', page.error)}>{errorMessage(recipes.error)}</p>
      </>
    )
  }

  if (!recipes.loading && all.length === 0) {
    return (
      <>
        <PageHead title="Recipes" />
        <EmptyState
          title="Nothing in the library yet."
          action={
            <Button onClick={() => setCreating(true)}>
              <Icon name="plus" />
              New recipe
            </Button>
          }
        >
          Add one by hand, or ask Claude to add one over MCP.
        </EmptyState>
        {newSheet}
      </>
    )
  }

  return (
    <>
      <PageHead
        title="Recipes"
        lede={lede}
        action={
          <IconButton aria-label="New recipe" onClick={() => setCreating(true)}>
            <Icon name="plus" size={18} />
          </IconButton>
        }
      />
      <Toolbar>
        <SearchField label="Search recipes" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} />
        <ChipRow>
          <Chip selected={filter === 'all'} count={searched.length} onClick={() => setFilter('all')}>
            All
          </Chip>
          <Chip selected={filter === 'ready'} count={readyCount} onClick={() => setFilter('ready')}>
            Ready
          </Chip>
          {categories.map((c) => (
            <Chip key={c.category} selected={filter === c.category} count={c.count} onClick={() => setFilter(c.category)}>
              {words(c.category)}
            </Chip>
          ))}
        </ChipRow>
      </Toolbar>

      {visible.length === 0 ? (
        <EmptyState title="No matches.">Try another word, or clear the filter.</EmptyState>
      ) : (
        <ul>
          {visible.map((r) => (
            <li key={r.id}>
              <RecipeRow recipe={r} />
            </li>
          ))}
        </ul>
      )}
      {newSheet}
    </>
  )
}
