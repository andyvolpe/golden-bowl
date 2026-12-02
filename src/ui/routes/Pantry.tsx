import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { isCount, levelFromQty } from '@core/index'
import type { PantryCategory, PantryItem } from '@core/index'
import { api, newClientId } from '../api/client'
import {
  Button,
  Chip,
  ChipRow,
  EmptyState,
  Field,
  Icon,
  IconButton,
  PageHead,
  RowControl,
  RowLink,
  Row,
  SearchField,
  SectionHead,
  StatusMarker,
  Stepper,
  Toolbar,
  useToast,
} from '../components'
import { announceShoppingChange, usePantry } from '../data'
import { CATEGORY_ORDER, LOCATIONS, UNITS, errorMessage, itemStatus, quantityText, stepFor, words } from '../lib/labels'
import { AddItemSheet } from './AddItemSheet'
import styles from './Pantry.module.css'

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

export function Pantry() {
  const { items, loading, error, adjust, upsert, remove } = usePantry()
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
      await api.shopping.add(lowItems.map((i) => ({ name: i.name, qty: null, pantryItemId: i.id })))
      announceShoppingChange()
      toast(`Added ${plural(lowItems.length, 'item')} to the list`)
    } catch (e) {
      toast(errorMessage(e), 'clay')
    }
  }

  async function addToList(item: PantryItem) {
    try {
      await api.shopping.add([{ name: item.name, qty: null, pantryItemId: item.id }])
      announceShoppingChange()
      toast(`Added ${item.name} to the list`)
    } catch (e) {
      toast(errorMessage(e), 'clay')
    }
  }

  async function archive(item: PantryItem) {
    try {
      await api.pantry.archive(item.id)
      remove(item.id)
      toast(`Archived ${item.name}`)
    } catch (e) {
      toast(errorMessage(e), 'clay')
    }
  }

  function clearFilters() {
    setQuery('')
    setLowOnly(false)
    setCategory(null)
  }

  return (
    <>
      <PageHead
        title="The pantry"
        lede="What is actually in the house. Cooking draws it down."
        action={
          lowItems.length > 0 ? (
            <Button variant="accent" onClick={() => void addLowToList()}>
              <Icon name="cart" size={16} />
              Add {lowItems.length} low {lowItems.length === 1 ? 'item' : 'items'} to list
            </Button>
          ) : null
        }
      />

      <Toolbar>
        <ChipRow>
          <Chip
            selected={!lowOnly && category === null}
            count={live.length}
            onClick={() => {
              setLowOnly(false)
              setCategory(null)
            }}
          >
            Everything
          </Chip>
          <Chip selected={lowOnly} tone="brass" count={lowItems.length} onClick={() => setLowOnly((v) => !v)}>
            Running low
          </Chip>
          {categories.map(({ c, n }) => (
            <Chip key={c} selected={category === c} count={n} onClick={() => setCategory(category === c ? null : c)}>
              {words(c)}
            </Chip>
          ))}
          <Chip selected={byLocation} onClick={() => setByLocation((v) => !v)}>
            By location
          </Chip>
        </ChipRow>
        <SearchField label="Search the pantry" placeholder="Search by name" value={query} onChange={(e) => setQuery(e.target.value)} />
      </Toolbar>

      <AddRow
        onMore={(name) => {
          setAddName(name)
          setAdding(true)
        }}
        upsert={upsert}
      />

      {error ? (
        <p role="alert" className={`t-small ${styles.error}`}>
          {error}
        </p>
      ) : null}

      {!loading && !error && shown.length === 0 ? (
        live.length === 0 ? (
          <EmptyState
            title="The pantry is empty"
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
            title="Nothing matches"
            action={
              filtered ? (
                <Button onClick={clearFilters}>
                  <Icon name="x" size={16} />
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
          <div className={styles.table}>
            {g.items.map((item) => (
              <PantryRow
                key={item.id}
                item={item}
                adjust={adjust}
                onList={() => void addToList(item)}
                onArchive={() => void archive(item)}
              />
            ))}
          </div>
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

function AddRow({ onMore, upsert }: { onMore: (name: string) => void; upsert: (item: PantryItem) => void }) {
  const toast = useToast()
  const [name, setName] = useState('')
  const [qty, setQty] = useState('')
  const [unit, setUnit] = useState('g')
  const [par, setPar] = useState('')
  const [category, setCategory] = useState<PantryCategory>('pantry')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed || busy) return
    const q = qty.trim() === '' ? 0 : Number(qty)
    const p = par.trim() === '' ? 0 : Number(par)
    if (!Number.isFinite(q) || q < 0 || !Number.isFinite(p) || p < 0) {
      toast('Quantity and par are numbers, zero or more', 'clay')
      return
    }
    if (isCount(unit) && (!Number.isInteger(q) || !Number.isInteger(p))) {
      toast('Whole numbers for countable items', 'clay')
      return
    }
    setBusy(true)
    try {
      const result = await api.pantry.add({
        name: trimmed,
        category,
        location: 'pantry',
        tags: [],
        clientId: newClientId(),
        trackingMode: 'quantity',
        unit,
        qty: q,
        par: p,
        packageUnit: null,
        packageContains: null,
      })
      upsert(result.item)
      toast(`Added ${trimmed}`)
      setName('')
      setQty('')
      setPar('')
    } catch (err) {
      toast(errorMessage(err), 'clay')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className={styles.addRow} onSubmit={submit} aria-label="Add an item">
      <Field
        wrapperClassName={styles.addName}
        aria-label="Name"
        placeholder="Add an item"
        autoComplete="off"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <Field
        wrapperClassName={styles.addQty}
        aria-label="Quantity"
        placeholder="Qty"
        inputMode="decimal"
        autoComplete="off"
        value={qty}
        onChange={(e) => setQty(e.target.value)}
      />
      <Field as="select" wrapperClassName={styles.addUnit} aria-label="Unit" value={unit} onChange={(e) => setUnit(e.target.value)}>
        {UNITS.map((u) => (
          <option key={u} value={u}>
            {u === '' ? 'count' : u}
          </option>
        ))}
      </Field>
      <Field
        wrapperClassName={styles.addPar}
        aria-label="Par"
        placeholder="Par"
        inputMode="decimal"
        autoComplete="off"
        value={par}
        onChange={(e) => setPar(e.target.value)}
      />
      <Field
        as="select"
        wrapperClassName={styles.addCategory}
        aria-label="Category"
        value={category}
        onChange={(e) => setCategory(e.target.value as PantryCategory)}
      >
        {CATEGORY_ORDER.map((c) => (
          <option key={c} value={c}>
            {words(c)}
          </option>
        ))}
      </Field>
      <div className={styles.addActions}>
        <Button type="submit" disabled={busy || name.trim() === ''}>
          Add
        </Button>
        <Button variant="quiet" bare size="sm" onClick={() => onMore(name.trim())}>
          More options
        </Button>
      </div>
    </form>
  )
}

/** An editable mono quantity that commits on Enter or blur and snaps back when it is not valid. */
function QtyInput({ item, onCommit }: { item: PantryItem; onCommit: (qty: number) => void }) {
  const toast = useToast()
  const shownText = String(Number(quantityNumber(item)))
  const [text, setText] = useState(shownText)
  useEffect(() => setText(shownText), [shownText])

  function commit() {
    const n = Number(text)
    if (text.trim() === '' || !Number.isFinite(n) || n < 0) {
      setText(shownText)
      return
    }
    if (isCount(item.unit) && !Number.isInteger(n)) {
      toast(`Whole numbers for ${item.unit || item.name}`, 'clay')
      setText(shownText)
      return
    }
    if (n === item.qty) {
      setText(shownText)
      return
    }
    onCommit(n)
  }

  return (
    <input
      className={styles.qtyInput}
      inputMode="decimal"
      autoComplete="off"
      aria-label={`Quantity of ${item.name}`}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') {
          setText(shownText)
          e.currentTarget.blur()
        }
      }}
    />
  )
}

/** The amount without its unit: "1360", "1.5", "3". */
function quantityNumber(item: PantryItem): string {
  const full = quantityText(item)
  return item.unit ? full.slice(0, Math.max(0, full.length - item.unit.length - 1)) : full
}

function PantryRow({
  item,
  adjust,
  onList,
  onArchive,
}: {
  item: PantryItem
  adjust: ReturnType<typeof usePantry>['adjust']
  onList: () => void
  onArchive: () => void
}) {
  const isLevel = item.trackingMode === 'level'
  const step = stepFor(item)
  const st = itemStatus(item)
  const ratio = item.par > 0 ? Math.max(0, Math.min(1, item.qty / (2 * item.par))) : item.qty > 0 ? 1 : 0

  return (
    <Row className={styles.item}>
      <span className={styles.status}>
        <StatusMarker status={st} />
      </span>
      <RowLink to={`/pantry/${item.id}`} className={styles.name}>
        {item.name}
      </RowLink>
      <div className={styles.meter}>
        {isLevel ? (
          <span className={styles.barSlot} />
        ) : (
          <span className={styles.bar} aria-hidden="true">
            <span className={`${styles.fill} ${styles[st]}`} style={{ width: `${Math.round(ratio * 100)}%` }} />
          </span>
        )}
        {isLevel ? (
          <span className={`t-quantity ${styles.levelText}`}>{levelFromQty(item.qty)}</span>
        ) : (
          <>
            <RowControl>
              <Stepper
                itemName={item.name}
                value={
                  <QtyInput
                    item={item}
                    onCommit={(qty) => void adjust(item.id, { qty, reason: 'correction' })}
                  />
                }
                disableLess={item.qty <= 0}
                onLess={() => void adjust(item.id, { delta: -Math.min(step, item.qty), reason: 'used' })}
                onMore={() => void adjust(item.id, { delta: step, reason: 'restocked' })}
              />
            </RowControl>
            <span className={`t-quantity ${styles.unit}`}>{item.unit}</span>
          </>
        )}
      </div>
      <RowControl className={styles.actions}>
        <IconButton aria-label={`Add ${item.name} to the list`} title="Add to list" onClick={onList}>
          <Icon name="cart" size={16} />
        </IconButton>
        <IconButton aria-label={`Archive ${item.name}`} title="Archive" onClick={onArchive}>
          <Icon name="trash" size={16} />
        </IconButton>
      </RowControl>
    </Row>
  )
}
