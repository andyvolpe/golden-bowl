import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { PantryCategory, fmtQty, isCount, levelFromQty, lookupPackage, roundUnit } from '@core/index'
import type { Adjustment, Level, Location, PantryItem, TrackingMode } from '@core/index'
import { api, newClientId } from '../api/client'
import type { PantryPatch } from '../api/client'
import {
  Button,
  Chip,
  Field,
  FractionPicker,
  Icon,
  LevelButtons,
  MicroLabel,
  PageHead,
  Pill,
  QuantityCell,
  Row,
  SectionHead,
  Sheet,
  StatusMarker,
  Stepper,
  useToast,
} from '../components'
import { submitAdjustment, useAckCount, usePantry, useResource } from '../data'
import { useQueue } from '../data/queue'
import { LOCATIONS, UNITS, errorMessage, itemStatus, quantityText, stepFor, words } from '../lib/labels'
import { relativeTime } from '../lib/time'
import page from './page.module.css'
import styles from './PantryDetail.module.css'

export function PantryDetail() {
  const { id = '' } = useParams()
  const { items, loading, adjust } = usePantry()
  const navigate = useNavigate()
  const item = items.find((i) => i.id === id)
  const history = useResource(() => api.pantry.history(id), [id])
  const queue = useQueue()
  const [editing, setEditing] = useState(false)
  const [archiving, setArchiving] = useState(false)

  // History only changes once the queue is acked, so refetch then, not on the tap.
  const acks = useAckCount()
  const seenAcks = useRef(acks)
  const refetchHistory = history.refetch
  useEffect(() => {
    if (acks === seenAcks.current) return
    seenAcks.current = acks
    refetchHistory()
  }, [acks, refetchHistory])

  if (!item) {
    return loading ? null : <PageHead title="Not found" lede="That item is not in the pantry." />
  }

  const run = async (req: Parameters<typeof adjust>[1]) => {
    await adjust(item.id, req)
  }

  // The level after each row, worked back from today's quantity. Only trustworthy when nothing
  // for this item is still waiting; until the ack refetch lands, rows fall back to plain words.
  const settled = !queue.entries.some(
    (e) => e.input.pantryItemId === item.id && (e.state === 'pending' || e.state === 'sent'),
  )
  const levelAfter = new Map<number, Level>()
  if (item.trackingMode === 'level' && settled) {
    let qty = item.qty
    for (const row of history.data ?? []) {
      levelAfter.set(row.id, levelFromQty(qty))
      qty -= row.delta
    }
  }

  const st = itemStatus(item)
  const isLevel = item.trackingMode === 'level'
  const sentence = st === 'out' ? 'Out, and worth putting on the list.' : st === 'low' ? 'Running low, at or under par.' : 'In stock.'
  const pkg =
    item.packageUnit && item.packageContains !== null
      ? `1 ${item.packageUnit}, ${fmtQty(item.packageContains, item.unit)}`
      : item.packageUnit
        ? `1 ${item.packageUnit}`
        : 'Not set'

  return (
    <>
      <Link to="/classic/pantry" className={`${styles.back}`}>
        <Icon name="chevronLeft" size={14} />
        The pantry
      </Link>

      <PageHead
        eyebrow={words(item.category)}
        title={item.name}
        lede={`Kept in the ${item.location}. ${sentence}`}
        action={
          <div className={styles.toolbar}>
            <Button variant="quiet" onClick={() => setEditing(true)}>
              <Icon name="edit" size={16} />
              Edit
            </Button>
            <Button variant="quiet" onClick={() => setArchiving(true)}>
              <Icon name="trash" size={16} />
              Archive
            </Button>
          </div>
        }
      />

      <div className={styles.meta}>
        <div className={styles.cell}>
          <MicroLabel>On hand</MicroLabel>
          <span className={`t-num ${styles.value}`}>{quantityText(item)}</span>
        </div>
        <div className={styles.cell}>
          <MicroLabel>Par</MicroLabel>
          <span className={`t-num ${styles.value}`}>{!isLevel && item.par > 0 ? fmtQty(item.par, item.unit) : 'Not set'}</span>
        </div>
        <div className={styles.cell}>
          <MicroLabel>Package</MicroLabel>
          <span className={`t-num ${styles.value}`}>{pkg}</span>
        </div>
        <div className={styles.cell}>
          <MicroLabel>Status</MicroLabel>
          <span className={styles.value}>
            <StatusMarker status={st} />
          </span>
        </div>
      </div>

      <section className={page.section} aria-labelledby="adjust-h">
        <SectionHead id="adjust-h">Adjust</SectionHead>
        <div className={styles.adjust}>
          {isLevel ? (
            <LevelButtons
              label={`Level of ${item.name}`}
              value={levelFromQty(item.qty)}
              onChange={(level) => void run({ level, reason: 'correction' })}
            />
          ) : (
            <QuantityAdjust item={item} run={run} onEditPackage={() => setEditing(true)} />
          )}
        </div>
      </section>

      <section className={page.section} aria-labelledby="history-h">
        <SectionHead id="history-h" note={history.data ? history.data.length : undefined}>
          History
        </SectionHead>
        {history.error ? <p className={`t-small ${page.error}`}>{errorMessage(history.error)}</p> : null}
        {history.data && history.data.length === 0 ? <p className={`t-small ${styles.none}`}>No history yet.</p> : null}
        {(history.data ?? []).map((row) => (
          <HistoryRow key={row.id} row={row} item={item} isLevel={isLevel} levelAfter={levelAfter.get(row.id) ?? null} />
        ))}
      </section>

      <EditSheet
        key={`${item.id}-${editing}`}
        open={editing}
        item={item}
        onClose={() => setEditing(false)}
      />

      <Sheet open={archiving} onClose={() => setArchiving(false)} title={`Archive ${item.name}?`} lede="Its history stays.">
        <ArchiveActions
          item={item}
          onCancel={() => setArchiving(false)}
          onDone={() => navigate('/classic/pantry')}
        />
      </Sheet>
    </>
  )
}

function QuantityAdjust({
  item,
  run,
  onEditPackage,
}: {
  item: PantryItem
  run: (req: Parameters<ReturnType<typeof usePantry>['adjust']>[1]) => Promise<void>
  onEditPackage: () => void
}) {
  const step = stepFor(item)
  const [exact, setExact] = useState('')
  const suggestion = useMemo(() => lookupPackage(item.name, item.category, item.unit), [item])
  const assumed =
    suggestion !== null && suggestion.unit === item.packageUnit && suggestion.contains === item.packageContains
  const assumptionNote =
    assumed && item.packageUnit ? `assumed ${item.packageContains} ${item.unit} ${item.packageUnit}`.replace('  ', ' ') : undefined
  const exactNumber = Number(exact)
  const exactNumeric = exact.trim() !== '' && Number.isFinite(exactNumber) && exactNumber >= 0
  const exactFraction = exactNumeric && isCount(item.unit) && !Number.isInteger(exactNumber)
  const exactValid = exactNumeric && !exactFraction

  // Restock chips: a whole, half, or quarter of the package, shown only when its size is known.
  // A countable item skips any fraction that would not come out whole.
  const pkgSize = item.packageContains !== null && item.packageContains > 0 ? item.packageContains : null
  const pkgWord = item.packageUnit || 'package'
  const restocks =
    pkgSize === null
      ? []
      : [
          { chip: '+1 package', glyph: '1', of: 1 },
          { chip: '+½ package', glyph: '½', of: 0.5 },
          { chip: '+¼ package', glyph: '¼', of: 0.25 },
        ]
          .map((r) => ({ ...r, delta: roundUnit(pkgSize * r.of, item.unit), raw: pkgSize * r.of }))
          .filter((r) => r.delta > 0 && (!isCount(item.unit) || Number.isInteger(r.raw)))

  return (
    <>
      <div className={styles.stepperRow}>
        <Stepper
          itemName={item.name}
          value={fmtQty(item.qty, item.unit)}
          disableLess={item.qty <= 0}
          onLess={() => void run({ delta: -Math.min(step, item.qty), reason: 'used' })}
          onMore={() => void run({ delta: step, reason: 'restocked' })}
        />
      </div>
      {restocks.length > 0 ? (
        <div>
          <MicroLabel className={page.muted}>Restock</MicroLabel>
          <div className={styles.restock} role="group" aria-label="Restock">
            {restocks.map((r) => (
              <Chip
                key={r.glyph}
                onClick={() =>
                  void run({ delta: r.delta, reason: 'restocked', note: `restocked ${r.glyph} ${pkgWord}` })
                }
              >
                {r.chip}
              </Chip>
            ))}
          </div>
        </div>
      ) : null}
      {item.packageContains !== null && item.packageContains > 0 && !isCount(item.unit) ? (
      <div>
        <MicroLabel className={page.muted}>How much is left</MicroLabel>
        <div style={{ marginTop: 'var(--s-3)' }}>
          <FractionPicker
            unit={item.unit}
            packageUnit={item.packageUnit}
            packageContains={item.packageContains}
            assumed={assumed}
            onEditPackage={onEditPackage}
            value={item.qty}
            showNumeric={false}
            onChange={(qty) => void run({ qty, reason: 'correction', note: assumptionNote })}
          />
        </div>
      </div>
      ) : null}
      <form
        className={styles.exact}
        onSubmit={(e: FormEvent) => {
          e.preventDefault()
          if (!exactValid) return
          void run({ qty: exactNumber, reason: 'correction' })
          setExact('')
        }}
      >
        <Field
          wrapperClassName={styles.exactField}
          label={item.unit ? `Set exact, ${item.unit}` : 'Set exact'}
          inputMode="decimal"
          autoComplete="off"
          value={exact}
          hint={exactFraction ? `Whole numbers for ${item.unit || 'items'}` : undefined}
          aria-invalid={exactFraction || undefined}
          onChange={(e) => setExact(e.target.value)}
        />
        <Button type="submit" variant="primary" disabled={!exactValid}>
          Set
        </Button>
      </form>
    </>
  )
}

const REASON_TONE = {
  restocked: 'fine',
  used: 'neutral',
  cooked: 'neutral',
  correction: 'moss',
  initial: 'neutral',
} as const

const SOURCE_WORD = { ui: 'in app', mcp: 'via Claude', seed: 'seed' } as const

const MINUS = '\u2212'

function HistoryRow({
  row,
  item,
  isLevel,
  levelAfter,
}: {
  row: Adjustment
  item: PantryItem
  isLevel: boolean
  /** For a level item, the level this row left it at. Null while that cannot be known. */
  levelAfter: Level | null
}) {
  const { upsert } = usePantry()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [undone, setUndone] = useState(false)
  const now = useMemo(() => new Date(), [])
  const positive = row.delta > 0
  const source = SOURCE_WORD[row.source] ?? ''

  async function undo() {
    // One press per row: a second would undo the undo.
    setBusy(true)
    setUndone(true)
    try {
      const result = await submitAdjustment(
        item.id,
        { delta: -row.delta, reason: 'correction', note: `Undo of ${row.reason}, ${row.delta < 0 ? '−' : '+'}${fmtQty(Math.abs(row.delta), item.unit)}` },
        item.qty,
      )
      upsert(result.item)
    } catch (e) {
      setUndone(false)
      toast(errorMessage(e), 'clay')
    } finally {
      setBusy(false)
    }
  }

  const amount = isLevel
    ? levelAfter
      ? `set to ${levelAfter}`
      : 'level changed'
    : row.delta === 0
      ? fmtQty(0, row.unit)
      : `${positive ? '+' : MINUS}${fmtQty(Math.abs(row.delta), row.unit)}`

  return (
    <Row className={styles.history}>
      <span className={`t-num ${styles.when}`}>{relativeTime(row.at, now)}</span>
      <span className={styles.reason}>
        <Pill tone={REASON_TONE[row.reason]}>{row.reason}</Pill>
      </span>
      <div className={styles.noteCell}>
        {source ? <span className={`t-caps ${page.muted}`}>{source}</span> : null}
        {row.note ? <span className={`t-small ${styles.note}`}>{row.note}</span> : null}
      </div>
      <QuantityCell tone={positive && !isLevel ? 'moss' : 'ink'} className={styles.delta}>
        {amount}
      </QuantityCell>
      <span className={styles.undo}>
        {row.delta === 0 ? null : undone ? (
          <span className={`t-caps ${page.muted}`}>Undone</span>
        ) : (
          <Button variant="quiet" onClick={() => void undo()} disabled={busy}>
            Undo
          </Button>
        )}
      </span>
    </Row>
  )
}

function ArchiveActions({
  item,
  onCancel,
  onDone,
}: {
  item: PantryItem
  onCancel: () => void
  onDone: () => void
}) {
  const { remove } = usePantry()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function archive() {
    setBusy(true)
    setError(null)
    try {
      await api.pantry.archive(item.id)
      remove(item.id)
      toast(`Archived ${item.name}`)
      onDone()
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <>
      {error ? (
        <p role="alert" className={`t-small ${page.error}`}>
          {error}
        </p>
      ) : null}
      <div className={page.actions} style={{ justifyContent: 'flex-end' }}>
        <Button variant="quiet" onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={() => void archive()} disabled={busy}>
          Archive
        </Button>
      </div>
    </>
  )
}

function EditSheet({
  open,
  item,
  onClose,
}: {
  open: boolean
  item: PantryItem
  onClose: () => void
}) {
  const { upsert } = usePantry()
  const toast = useToast()
  const [name, setName] = useState(item.name)
  const [par, setPar] = useState(String(item.par))
  const [category, setCategory] = useState<PantryCategory>(item.category)
  const [location, setLocation] = useState<Location>(item.location)
  const [packageUnit, setPackageUnit] = useState(item.packageUnit ?? '')
  const [packageContains, setPackageContains] = useState(item.packageContains === null ? '' : String(item.packageContains))
  const [mode, setMode] = useState<TrackingMode>(item.trackingMode)
  const [unit, setUnit] = useState(item.unit || 'g')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function save(e: FormEvent) {
    e.preventDefault()
    const patch: PantryPatch = { clientId: newClientId() }
    const switchingToQuantity = item.trackingMode === 'level' && mode === 'quantity'
    if (name.trim() && name.trim() !== item.name) patch.name = name.trim()
    const parN = Number(par)
    if (par.trim() !== '' && Number.isFinite(parN) && parN >= 0 && parN !== item.par) patch.par = parN
    if (category !== item.category) patch.category = category
    if (location !== item.location) patch.location = location
    if ((packageUnit.trim() || null) !== item.packageUnit) patch.packageUnit = packageUnit.trim() || null
    const pc = packageContains.trim() === '' ? null : Number(packageContains)
    if (pc !== item.packageContains && (pc === null || (Number.isFinite(pc) && pc > 0))) patch.packageContains = pc
    if (mode !== item.trackingMode) patch.trackingMode = mode
    if (switchingToQuantity) patch.unit = unit
    if (Object.keys(patch).length === 1) {
      onClose()
      return
    }
    setBusy(true)
    setError(null)
    try {
      const updated = await api.pantry.update(item.id, patch)
      upsert(updated)
      toast('Saved')
      onClose()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Edit item">
      <form onSubmit={save} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-5)' }}>
        <Field label="Name" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--s-4)' }}>
          <Field as="select" label="Category" value={category} onChange={(e) => setCategory(e.target.value as PantryCategory)}>
            {PantryCategory.options.map((c) => (
              <option key={c} value={c}>
                {words(c)}
              </option>
            ))}
          </Field>
          <Field as="select" label="Location" value={location} onChange={(e) => setLocation(e.target.value as Location)}>
            {LOCATIONS.map((l) => (
              <option key={l} value={l}>
                {words(l)}
              </option>
            ))}
          </Field>
        </div>
        <Field label="Par" inputMode="decimal" autoComplete="off" value={par} onChange={(e) => setPar(e.target.value)} />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--s-4)' }}>
          <Field label="Package unit" autoComplete="off" value={packageUnit} onChange={(e) => setPackageUnit(e.target.value)} />
          <Field
            label="Package contains"
            inputMode="decimal"
            autoComplete="off"
            value={packageContains}
            onChange={(e) => setPackageContains(e.target.value)}
          />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-2)' }}>
          <MicroLabel>Tracking</MicroLabel>
          <div style={{ display: 'flex', gap: 'var(--s-2)' }}>
            {(['quantity', 'level'] as const).map((m) => (
              <Chip key={m} selected={mode === m} onClick={() => setMode(m)}>
                {words(m)}
              </Chip>
            ))}
          </div>
        </div>
        {item.trackingMode === 'level' && mode === 'quantity' ? (
          <Field as="select" label="Unit" value={unit} onChange={(e) => setUnit(e.target.value)}>
            {UNITS.map((u) => (
              <option key={u} value={u}>
                {u === '' ? 'count' : u}
              </option>
            ))}
          </Field>
        ) : null}
        {error ? (
          <p role="alert" className={`t-small ${page.error}`}>
            {error}
          </p>
        ) : null}
        <div className={page.actions} style={{ justifyContent: 'flex-end' }}>
          <Button variant="quiet" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            Save
          </Button>
        </div>
      </form>
    </Sheet>
  )
}
