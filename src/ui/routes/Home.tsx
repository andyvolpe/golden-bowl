import { useMemo } from 'react'
import { api } from '../api/client'
import { MicroLabel, QuantityCell, ResumeCookSlot, Row, RowLink, StatusMarker } from '../components'
import { usePantry, useResource } from '../data'
import { itemStatus, quantityText } from '../lib/labels'
import { relativeDay } from '../lib/time'
import page from './page.module.css'
import styles from './Home.module.css'

export function Home() {
  const { items, loading, error } = usePantry()
  const cooks = useResource(() => api.cooks.list({ limit: 5 }), [])
  const now = useMemo(() => new Date(), [])

  const low = items
    .filter((i) => !i.archivedAt && itemStatus(i) !== 'have')
    .sort((a, b) => Number(itemStatus(a) !== 'out') - Number(itemStatus(b) !== 'out') || a.name.localeCompare(b.name))

  return (
    <>
      <h1 className={`t-display-1 ${page.title}`}>Golden Bowl</h1>

      <ResumeCookSlot />

      <section className={page.sectionLarge} aria-labelledby="home-low">
        <div className={page.sectionHead}>
          <MicroLabel as="h2" id="home-low">
            Running low
          </MicroLabel>
        </div>
        {error ? <p className={`t-small ${page.error}`}>{error}</p> : null}
        {!loading && !error && low.length === 0 ? <p className={`t-body ${page.empty}`}>Nothing is low.</p> : null}
        {low.map((item) => (
          <Row key={item.id} className={styles.low}>
            <RowLink to={`/pantry/${item.id}`} className="t-body">
              {item.name}
            </RowLink>
            <StatusMarker status={itemStatus(item)} />
            <QuantityCell>{quantityText(item)}</QuantityCell>
          </Row>
        ))}
      </section>

      <section className={page.sectionLarge} aria-labelledby="home-cooked">
        <div className={page.sectionHead}>
          <MicroLabel as="h2" id="home-cooked">
            Recently cooked
          </MicroLabel>
        </div>
        {cooks.data && cooks.data.length === 0 ? <p className={`t-body ${page.empty}`}>Nothing cooked yet.</p> : null}
        {(cooks.data ?? []).map((cook) => (
          <Row key={cook.id} className={styles.cook}>
            <div>
              <div className="t-body">{cook.title}</div>
              <div className={`t-small ${styles.cookMeta}`}>
                {cook.servings} {cook.servings === 1 ? 'serving' : 'servings'}
              </div>
            </div>
            <span className={`t-small ${styles.cookMeta}`}>{relativeDay(cook.at, now)}</span>
          </Row>
        ))}
      </section>
    </>
  )
}
