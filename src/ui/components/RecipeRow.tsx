import { readiness } from '@core/index'
import type { Gap } from '@core/index'
import type { RecipeSummary } from '../api/client'
import { cx } from '../lib/cx'
import { words } from '../lib/labels'
import { Row, RowLink } from './Row'
import { StatusMarker, type MarkerStatus } from './StatusMarker'
import styles from './RecipeRow.module.css'

/** The dot and word a recipe row shows, from its gaps. Null when the list had no readiness. */
export function readinessMarker(gaps: Gap[] | undefined): { status: MarkerStatus; word: string } | null {
  if (!gaps) return null
  const r = readiness(gaps)
  if (r.state === 'ready') return { status: 'have', word: 'All here' }
  if (r.state === 'short') return { status: r.short.some((g) => g.status === 'out') ? 'out' : 'low', word: `Short ${r.short.length}` }
  return { status: 'unknown', word: 'Can’t tell' }
}

export function recipeMeta(r: Pick<RecipeSummary, 'category' | 'timeTotal' | 'servings'>): string {
  return [words(r.category), r.timeTotal, `Serves ${r.servings}`].filter(Boolean).join('  ·  ')
}

/** Serif title, one metadata line, the readiness marker at the right. No image. */
export function RecipeRow({ recipe, className }: { recipe: RecipeSummary; className?: string }) {
  const marker = readinessMarker(recipe.gaps)
  return (
    <Row className={cx(styles.row, className)}>
      <RowLink to={`/classic/recipes/${encodeURIComponent(recipe.id)}`} className={styles.text}>
        <span className={cx('t-name', styles.title)}>{recipe.title}</span>
        <span className={cx('t-small', styles.meta)}>{recipeMeta(recipe)}</span>
      </RowLink>
      {marker ? <StatusMarker status={marker.status} word={marker.word} className={styles.marker} /> : null}
    </Row>
  )
}
