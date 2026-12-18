/**
 * One pantry item. A sentence says how it stands; one line takes a number or a level; the
 * settings are words you press to change; the history is a list of lines you can undo.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import { fmtAmt, fmtQty, isCount, levelFromQty, matchItem, PantryCategory, pluralUnit, roundUnit, singularName, toldInItemUnit, unitOf } from '@core/index'
import type { Adjustment, Level, Location, PantryItem } from '@core/index'
import { api, newClientId } from '../api/client'
import type { PantryPatch } from '../api/client'
import { announceShoppingChange, submitAdjustment, useAckCount, usePantry, useResource } from '../data'
import { useQueue } from '../data/queue'
import { useToast } from '../components'
import { cx } from '../lib/cx'
import { LOCATIONS, errorMessage, itemStatus, quantityText, stepFor, words } from '../lib/labels'
import { relativeTime } from '../lib/time'
import { Editable, Foot, Head, Layer, Tell, Word, useHour } from './shared'
import { Icon } from './Icon'
import styles from './sentence.module.css'

const LEVELS: Level[] = ['full', 'half', 'low', 'out']
const SOURCE_WORD = { ui: 'in the app', mcp: 'by Claude', seed: 'seeded' } as const
const MINUS = '−'

export function Item() {
  const { id = '' } = useParams()
  const { now, field } = useHour()
  const navigate = useNavigate()
  const { items, loading, adjust, upsert, remove } = usePantry()
  const item = items.find((i) => i.id === id)
  const history = useResource(() => api.pantry.history(id), [id])
  const queue = useQueue()
  const [reply, setReply] = useState<ReactNode>(null)
  const toast = useToast()
  const [unitPick, setUnitPick] = useState<string | null>(null)
  const [unitText, setUnitText] = useState('')

  // History only changes once the queue is acked, so refetch then, not on the tap.
  const acks = useAckCount()
  const seenAcks = useRef(acks)
  const refetchHistory = history.refetch
  useEffect(() => {
    if (acks === seenAcks.current) return
    seenAcks.current = acks
    refetchHistory()
  }, [acks, refetchHistory])

  const settled = !queue.entries.some((e) => e.input.pantryItemId === id && (e.state === 'pending' || e.state === 'sent'))
  const levelAfter = useMemo(() => {
    const m = new Map<number, Level>()
    if (!item || item.trackingMode !== 'level' || !settled) return m
    let qty = item.qty
    for (const row of history.data ?? []) {
      m.set(row.id, levelFromQty(qty))
      qty -= row.delta
    }
    return m
  }, [item, settled, history.data])

  if (!item) {
    return (
      <Layer field={field}>
        <Head now={now} right={<Word to="/">Home</Word>} />
        {loading ? null : (
          <>
            <p className={styles.sentence}>Item not found.</p>
            <p className={styles.actions}>
              <Word to="/#pantry">Pantry</Word>
            </p>
          </>
        )}
      </Layer>
    )
  }

  const st = itemStatus(item)
  const isLevel = item.trackingMode === 'level'
  const step = stepFor(item)
  const standing = st === 'out' ? 'Out.' : st === 'low' ? 'Running low.' : 'In stock.'
  const pkgSize = item.packageContains !== null && item.packageContains > 0 ? item.packageContains : null
  const unitWord = item.unit ? (isCount(item.unit) ? pluralUnit(item.unit, 2) : item.unit) : 'whole ones'

  async function patch(p: Omit<PantryPatch, 'clientId'>) {
    try {
      const updated = await api.pantry.update(item!.id, { ...p, clientId: newClientId() })
      upsert(updated)
      setReply(null)
    } catch (e) {
      setReply(<>{errorMessage(e)}</>)
    }
  }

  /** The line takes a level word, a bare number to set, or "+3" / "-3" to move by. */
  async function tell(text: string) {
    const t = text.trim().toLowerCase()
    if (isLevel) {
      const lv = LEVELS.find((l) => l === t)
      if (!lv) {
        setReply(<>Say full, half, low or out.</>)
        return
      }
      await adjust(item!.id, { level: lv, reason: 'correction' })
      setReply(<>Noted, {lv}.</>)
      return
    }
    const m = /^([+-]?)\s*(\d+(?:\.\d+)?)\s*([a-z ]*)$/.exec(t)
    if (!m) {
      setReply(<>Give me a number, such as 6, +2 or {MINUS}1.</>)
      return
    }
    const n = Number(m[2])
    const tail = (m[3] ?? '').trim()
    if (tail) {
      // "5 onions" or "8 stalks" on an item held in grams: the owner says what they have, the unit follows.
      const [first = '', ...rest] = tail.split(/\s+/)
      // "2 sticks" on an item whose package is a stick: the package says how much that is.
      if (item!.packageUnit && singularName(first) === singularName(item!.packageUnit)) {
        const pkgName = rest.join(' ')
        if (!pkgName || pkgName === 'of' || matchItem([item!], pkgName.replace(/^of\s+/, '')) !== null) {
          const told = toldInItemUnit(item!, n, first)
          if (told) {
            const said = `${told.note ?? fmtQty(n, first)}, ${fmtQty(told.amount, item!.unit)}`
            const note = told.note ?? undefined
            if (m[1] === '+') {
              await adjust(item!.id, { delta: told.amount, reason: 'restocked', ...(note ? { note } : {}) })
              setReply(<>Added {said}.</>)
            } else if (m[1] === '-') {
              const took = Math.min(told.amount, item!.qty)
              await adjust(item!.id, { delta: -took, reason: 'used', ...(note ? { note } : {}) })
              setReply(<>Took {said}.</>)
            } else {
              await adjust(item!.id, { qty: told.amount, reason: 'correction', ...(note ? { note } : {}) })
              setReply(<>Set to {said}.</>)
            }
            return
          }
        }
      }
      const u = unitOf(first)
      const unit = u ?? ''
      const name = (u === null ? [first, ...rest] : rest).join(' ')
      const namesThis = !name || name === 'whole' || matchItem([item!], name) !== null
      if (!namesThis) {
        setReply(<>A number, or a number and a unit, such as 6, +2 or 8 stalks.</>)
        return
      }
      if (isCount(unit) && !Number.isInteger(n)) {
        setReply(<>Whole numbers for {unit ? pluralUnit(unit, 2) : 'whole ones'}.</>)
        return
      }
      if (unit !== item!.unit) {
        if (m[1]) {
          setReply(<>Held in {item!.unit || 'whole ones'}. Say {fmtQty(n, unit)} without the sign to {isCount(unit) ? 'count' : 'measure'} it that way instead.</>)
          return
        }
        await changeUnit(unit, String(n))
        return
      }
    }
    if (isCount(item!.unit) && !Number.isInteger(n)) {
      setReply(<>Whole numbers for {item!.unit || item!.name.toLowerCase()}.</>)
      return
    }
    if (m[1] === '+') {
      await adjust(item!.id, { delta: n, reason: 'restocked' })
      setReply(<>Added {fmtQty(n, item!.unit)}.</>)
    } else if (m[1] === '-') {
      await adjust(item!.id, { delta: -Math.min(n, item!.qty), reason: 'used' })
      setReply(<>Took {fmtQty(Math.min(n, item!.qty), item!.unit)}.</>)
    } else {
      await adjust(item!.id, { qty: n, reason: 'correction' })
      setReply(<>Set to {fmtQty(n, item!.unit)}.</>)
    }
  }

  /** Removal is common and undoable, so there is no dialog: a toast with Undo for six seconds. */
  async function removeFromPantry() {
    const it = item!
    try {
      await api.pantry.archive(it.id)
      remove(it.id)
      navigate('/#pantry', { replace: true })
      toast(`Removed ${it.name}. Its history stays.`, {
        undo: async () => {
          const back = await api.pantry.restore(it.id)
          upsert(back)
        },
      })
    } catch (e) {
      setReply(<>{errorMessage(e)}</>)
    }
  }

  /** "Count by stalk instead": one correction row, par and package cleared. */
  async function changeUnit(unit: string, text: string) {
    const n = Number(text.trim())
    if (!Number.isFinite(n) || n < 0) {
      setReply(<>How many do you have now? A whole number.</>)
      return
    }
    if (isCount(unit) && !Number.isInteger(n)) {
      setReply(<>Whole numbers for {unit ? pluralUnit(unit, 2) : 'whole ones'}.</>)
      return
    }
    try {
      const updated = await api.pantry.changeUnit(item!.id, { unit, qty: n, clientId: newClientId() })
      upsert(updated)
      refetchHistory()
      setUnitPick(null)
      setUnitText('')
      setReply(<>Now {isCount(unit) ? 'counted' : 'measured'} {unit === 'g' ? 'in grams' : unit === 'ml' ? 'in millilitres' : unit ? `by the ${unit}` : 'one by one'}. Set a par if you want it to count as low.</>)
    } catch (e) {
      setReply(<>{errorMessage(e)}</>)
    }
  }

  async function putOnList() {
    await api.shopping.add([{ name: item!.name, qty: null, pantryItemId: item!.id, note: 'From the pantry' }])
    announceShoppingChange()
    setReply(<>On the list.</>)
  }

  // Units a cook counts this kind of thing in, offered for an item held in g or ml.
  const countWords: { unit: string; word: string }[] = (
    item.category === 'produce'
      ? ['stalk', '', 'head', 'bunch']
      : item.category === 'meat'
        ? ['pack', 'slice', 'piece']
        : item.category === 'dairy' || item.category === 'pantry' || item.category === 'baking' || item.category === 'breakfast'
          ? ['pack', 'carton', 'can', 'jar', 'bottle', 'bag', 'box']
          : ['', 'pack', 'bag', 'box']
  ).map((u) => ({ unit: u, word: u ? `by the ${u}` : 'one by one' }))
  const offerCounts = !isLevel && (item.unit === 'g' || item.unit === 'ml')

  const restocks =
    pkgSize === null || isLevel
      ? []
      : [
          { word: 'Added a package', of: 1 },
          { word: 'Added half a package', of: 0.5 },
        ]
          .map((r) => ({ ...r, delta: roundUnit(pkgSize * r.of, item.unit), raw: pkgSize * r.of }))
          .filter((r) => r.delta > 0 && (!isCount(item.unit) || Number.isInteger(r.raw)))

  return (
    <Layer field={field}>
      <Head now={now} right={<Word to="/#pantry">Pantry</Word>} />

      <section className={styles.lead}>
        <p className={styles.eyebrow}>
          {words(item.category)} · in the {item.location}
        </p>
        <h1 className={styles.sentence}>
          <em>{item.name}</em>
          {isLevel ? `, ${quantityText(item)}.` : `, ${quantityText(item)}.`}
        </h1>
        <p className={styles.aside}>
          {standing}
          {!isLevel && item.par > 0 ? ` Low at ${fmtQty(item.par, item.unit)}.` : ''}
          {!isLevel && item.par === 0 ? ' No par set, so it never counts as low.' : ''}
        </p>
        <p className={styles.actions}>
          {isLevel ? (
            LEVELS.map((lv, i) => (
              <span key={lv}>
                {i > 0 ? <span className={styles.sep}> · </span> : null}
                <Word className={cx(levelFromQty(item.qty) === lv && styles.chosen)} onClick={() => void adjust(item.id, { level: lv, reason: 'correction' })}>
                  {lv}
                </Word>
              </span>
            ))
          ) : (
            <>
              <Word className={styles.primary} onClick={() => void adjust(item.id, { delta: -Math.min(step, item.qty), reason: 'used' })} disabled={item.qty <= 0}>
                Used {fmtAmt(step, item.unit)}
              </Word>
              <span className={styles.sep}> · </span>
              <Word onClick={() => void adjust(item.id, { delta: step, reason: 'restocked' })}>Added {fmtAmt(step, item.unit)}</Word>
              {restocks.map((r) => (
                <span key={r.word}>
                  <span className={styles.sep}> · </span>
                  <Word
                    onClick={() =>
                      void adjust(item.id, { delta: r.delta, reason: 'restocked', note: `restocked ${r.of === 1 ? '1' : '½'} ${item.packageUnit || 'package'}` })
                    }
                  >
                    {r.word}
                  </Word>
                </span>
              ))}
              {item.qty > 0 ? (
                <>
                  <span className={styles.sep}> · </span>
                  <Word onClick={() => void adjust(item.id, { delta: -item.qty, reason: 'used' })}>All gone</Word>
                </>
              ) : null}
            </>
          )}
        </p>
        <p className={styles.hints}>
          <Word onClick={() => void removeFromPantry()}>remove from pantry</Word>
        </p>
      </section>

      <Tell
        onTell={tell}
        reply={reply}
        placeholder={isLevel ? 'full, half, low or out' : offerCounts ? `Set amount in ${unitWord}, or say how many` : isCount(item.unit) ? `How many${item.unit ? ` ${pluralUnit(item.unit, 2)}` : ''} do you have now?` : `Set amount, in ${unitWord}`}
        label={`Set the ${isLevel ? 'level' : 'quantity'} of ${item.name}`}
        examples={isLevel ? [] : ['6', '+2', `${MINUS}1`]}
      />

      <section id="details" className={styles.part}>
        <h2 className={styles.caps}><Icon name="tin" />Details</h2>
        <p className={styles.facts}>
          Name: <Editable label="Name" value={item.name} onSave={(v) => (v.trim() && v.trim() !== item.name ? patch({ name: v.trim() }) : undefined)} />. Location:{' '}
          <Editable
            label="Location"
            value={item.location}
            options={LOCATIONS.map((l) => ({ value: l, text: l }))}
            onSave={(v) => (v !== item.location ? patch({ location: v as Location }) : undefined)}
          />
          . Category:{' '}
          <Editable
            label="Category"
            value={item.category}
            options={PantryCategory.options.map((c) => ({ value: c, text: words(c).toLowerCase() }))}
            onSave={(v) => (v !== item.category ? patch({ category: v as PantryCategory }) : undefined)}
          />
          .{' '}
          {isLevel ? (
            <>
              Tracked by level, never deducted by a cook.{' '}
              <Word onClick={() => patch({ trackingMode: 'quantity', unit: 'g' })}>Switch to quantity tracking</Word>.
            </>
          ) : (
            <>
              Low at{' '}
              <Editable
                label="Par"
                value={item.par > 0 ? fmtQty(item.par, item.unit) : ''}
                placeholder="no par"
                inputMode="decimal"
                onSave={(v) => {
                  const n = Number(v.replace(/[^\d.]/g, ''))
                  return Number.isFinite(n) && n >= 0 && n !== item.par ? patch({ par: n }) : undefined
                }}
              />
              . Package:{' '}
              <Editable
                label="Package"
                value={item.packageUnit ? `1 ${item.packageUnit}${pkgSize ? ` of ${fmtQty(pkgSize, item.unit)}` : ''}` : ''}
                placeholder="no package set"
                onSave={(v) => {
                  // "1 bag of 500 g", "bag 500", "bag", or blank to clear.
                  const t = v.trim().toLowerCase()
                  if (!t) return patch({ packageUnit: null, packageContains: null })
                  const m = /^(?:1\s+)?([a-z]+)(?:\s+(?:of\s+)?(\d+(?:\.\d+)?))?/.exec(t)
                  if (!m) return undefined
                  return patch({ packageUnit: m[1]!, packageContains: m[2] ? Number(m[2]) : null })
                }}
              />
              . Unit: {unitWord}. <Word onClick={() => patch({ trackingMode: 'level' })}>Switch to level tracking</Word>.
            </>
          )}
        </p>
        {offerCounts ? (
          <p className={styles.runQuiet}>
            Count it instead:{' '}
            {countWords.map((c, k) => (
              <span key={c.unit || 'each'}>
                {k > 0 ? <span className={styles.dot}> · </span> : null}
                <Word onClick={() => { setUnitPick(c.unit); setUnitText(''); setReply(null) }}>{c.word}</Word>
              </span>
            ))}
            <span className={styles.dot}> · </span>
            <Word onClick={() => { setUnitPick('other'); setUnitText(''); setReply(null) }}>another unit</Word>.
            {unitPick !== null ? (
              <form
                className={styles.dayForm}
                onSubmit={(e) => {
                  e.preventDefault()
                  if (unitPick === 'other') {
                    const m = /^([a-z]+)\s+(\d+(?:\.\d+)?)$/.exec(unitText.trim().toLowerCase())
                    if (!m) {
                      setReply(<>Say the unit then the count, such as can 4.</>)
                      return
                    }
                    void changeUnit(m[1]!, m[2]!)
                  } else void changeUnit(unitPick, unitText)
                }}
              >
                <input
                  className={styles.dayInput}
                  aria-label={unitPick === 'other' ? 'Unit and count' : 'How many you have now'}
                  placeholder={unitPick === 'other' ? 'unit and count, such as can 4' : `How many ${unitPick ? pluralUnit(unitPick, 2) : 'whole ones'} do you have now?`}
                  inputMode={unitPick === 'other' ? 'text' : 'numeric'}
                  value={unitText}
                  autoFocus
                  autoComplete="off"
                  enterKeyHint="done"
                  onChange={(e) => setUnitText(e.target.value)}
                />
              </form>
            ) : null}
          </p>
        ) : null}
        <p className={styles.runQuiet}>
          <Word to={`/pick?using=${encodeURIComponent(item.id)}`}>Cook with this</Word>
          <span className={styles.dot}> · </span>
          <Word onClick={() => void putOnList()}>Add to list</Word>
          <span className={styles.dot}> · </span>
          <Word onClick={() => void removeFromPantry()}>Remove from pantry</Word>
          <span className={styles.muted}>, its history stays and recipes still name it.</span>
        </p>
      </section>

      <section id="history" className={styles.part}>
        <h2 className={styles.caps}><Icon name="calendar" />History</h2>
        {history.error ? <p className={cx(styles.runQuiet, styles.flagWord)}>{errorMessage(history.error)}</p> : null}
        {history.data && history.data.length === 0 ? <p className={styles.runQuiet}>Nothing yet.</p> : null}
        {history.data && history.data.length ? (
          <ul className={styles.lines}>
            {history.data.map((row) => (
              <HistoryLine key={row.id} row={row} item={item} isLevel={isLevel} levelAfter={levelAfter.get(row.id) ?? null} />
            ))}
          </ul>
        ) : null}
      </section>

      <Foot
        parts={[
          { id: 'details', label: 'Details' },
          { id: 'history', label: 'History', count: history.data?.length },
        ]}
      />
    </Layer>
  )
}

function HistoryLine({ row, item, isLevel, levelAfter }: { row: Adjustment; item: PantryItem; isLevel: boolean; levelAfter: Level | null }) {
  const { upsert } = usePantry()
  const [busy, setBusy] = useState(false)
  const [undone, setUndone] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const now = useMemo(() => new Date(), [])

  async function undo() {
    setBusy(true)
    setUndone(true)
    try {
      const result = await submitAdjustment(
        item.id,
        { delta: -row.delta, reason: 'correction', note: `Undo of ${row.reason}, ${row.delta < 0 ? MINUS : '+'}${fmtQty(Math.abs(row.delta), item.unit)}` },
        item.qty,
      )
      upsert(result.item)
    } catch (e) {
      setUndone(false)
      setError(errorMessage(e))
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
      : `${row.delta > 0 ? '+' : MINUS}${fmtQty(Math.abs(row.delta), row.unit)}`

  return (
    <li className={cx(styles.line, styles.lineStatic)}>
      <span>
        <span className={styles.lineWhen}>{relativeTime(row.at, now)}</span>
        <span className={styles.lineName}>
          {' '}
          {row.reason}, {amount}
        </span>
        <span className={styles.lineMuted}> {SOURCE_WORD[row.source] ?? ''}</span>
        {row.note ? <span className={styles.lineNote}>{row.note}</span> : null}
        {error ? <span className={cx(styles.lineNote, styles.flagWord)}>{error}</span> : null}
      </span>
      <span className={styles.lineAmount}>
        {row.delta === 0 ? null : undone ? (
          <span className={styles.muted}>undone</span>
        ) : (
          <Word onClick={() => void undo()} disabled={busy}>
            undo
          </Word>
        )}
      </span>
    </li>
  )
}
