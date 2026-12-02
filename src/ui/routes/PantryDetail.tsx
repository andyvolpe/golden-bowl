import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { PantryCategory, fmtQty, levelFromQty, lookupPackage } from '@core/index'
import type { Adjustment, Location, PantryItem, TrackingMode } from '@core/index'
import { api } from '../api/client'
import type { PantryPatch } from '../api/client'
import {
  Button,
  Chip,
  Field,
  FractionPicker,
  LevelButtons,
  MicroLabel,
  Pill,
  QuantityCell,
  Row,
  Sheet,
  Stepper,
  StatusMarker,
  useToast,
} from '../components'
import { submitAdjustment, usePantry, useResource } from '../data'
import { LOCATIONS, errorMessage, itemStatus, quantityText, stepFor, words } from '../lib/labels'
import { relativeTime } from '../lib/time'
import page from './page.module.css'
import styles from './PantryDetail.module.css'

export function PantryDetail() {
  const { id = '' } = useParams()
  const { items, loading, adjust } = usePantry()
  const navigate = useNavigate()
  const toast = useToast()
  const item = items.find((i) => i.id === id)
  const history = useResource(() => api.pantry.history(id), [id])
  const [editing, setEditing] = useState(false)
  const [archiving, setArchiving] = useState(false)

  if (!item) {
    return loading ? null : (
      <>
        <h1 className={`t-display-2 ${page.title}`}>Not found</h1>
        <p className={`t-body ${page.lede}`}>That item is not in the pantry.</p>
      </>
    )
  }

  const run = async (req: Parameters<typeof adjust>[1]) => {
    const ok = await adjust(item.id, req)
    if (ok) history.refetch()
  }

  return (
    <>
      <h1 className={`t-display-2 ${page.title}`}>{item.name}</h1>
      <div className={`t-small ${styles.sub}`}>
        <span>{words(item.category)}</span>
        <span>{words(item.location)}</span>
        <StatusMarker status={itemStatus(item)} />
        <QuantityCell>{quantityText(item)}</QuantityCell>
      </div>

      <section className={page.section} aria-labelledby="adjust-h">
        <div className={page.sectionHead}>
          <MicroLabel as="h2" id="adjust-h">
            Adjust
          </MicroLabel>
          <div className={styles.toolbar}>
            <Button
              variant="quiet"
              onClick={() => setEditing(true)}
            >
              Edit
            </Button>
            <Button variant="quiet" onClick={() => setArchiving(true)}>
              Archive
            </Button>
          </div>
        </div>
        <div className={styles.adjust}>
          {item.trackingMode === 'level' ? (
            <LevelButtons
              label={`Level of ${item.name}`}
              value={levelFromQty(item.qty)}
              onChange={(level) => void run({ level, reason: 'correction' })}
            />
          ) : (
            <QuantityAdjust
              item={item}
              run={run}
              onEditPackage={() => setEditing(true)}
            />
          )}
        </div>
      </section>

      <section className={page.section} aria-labelledby="history-h">
        <div className={page.sectionHead}>
          <MicroLabel as="h2" id="history-h">
            History
          </MicroLabel>
        </div>
        {history.error ? <p className={`t-small ${page.error}`}>{errorMessage(history.error)}</p> : null}
        {history.data && history.data.length === 0 ? <p className={`t-body ${page.empty}`}>No history yet.</p> : null}
        {(history.data ?? []).map((row) => (
          <HistoryRow
            key={row.id}
            row={row}
            item={item}
            onUndone={async () => {
              history.refetch()
              toast('Undone')
            }}
          />
        ))}
      </section>

      <EditSheet
        key={`${item.id}-${editing}`}
        open={editing}
        item={item}
        onClose={() => setEditing(false)}
      />

      <Sheet open={archiving} onClose={() => setArchiving(false)} title={`Archive ${item.name}?`}>
        <p className={`t-body ${page.meta}`} style={{ margin: 0 }}>
          Its history stays.
        </p>
        <ArchiveActions
          item={item}
          onCancel={() => setArchiving(false)}
          onDone={() => navigate('/pantry')}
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
  const exactValid = exact.trim() !== '' && Number.isFinite(exactNumber) && exactNumber >= 0

  return (
    <>
      <div className={styles.stepperRow}>
        <Stepper
          value={fmtQty(item.qty, item.unit)}
          disableLess={item.qty <= 0}
          onLess={() => void run({ delta: -Math.min(step, item.qty), reason: 'used' })}
          onMore={() => void run({ delta: step, reason: 'restocked' })}
        />
      </div>
      <div>
        <MicroLabel className={page.meta}>How much is left</MicroLabel>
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
          label="Set exact"
          inputMode="decimal"
          autoComplete="off"
          value={exact}
          hint={item.unit ? `In ${item.unit}` : undefined}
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
  restocked: 'sage',
  used: 'neutral',
  cooked: 'neutral',
  correction: 'brass',
  initial: 'neutral',
} as const

function HistoryRow({
  row,
  item,
  onUndone,
}: {
  row: Adjustment
  item: PantryItem
  onUndone: () => Promise<void>
}) {
  const { upsert } = usePantry()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const now = useMemo(() => new Date(), [])
  const positive = row.delta > 0
  const source = row.source === 'mcp' ? 'via Claude' : row.source === 'seed' ? 'seed' : ''

  async function undo() {
    setBusy(true)
    try {
      const result = await submitAdjustment(
        item.id,
        { delta: -row.delta, reason: 'correction', note: `Undo of adjustment ${row.id}` },
        item.qty,
      )
      upsert(result.item)
      await onUndone()
    } catch (e) {
      toast(errorMessage(e), 'clay')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Row className={styles.history}>
      <span className={`t-small ${styles.when}`}>{relativeTime(row.at, now)}</span>
      <span className={styles.reason}>
        <Pill tone={REASON_TONE[row.reason]}>{row.reason}</Pill>
      </span>
      <div className={styles.noteCell}>
        {source ? <span className={`t-micro ${page.meta}`}>{source}</span> : null}
        {row.note ? <span className={`t-small ${styles.note}`}>{row.note}</span> : null}
      </div>
      <QuantityCell tone={positive ? 'brass' : 'ink'} className={styles.delta}>
        {row.delta === 0 ? fmtQty(0, row.unit) : `${positive ? '+' : '-'}${fmtQty(Math.abs(row.delta), row.unit)}`}
      </QuantityCell>
      <span className={styles.undo}>
        {row.delta !== 0 ? (
          <Button variant="quiet" onClick={() => void undo()} disabled={busy}>
            Undo
          </Button>
        ) : null}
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
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function save(e: FormEvent) {
    e.preventDefault()
    const patch: PantryPatch = {}
    if (name.trim() && name.trim() !== item.name) patch.name = name.trim()
    const parN = Number(par)
    if (par.trim() !== '' && Number.isFinite(parN) && parN >= 0 && parN !== item.par) patch.par = parN
    if (category !== item.category) patch.category = category
    if (location !== item.location) patch.location = location
    if ((packageUnit.trim() || null) !== item.packageUnit) patch.packageUnit = packageUnit.trim() || null
    const pc = packageContains.trim() === '' ? null : Number(packageContains)
    if (pc !== item.packageContains && (pc === null || (Number.isFinite(pc) && pc > 0))) patch.packageContains = pc
    if (mode !== item.trackingMode) patch.trackingMode = mode
    if (Object.keys(patch).length === 0) {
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
