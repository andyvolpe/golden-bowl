import { useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { PantryCategory, lookupPackage, packageDefaultsFor } from '@core/index'
import type { Level, Location, TrackingMode } from '@core/index'
import { api, newClientId } from '../api/client'
import type { PantryAddBody } from '../api/client'
import { Button, Chip, Field, FractionPicker, LevelButtons, MicroLabel, Sheet, Spacer, useToast } from '../components'
import { usePantry } from '../data'
import { LOCATIONS, UNITS, errorMessage, words } from '../lib/labels'
import page from './page.module.css'
import styles from './AddItemSheet.module.css'

const LEVEL_PACKAGES = ['jar', 'bottle', 'bag', 'box', 'can', 'tube']
const CATEGORIES = PantryCategory.options

export function AddItemSheet({ open, onClose, initialName }: { open: boolean; onClose: () => void; initialName?: string }) {
  // The form, and with it the sheet, mounts only while open so every opening starts clean.
  return open ? <AddForm key={initialName ?? ''} onClose={onClose} initialName={initialName} /> : null
}

function AddForm({ onClose, initialName = '' }: { onClose: () => void; initialName?: string }) {
  const { upsert } = usePantry()
  const toast = useToast()
  const [name, setName] = useState(initialName)
  const [category, setCategory] = useState<PantryCategory>('pantry')
  const [location, setLocation] = useState<Location>('pantry')
  const [mode, setMode] = useState<TrackingMode>('quantity')
  const modeTouched = useRef(false)
  const [unit, setUnit] = useState('g')
  const [qty, setQty] = useState<number | null>(null)
  const [par, setPar] = useState('')
  const [levelPackage, setLevelPackage] = useState('jar')
  const [level, setLevel] = useState<Level>('full')
  /** Non-null once the owner opens the package fields. */
  const [custom, setCustom] = useState<{ unit: string; contains: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const suggestion = useMemo(
    () => (name.trim() ? lookupPackage(name, category, unit) : null),
    [name, category, unit],
  )
  const customContains = custom ? Number(custom.contains) : NaN
  const pkg = custom
    ? custom.unit.trim() && customContains > 0
      ? { unit: custom.unit.trim(), contains: customContains }
      : null
    : suggestion
  const assumed = custom === null && suggestion !== null

  function pickCategory(c: PantryCategory) {
    setCategory(c)
    if (!modeTouched.current) setMode(packageDefaultsFor(c).trackingMode)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed || busy) return
    setBusy(true)
    setError(null)
    const base = { name: trimmed, category, location, tags: [] as string[], clientId: newClientId() }
    // When the package is still an assumption, send none and let the server resolve it, so the
    // assumption is recorded in the adjustment's note.
    const body: PantryAddBody =
      mode === 'level'
        ? {
            ...base,
            trackingMode: 'level',
            unit: '',
            qty: 0,
            par: 0,
            level,
            packageUnit: levelPackage,
            packageContains: 1,
          }
        : {
            ...base,
            trackingMode: 'quantity',
            unit,
            qty: qty ?? 0,
            par: Number(par) > 0 ? Number(par) : 0,
            packageUnit: custom ? (pkg?.unit ?? null) : null,
            packageContains: custom ? (pkg?.contains ?? null) : null,
          }
    try {
      const result = await api.pantry.add(body)
      upsert(result.item)
      toast(`Added ${trimmed}`)
      onClose()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="Add item"
      lede="Name it, say how much is there, and cooking will keep the count."
      foot={
        <>
          <Button variant="quiet" onClick={onClose}>
            Cancel
          </Button>
          <Spacer />
          <Button type="submit" form="add-item-form" disabled={busy || name.trim() === ''}>
            Add item
          </Button>
        </>
      }
    >
    <form id="add-item-form" className={styles.form} onSubmit={submit}>
      <Field label="Name" autoFocus autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />

      <div className={styles.row2}>
        <Field as="select" label="Category" value={category} onChange={(e) => pickCategory(e.target.value as PantryCategory)}>
          {CATEGORIES.map((c) => (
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

      <div className={styles.group}>
        <MicroLabel>Tracking</MicroLabel>
        <div className={styles.chips}>
          {(['quantity', 'level'] as const).map((m) => (
            <Chip
              key={m}
              selected={mode === m}
              onClick={() => {
                modeTouched.current = true
                setMode(m)
              }}
            >
              {words(m)}
            </Chip>
          ))}
        </div>
      </div>

      {mode === 'quantity' ? (
        <>
          <div className={styles.row2}>
            <Field as="select" label="Unit" value={unit} onChange={(e) => setUnit(e.target.value)}>
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u === '' ? 'count' : u}
                </option>
              ))}
            </Field>
            <Field
              label="Par"
              inputMode="decimal"
              autoComplete="off"
              value={par}
              onChange={(e) => setPar(e.target.value)}
              hint="Low at or below this."
            />
          </div>

          <div className={styles.group}>
            <MicroLabel>How much is there</MicroLabel>
            <FractionPicker
              unit={unit}
              packageUnit={pkg?.unit ?? null}
              packageContains={pkg?.contains ?? null}
              assumed={assumed}
              onEditPackage={() => setCustom({ unit: suggestion?.unit ?? '', contains: String(suggestion?.contains ?? '') })}
              value={qty}
              onChange={setQty}
            />
          </div>

          {custom ? (
            <div className={styles.row2}>
              <Field
                label="Package unit"
                autoComplete="off"
                placeholder="bottle"
                value={custom.unit}
                onChange={(e) => setCustom({ ...custom, unit: e.target.value })}
              />
              <Field
                label={`Package contains${unit ? `, ${unit}` : ''}`}
                inputMode="decimal"
                autoComplete="off"
                value={custom.contains}
                onChange={(e) => setCustom({ ...custom, contains: e.target.value })}
              />
            </div>
          ) : suggestion === null ? (
            <button
              type="button"
              className={`t-small ${styles.addPackage}`}
              onClick={() => setCustom({ unit: '', contains: '' })}
            >
              No package size known, tap to add one
            </button>
          ) : null}
        </>
      ) : (
        <>
          <Field as="select" label="Package" value={levelPackage} onChange={(e) => setLevelPackage(e.target.value)}>
            {LEVEL_PACKAGES.map((p) => (
              <option key={p} value={p}>
                {words(p)}
              </option>
            ))}
          </Field>
          <div className={styles.group}>
            <MicroLabel>Level</MicroLabel>
            <LevelButtons value={level} onChange={setLevel} />
          </div>
        </>
      )}

      {error ? (
        <p role="alert" className={`t-small ${page.error}`}>
          {error}
        </p>
      ) : null}
    </form>
    </Sheet>
  )
}
