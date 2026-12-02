import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { fmtQty, levelFromQty } from '@core/index'
import type { Location, PantryItem } from '@core/index'
import { Button, Chip, Field, LevelButtons, MicroLabel, QuantityCell, Row, RowControl, RowLink, Stepper, StatusMarker } from '../components'
import { usePantry } from '../data'
import { CATEGORY_ORDER, LOCATIONS, itemStatus, quantityText, stepFor, words } from '../lib/labels'
import { AddItemSheet } from './AddItemSheet'
import page from './page.module.css'
import styles from './Pantry.module.css'

export function Pantry() {
  const { items, loading, error, adjust } = usePantry()
  const [query, setQuery] = useState('')
  const [lowOnly, setLowOnly] = useState(() => new URLSearchParams(window.location.search).get('low') === '1')
  const [location, setLocation] = useState<Location | null>(null)
  const [adding, setAdding] = useState(false)
  const [addName, setAddName] = useState('')
  const routerLocation = useLocation()
  const navigate = useNavigate()
  const handedName = (routerLocation.state as { addItemName?: string } | null)?.addItemName

  // "Track this" from the withdrawal sheet lands here with a name; open the sheet with it once.
  useEffect(() => {
    if (!handedName) return
    setAddName(handedName)
    setAdding(true)
    navigate(routerLocation.pathname + routerLocation.search, { replace: true, state: null })
  }, [handedName, navigate, routerLocation.pathname, routerLocation.search])

  const q = query.trim().toLowerCase()
  const visible = items.filter(
    (i) =>
      !i.archivedAt &&
      (q === '' || i.name.toLowerCase().includes(q)) &&
      (!lowOnly || itemStatus(i) !== 'have') &&
      (location === null || i.location === location),
  )
  const groups = CATEGORY_ORDER.map((category) => ({
    category,
    items: visible.filter((i) => i.category === category).sort((a, b) => a.name.localeCompare(b.name)),
  })).filter((g) => g.items.length > 0)

  return (
    <>
      <div className={styles.header}>
        <h1 className={`t-display-2 ${page.title}`}>Pantry</h1>
        <Button variant="accent" onClick={() => setAdding(true)}>
          Add item
        </Button>
      </div>

      <div className={styles.controls}>
        <Field
          type="search"
          aria-label="Search the pantry"
          placeholder="Search by name"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className={styles.chips}>
          <Chip selected={lowOnly} onClick={() => setLowOnly((v) => !v)}>
            Low only
          </Chip>
          {LOCATIONS.map((l) => (
            <Chip key={l} selected={location === l} onClick={() => setLocation(location === l ? null : l)}>
              {words(l)}
            </Chip>
          ))}
        </div>
      </div>

      {error ? <p className={`t-small ${page.error} ${styles.stateText}`}>{error}</p> : null}
      {!loading && !error && groups.length === 0 ? (
        <p className={`t-body ${styles.stateText}`}>{items.length === 0 ? 'The pantry is empty.' : 'No items match.'}</p>
      ) : null}

      {groups.map((g) => (
        <section key={g.category} className={styles.group} aria-label={words(g.category)}>
          <MicroLabel as="h2" className={styles.groupHead}>
            {words(g.category)}
          </MicroLabel>
          {g.items.map((item) => (
            <PantryRow key={item.id} item={item} adjust={adjust} />
          ))}
        </section>
      ))}

      <AddItemSheet open={adding} initialName={addName} onClose={() => { setAdding(false); setAddName('') }} />
    </>
  )
}

function PantryRow({
  item,
  adjust,
}: {
  item: PantryItem
  adjust: ReturnType<typeof usePantry>['adjust']
}) {
  const isLevel = item.trackingMode === 'level'
  const step = stepFor(item)
  return (
    <Row className={isLevel ? styles.rowLevel : styles.row}>
      <div className={styles.nameCell}>
        <RowLink to={`/pantry/${item.id}`} className={`t-body ${page.name}`}>
          {item.name}
        </RowLink>
        <span className={`t-micro ${page.meta}`}>{item.location}</span>
      </div>
      <span className={styles.statusCell}>
        <StatusMarker status={itemStatus(item)} />
      </span>
      <span className={styles.qtyCell}>
        <QuantityCell>{quantityText(item)}</QuantityCell>
        {!isLevel && item.par > 0 ? (
          <span className={`t-micro ${page.meta} ${styles.par}`}>par {fmtQty(item.par, item.unit)}</span>
        ) : null}
      </span>
      <RowControl className={styles.control}>
        {isLevel ? (
          <LevelButtons
            label={`Level of ${item.name}`}
            value={levelFromQty(item.qty)}
            onChange={(level) => void adjust(item.id, { level, reason: 'correction' })}
          />
        ) : (
          <Stepper
            itemName={item.name}
            disableLess={item.qty <= 0}
            onLess={() => void adjust(item.id, { delta: -Math.min(step, item.qty), reason: 'used' })}
            onMore={() => void adjust(item.id, { delta: step, reason: 'restocked' })}
          />
        )}
      </RowControl>
    </Row>
  )
}
