import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { UNIT_FAMILIES, fmtQty, isCount, normalizeUnit } from '@core/index'
import type { ShoppingLine } from '@core/index'
import { api, newClientId } from '../api/client'
import { Button, Field, MicroLabel, QuantityCell, Row, RowControl, useToast } from '../components'
import { usePantry, useResource } from '../data'
import { errorMessage } from '../lib/labels'
import page from './page.module.css'
import styles from './ShoppingList.module.css'

const KNOWN_UNITS = new Set([...UNIT_FAMILIES.mass, ...UNIT_FAMILIES.volume, ...UNIT_FAMILIES.count])
const CHOICE_MS = 3000

const COUNT_ALIASES = ['ct', 'each', 'pcs', 'pc', 'piece', 'pieces']

/** The known unit a word names, '' for count aliases, or null when it is not a unit. */
function toUnit(word: string): string | null {
  const w = word.toLowerCase()
  if (COUNT_ALIASES.includes(w)) return normalizeUnit(w)
  const candidates = [w]
  if (w.endsWith('s')) candidates.push(w.slice(0, -1))
  if (w.endsWith('es')) candidates.push(w.slice(0, -2))
  return candidates.find((c) => c !== '' && KNOWN_UNITS.has(c)) ?? null
}

/** "3 lemons" is qty 3, name lemons. "2 cans tomatoes" is qty 2, unit can, name tomatoes. */
export function parseLine(text: string): { name: string; qty: number | null; unit: string; error?: string } {
  const t = text.trim()
  const m = /^(\d+(?:\.\d+)?)\s+(.+)$/.exec(t)
  if (!m) return { name: t, qty: null, unit: '' }
  const qty = Number(m[1])
  const rest = (m[2] ?? '').trim()
  const [first = '', ...others] = rest.split(/\s+/)
  const tail = others.join(' ')
  const unit = tail ? toUnit(first) : null
  const parsed = unit === null ? { name: rest, qty, unit: '' } : { name: tail, qty, unit }
  // Countable things are whole: 3 lemons, never 2.5.
  if (isCount(parsed.unit) && !Number.isInteger(qty)) {
    return { ...parsed, error: `Whole numbers for ${parsed.unit || parsed.name}` }
  }
  return parsed
}

export function ShoppingList() {
  const toast = useToast()
  const { upsert } = usePantry()
  const resource = useResource(() => api.shopping.list({ includeDone: true }), [])
  const [lines, setLines] = useState<ShoppingLine[]>([])
  const [text, setText] = useState('')
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set())
  const timers = useRef(new Map<string, number>())
  const pendingLines = useRef(new Map<string, ShoppingLine>())

  useEffect(() => {
    if (resource.data) setLines(resource.data)
  }, [resource.data])

  // A navigation away commits any line still inside its three second window.
  useEffect(() => {
    const t = timers.current
    const p = pendingLines.current
    return () => {
      for (const [id, timer] of t) {
        window.clearTimeout(timer)
        void api.shopping.bought(id, { restock: false }).catch(() => undefined)
      }
      t.clear()
      p.clear()
    }
  }, [])

  function settle(id: string) {
    window.clearTimeout(timers.current.get(id))
    timers.current.delete(id)
    pendingLines.current.delete(id)
    setPending((cur) => {
      const next = new Set(cur)
      next.delete(id)
      return next
    })
  }

  async function commit(line: ShoppingLine, restock: boolean) {
    settle(line.id)
    try {
      const res = await api.shopping.bought(
        line.id,
        restock ? { restock: true, clientId: newClientId() } : { restock: false },
      )
      setLines((cur) => cur.map((l) => (l.id === line.id ? res.line : l)))
      if (res.adjustment) upsert(res.adjustment.item)
      if (restock) toast('Added 1 package to pantry')
    } catch (e) {
      toast(errorMessage(e), 'clay')
    }
  }

  function toggle(line: ShoppingLine) {
    if (line.done) return
    if (pending.has(line.id)) {
      settle(line.id)
      return
    }
    if (!line.pantryItemId) {
      void commit(line, false)
      return
    }
    pendingLines.current.set(line.id, line)
    setPending((cur) => new Set(cur).add(line.id))
    timers.current.set(
      line.id,
      window.setTimeout(() => void commit(line, false), CHOICE_MS),
    )
  }

  async function add(e: FormEvent) {
    e.preventDefault()
    if (!text.trim()) return
    const parsed = parseLine(text)
    if (parsed.error) {
      toast(parsed.error, 'clay')
      return
    }
    try {
      await api.shopping.add([{ name: parsed.name, qty: parsed.qty, unit: parsed.unit }])
      setText('')
      resource.refetch()
    } catch (err) {
      toast(errorMessage(err), 'clay')
    }
  }

  async function clearBought() {
    try {
      await api.shopping.clear()
      setLines((cur) => cur.filter((l) => !l.done))
    } catch (e) {
      toast(errorMessage(e), 'clay')
    }
  }

  const open = lines.filter((l) => !l.done)
  const bought = lines.filter((l) => l.done)

  return (
    <>
      <h1 className={`t-display-2 ${page.title}`}>Shopping list</h1>

      <form className={styles.add} onSubmit={add}>
        <Field
          aria-label="Add a line"
          placeholder="Add a line, like 3 lemons"
          autoComplete="off"
          enterKeyHint="done"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </form>

      {resource.error ? <p className={`t-small ${page.error}`} style={{ marginTop: 'var(--s-5)' }}>{errorMessage(resource.error)}</p> : null}
      {!resource.loading && !resource.error && lines.length === 0 ? (
        <p className={`t-body ${page.empty}`} style={{ marginTop: 'var(--s-6)' }}>The list is empty.</p>
      ) : null}

      {open.length > 0 ? (
        <section className={page.section} aria-label="Open lines">
          {open.map((line) => (
            <LineRow
              key={line.id}
              line={line}
              checked={pending.has(line.id)}
              choice={pending.has(line.id) && line.pantryItemId !== null}
              onToggle={() => toggle(line)}
              onRestock={() => void commit(line, true)}
            />
          ))}
        </section>
      ) : null}

      {bought.length > 0 ? (
        <section className={styles.bought} aria-labelledby="bought-h">
          <div className={page.sectionHead}>
            <MicroLabel as="h2" id="bought-h">
              Bought
            </MicroLabel>
            <Button variant="quiet" onClick={() => void clearBought()}>
              Clear bought
            </Button>
          </div>
          {bought.map((line) => (
            <LineRow key={line.id} line={line} checked done choice={false} onToggle={() => undefined} onRestock={() => undefined} />
          ))}
        </section>
      ) : null}
    </>
  )
}

function LineRow({
  line,
  checked,
  done = false,
  choice,
  onToggle,
  onRestock,
}: {
  line: ShoppingLine
  checked: boolean
  done?: boolean
  choice: boolean
  onToggle: () => void
  onRestock: () => void
}) {
  return (
    <Row className={styles.line}>
      <RowControl>
        <button
          type="button"
          role="checkbox"
          aria-checked={checked}
          aria-label={`Bought: ${line.name}`}
          disabled={done}
          className={`${styles.check} ${checked ? styles.checked : ''}`}
          onClick={onToggle}
        >
          <span className={styles.box} aria-hidden="true">
            {checked ? (
              <svg viewBox="0 0 12 12" width="12" height="12" focusable="false">
                <path d="M2.5 6.2l2.4 2.4 4.6-5" stroke="currentColor" strokeWidth="1.6" fill="none" />
              </svg>
            ) : null}
          </span>
        </button>
      </RowControl>
      <div className={styles.text}>
        <span className={`t-body ${checked || done ? styles.done : ''}`}>{line.name}</span>
        {line.note ? <span className={`t-small ${styles.note}`}>{line.note}</span> : null}
      </div>
      {line.qty !== null ? (
        <QuantityCell className={styles.qty} tone={done ? 'muted' : 'ink'}>
          {fmtQty(line.qty, line.unit)}
        </QuantityCell>
      ) : (
        <span />
      )}
      {choice ? (
        <RowControl className={styles.choice}>
          <Button variant="quiet" onClick={onRestock}>
            Add 1 package to pantry
          </Button>
        </RowControl>
      ) : null}
    </Row>
  )
}
