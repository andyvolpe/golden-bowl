import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { isCount } from '@core/index'
import type { PantryCategory, PantryItem } from '@core/index'
import { api, newClientId } from '../api/client'
import {
  Button,
  Chip,
  ChipRow,
  EmptyState,
  Icon,
  PageHead,
  Row,
  RowControl,
  RowLink,
  SearchField,
  SectionHead,
  StatusMarker,
  Stepper,
  Toolbar,
  useToast,
} from '../components'
import { announceShoppingChange, usePantry } from '../data'
import { cx } from '../lib/cx'
import { CATEGORY_ORDER, LOCATIONS, errorMessage, itemStatus, quantityText, stepFor, words } from '../lib/labels'
import { parseLine } from '../lib/parseLine'
import page from './page.module.css'
import { AddItemSheet } from './AddItemSheet'
import styles from './Pantry.module.css'

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** The inventory: a quick add line, a search, chips, and ruled rows grouped by category or place. */
export function Pantry() {
  const { items, loading, error, adjust, upsert } = usePantry()
  const toast = useToast()
  const [query, setQuery] = useState('')
  const [lowOnly, setLowOnly] = useState(() => new URLSearchParams(window.location.search).get('low') === '1')
  const [category, setCategory] = useState<PantryCategory | null>(null)
  const [byLocation, setByLocation] = useState(false)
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

  const live = items.filter((i) => !i.archivedAt)
  const lowItems = live.filter((i) => itemStatus(i) !== 'have')
  const q = query.trim().toLowerCase()
  const visible = live.filter(
    (i) =>
      (q === '' || i.name.toLowerCase().includes(q)) &&
      (!lowOnly || itemStatus(i) !== 'have') &&
      (category === null || i.category === category),
  )
  const byName = (a: PantryItem, b: PantryItem) => a.name.localeCompare(b.name)
  const groups = byLocation
    ? LOCATIONS.map((l) => ({ key: l, items: visible.filter((i) => i.location === l).sort(byName) }))
    : CATEGORY_ORDER.map((c) => ({ key: c, items: visible.filter((i) => i.category === c).sort(byName) }))
  const shown = groups.filter((g) => g.items.length > 0)
  const categories = CATEGORY_ORDER.map((c) => ({ c, n: live.filter((i) => i.category === c).length })).filter((x) => x.n > 0)
  const filtered = q !== '' || lowOnly || category !== null

  async function addLowToList() {
    try {
      await api.shopping.add(lowItems.map((i) => ({ name: i.name, qty: null, pantryItemId: i.id, note: 'Running low' })))
      announceShoppingChange()
      toast(`Added ${plural(lowItems.length, 'item')} to the list`)
    } catch (e) {
      toast(errorMessage(e), 'clay')
    }
  }

  function clearFilters() {
    setQuery('')
    setLowOnly(false)
    setCategory(null)
  }

  const lede = loading
    ? undefined
    : lowItems.length === 0
      ? `${plural(live.length, 'item')}, nothing running low.`
      : `${plural(live.length, 'item')}, ${lowItems.length} running low.`

  return (
    <>
      <PageHead
        title="Pantry"
        lede={lede}
        action={
          lowItems.length > 0 ? (
            <Button variant="quiet" size="sm" onClick={() => void addLowToList()}>
              <Icon name="cart" size={15} />
              Add {lowItems.length} low to list
            </Button>
          ) : null
        }
      />

      <QuickAdd
        onMore={(name) => {
          setAddName(name)
          setAdding(true)
        }}
        upsert={upsert}
      />

      <Toolbar>
        <SearchField label="Search the pantry" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} />
        <ChipRow>
          <Chip
            selected={!lowOnly && category === null}
            count={live.length}
            onClick={() => {
              setLowOnly(false)
              setCategory(null)
            }}
          >
            All
          </Chip>
          <Chip selected={lowOnly} count={lowItems.length} onClick={() => setLowOnly((v) => !v)}>
            Running low
          </Chip>
          {categories.map(({ c, n }) => (
            <Chip key={c} selected={category === c} count={n} onClick={() => setCategory(category === c ? null : c)}>
              {words(c)}
            </Chip>
          ))}
          <Chip selected={byLocation} onClick={() => setByLocation((v) => !v)}>
            By place
          </Chip>
        </ChipRow>
      </Toolbar>

      {error ? (
        <p role="alert" className={cx('t-small', page.error)}>
          {error}
        </p>
      ) : null}

      {!loading && !error && shown.length === 0 ? (
        live.length === 0 ? (
          <EmptyState
            title="The pantry is empty."
            action={
              <Button onClick={() => setAdding(true)}>
                <Icon name="plus" size={16} />
                Add an item
              </Button>
            }
          >
            Add what is in the house and cooking will keep it honest.
          </EmptyState>
        ) : (
          <EmptyState
            title="Nothing matches."
            action={
              filtered ? (
                <Button variant="quiet" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : null
            }
          >
            Try another word, or take a filter off.
          </EmptyState>
        )
      ) : null}

      {shown.map((g) => (
        <section key={g.key} className={styles.group} aria-label={words(g.key)}>
          <SectionHead note={g.items.length}>{words(g.key)}</SectionHead>
          <ul>
            {g.items.map((item) => (
              <PantryRow key={item.id} item={item} adjust={adjust} />
            ))}
          </ul>
        </section>
      ))}

      <AddItemSheet
        open={adding}
        initialName={addName}
        onClose={() => {
          setAdding(false)
          setAddName('')
        }}
      />
    </>
  )
}

/** One line: "500 g flour" or "3 lemons". Everything else is in the sheet behind More. */
function QuickAdd({ onMore, upsert }: { onMore: (name: string) => void; upsert: (item: PantryItem) => void }) {
  const toast = useToast()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const parsed = parseLine(text)
    if (!parsed.name || busy) return
    if (parsed.error) {
      toast(parsed.error, 'clay')
      return
    }
    setBusy(true)
    try {
      const result = await api.pantry.add({
        name: parsed.name,
        category: 'pantry',
        location: 'pantry',
        tags: [],
        clientId: newClientId(),
        trackingMode: 'quantity',
        unit: parsed.unit,
        qty: parsed.qty ?? 0,
        par: 0,
        packageUnit: null,
        packageContains: null,
      })
      upsert(result.item)
      toast(`Added ${parsed.name}`)
      setText('')
    } catch (err) {
      toast(errorMessage(err), 'clay')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className={styles.quick} onSubmit={submit} aria-label="Add an item">
      <input
        className={styles.quickInput}
        aria-label="Add an item"
        placeholder="Add, like 500 g flour"
        autoComplete="off"
        enterKeyHint="done"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <Button type="submit" variant="quiet" disabled={busy || !text.trim()}>
        Add
      </Button>
      <Button variant="bare" onClick={() => onMore(parseLine(text).name)}>
        More
      </Button>
    </form>
  )
}

function PantryRow({ item, adjust }: { item: PantryItem; adjust: (id: string, req: { delta: number; reason: 'used' | 'restocked' }) => Promise<boolean> }) {
  const st = itemStatus(item)
  const isLevel = item.trackingMode === 'level'
  const step = stepFor(item)
  return (
    <Row className={cx(styles.row, st !== 'have' && styles.rowFlag)}>
      <RowLink to={`/classic/pantry/${encodeURIComponent(item.id)}`} className={styles.name}>
        {item.name}
      </RowLink>
      <StatusMarker status={st} className={styles.status} />
      <span className={cx('t-num', styles.qty, isLevel && styles.level)}>{quantityText(item)}</span>
      {isLevel ? (
        <span className={styles.stepperSlot} />
      ) : (
        <RowControl className={styles.stepperSlot}>
          <Stepper
            itemName={item.name}
            disableLess={item.qty <= 0}
            onLess={() => void adjust(item.id, { delta: -Math.min(step, item.qty), reason: 'used' })}
            onMore={() => void adjust(item.id, { delta: isCount(item.unit) ? 1 : step, reason: 'restocked' })}
          />
        </RowControl>
      )}
    </Row>
  )
}
