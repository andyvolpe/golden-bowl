import { api } from '../api/client'
import { Icon, type IconName, ResumeCookSlot, Row, RowLink } from '../components'
import { usePantry, useResource, useShoppingCount } from '../data'
import { itemStatus } from '../lib/labels'
import styles from './Home.module.css'

type Destination = { to: string; icon: IconName; label: string; sub: string }

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`

/** A quiet landing: one serif question, then three doors with a line of live data each. */
export function Home() {
  const { items, loading } = usePantry()
  const recipes = useResource(() => api.recipes.list(), [])
  const toBuy = useShoppingCount()

  const live = items.filter((i) => !i.archivedAt)
  const low = live.filter((i) => itemStatus(i) !== 'have').length

  const destinations: Destination[] = [
    {
      to: '/recipes',
      icon: 'book',
      label: 'Recipes',
      sub: recipes.data ? count(recipes.data.length, 'recipe') : 'The library',
    },
    {
      to: '/pantry',
      icon: 'jar',
      label: 'Pantry',
      sub: loading ? 'What is in the house' : `${count(live.length, 'item')}, ${low} running low`,
    },
    {
      to: '/list',
      icon: 'cart',
      label: 'List',
      sub: toBuy > 0 ? `${toBuy} to buy` : 'Nothing to buy',
    },
  ]

  return (
    <>
      <h1 className={`t-display-2 ${styles.greeting}`}>What are we cooking?</h1>

      <nav className={styles.doors} aria-label="Go to">
        {destinations.map((d) => (
          <Row key={d.to} className={styles.door}>
            <Icon name={d.icon} size={20} className={styles.icon} />
            <div className={styles.text}>
              <RowLink to={d.to} className={styles.label}>
                {d.label}
              </RowLink>
              <span className={styles.sub}>{d.sub}</span>
            </div>
            <Icon name="chevron" size={16} className={styles.chevron} />
          </Row>
        ))}
      </nav>

      <ResumeCookSlot />
    </>
  )
}
