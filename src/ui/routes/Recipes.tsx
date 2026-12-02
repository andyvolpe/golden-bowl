import { useState } from 'react'
import type { RecipeCategory } from '@core/index'
import { api } from '../api/client'
import type { RecipeSummary } from '../api/client'
import { Field, MicroLabel, QuantityCell, Row, RowLink } from '../components'
import { useResource } from '../data'
import { errorMessage, words } from '../lib/labels'
import page from './page.module.css'
import styles from './Recipes.module.css'

/** Fixed display order for library groups. */
const CATEGORY_ORDER: RecipeCategory[] = ['dinner', 'breakfast', 'kids-lunch', 'snack', 'baking', 'dessert', 'basics']

export function Recipes() {
  const recipes = useResource(() => api.recipes.list(), [])
  const [query, setQuery] = useState('')

  const q = query.trim().toLowerCase()
  const all = recipes.data ?? []
  const visible = all.filter(
    (r) => q === '' || r.title.toLowerCase().includes(q) || r.tags.some((t) => t.toLowerCase().includes(q)),
  )
  const groups = CATEGORY_ORDER.map((category) => ({
    category,
    items: visible.filter((r) => r.category === category).sort((a, b) => a.title.localeCompare(b.title)),
  })).filter((g) => g.items.length > 0)

  return (
    <>
      <h1 className={`t-display-2 ${page.title}`}>Recipes</h1>

      {all.length > 0 ? (
        <div className={styles.controls}>
          <Field
            type="search"
            aria-label="Search recipes"
            placeholder="Search by title or tag"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      ) : null}

      {recipes.error ? <p className={`t-small ${page.error} ${styles.state}`}>{errorMessage(recipes.error)}</p> : null}
      {!recipes.loading && !recipes.error && all.length === 0 ? (
        <p className={`t-body ${styles.state}`}>No recipes yet. Ask Claude to add one.</p>
      ) : null}
      {all.length > 0 && groups.length === 0 ? <p className={`t-body ${styles.state}`}>No recipes match.</p> : null}

      {groups.map((g) => (
        <section key={g.category} className={styles.group} aria-label={words(g.category)}>
          <MicroLabel as="h2" className={styles.groupHead}>
            {words(g.category)}
          </MicroLabel>
          {g.items.map((r) => (
            <RecipeRow key={r.id} recipe={r} />
          ))}
        </section>
      ))}
    </>
  )
}

function RecipeRow({ recipe }: { recipe: RecipeSummary }) {
  return (
    <Row className={styles.row}>
      <div className={styles.nameCell}>
        <RowLink to={`/recipes/${encodeURIComponent(recipe.id)}`} className={`t-body ${page.name}`}>
          {recipe.title}
        </RowLink>
        {recipe.subtitle ? <span className={`t-small ${styles.subtitle}`}>{recipe.subtitle}</span> : null}
      </div>
      <div className={styles.facts}>
        <QuantityCell>{recipe.servings} {recipe.servings === 1 ? 'serving' : 'servings'}</QuantityCell>
        {recipe.timeTotal ? <QuantityCell tone="muted">{recipe.timeTotal}</QuantityCell> : null}
      </div>
    </Row>
  )
}
