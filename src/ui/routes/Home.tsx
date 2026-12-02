import { useMemo } from 'react'
import { Link } from 'react-router'
import { api } from '../api/client'
import { Icon, type IconName, MicroLabel, ResumeCookSlot } from '../components'
import { usePantry, useResource } from '../data'
import { itemStatus } from '../lib/labels'
import { relativeDay } from '../lib/time'
import { cx } from '../lib/cx'
import styles from './Home.module.css'

type Destination = { to: string; icon: IconName; label: string; meta: string | null }

/** The front door: three ways in, then two glances. Icons carry the page; type stays quiet. */
export function Home() {
  const { items, loading, error } = usePantry()
  const recipes = useResource(() => api.recipes.list(), [])
  const shopping = useResource(() => api.shopping.list(), [])
  const cooks = useResource(() => api.cooks.list({ limit: 1 }), [])
  const now = useMemo(() => new Date(), [])

  const live = items.filter((i) => !i.archivedAt)
  const low = live
    .filter((i) => itemStatus(i) !== 'have')
    .sort((a, b) => Number(itemStatus(a) !== 'out') - Number(itemStatus(b) !== 'out') || a.name.localeCompare(b.name))
  const toBuy = (shopping.data ?? []).filter((l) => !l.done)
  const last = cooks.data?.[0] ?? null

  const destinations: Destination[] = [
    { to: '/recipes', icon: 'book', label: 'Recipes', meta: recipes.data ? count(recipes.data.length, 'recipe') : null },
    { to: '/pantry', icon: 'jar', label: 'Pantry', meta: loading ? null : count(live.length, 'item') },
    { to: '/list', icon: 'list', label: 'List', meta: shopping.data ? count(toBuy.length, 'to buy', 'to buy') : null },
  ]

  return (
    <>
      <h1 className={styles.srOnly}>Golden Bowl</h1>

      <ResumeCookSlot />

      <nav className={styles.doors} aria-label="Go to">
        {destinations.map((d) => (
          <Link key={d.to} to={d.to} className={styles.door}>
            <Icon name={d.icon} size={28} className={styles.doorIcon} />
            <span className={cx('t-display-3', styles.doorLabel)}>{d.label}</span>
            <span className={cx('t-micro', styles.doorMeta)}>{d.meta}</span>
            <Icon name="chevron" size={18} className={styles.doorChevron} />
          </Link>
        ))}
      </nav>

      <section className={styles.glances} aria-label="At a glance">
        <MicroLabel as="h2" className={styles.glanceHead}>
          At a glance
        </MicroLabel>

        {error ? <p className={cx('t-small', styles.error)}>{error}</p> : null}

        <Link to="/pantry?low=1" className={cx(styles.glance, low.length > 0 && styles.glanceAlert)}>
          <Icon name="low" size={22} className={styles.glanceIcon} />
          <span className={styles.glanceText}>
            <span className="t-body">
              {loading ? 'Checking the pantry' : low.length === 0 ? 'Nothing is low' : `${low.length} running low`}
            </span>
            {low.length > 0 ? (
              <span className={cx('t-small', styles.glanceDetail)}>{names(low.map((i) => i.name))}</span>
            ) : null}
          </span>
          <Icon name="chevron" size={18} className={styles.doorChevron} />
        </Link>

        <Link to="/recipes" className={styles.glance}>
          <Icon name="flame" size={22} className={styles.glanceIcon} />
          <span className={styles.glanceText}>
            <span className="t-body">{last ? last.title : cooks.data ? 'Nothing cooked yet' : 'Looking up the last cook'}</span>
            {last ? (
              <span className={cx('t-small', styles.glanceDetail)}>
                {relativeDay(last.at, now)}, {last.servings} {last.servings === 1 ? 'serving' : 'servings'}
              </span>
            ) : null}
          </span>
          <Icon name="chevron" size={18} className={styles.doorChevron} />
        </Link>
      </section>
    </>
  )
}

function count(n: number, noun: string, plural = `${noun}s`) {
  return `${n} ${n === 1 ? noun : plural}`
}

function names(all: string[], max = 3) {
  const head = all.slice(0, max).join(', ')
  const rest = all.length - max
  return rest > 0 ? `${head}, and ${rest} more` : head
}
