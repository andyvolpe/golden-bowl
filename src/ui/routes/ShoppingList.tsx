import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import type { FormEvent } from 'react'
import { fmtQty } from '@core/index'
import type { ShoppingLine } from '@core/index'
import { api, newClientId } from '../api/client'
import { Button, EmptyState, Icon, IconButton, PageHead, QuantityCell, Row, RowControl, SectionHead, Toolbar, useToast } from '../components'
import { announceShoppingChange, usePantry, useResource } from '../data'
import { cx } from '../lib/cx'
import { errorMessage } from '../lib/labels'
import { parseLine } from '../lib/parseLine'
import page from './page.module.css'
import styles from './ShoppingList.module.css'

const CHOICE_MS = 3000

type Group = { key: string; title: string; lines: ShoppingLine[] }

/** "For Chicken Paprikash" in a line's note names its recipe. */
const recipeOf = (line: ShoppingLine): string | null => /^for\s+(.+)$/i.exec(line.note ?? '')?.[1]?.trim() ?? null

function groupLines(open: ShoppingLine[]): Group[] {
  const low: ShoppingLine[] = []
  const hand: ShoppingLine[] = []
  const recipes = new Map<string, ShoppingLine[]>()
  for (const line of open) {
    const recipe = recipeOf(line)
    if (line.autoAdded && line.pantryItemId) low.push(line)
    else if (recipe) recipes.set(recipe, [...(recipes.get(recipe) ?? []), line])
    else hand.push(line)
  }
  const groups: Group[] = []
  if (low.length) groups.push({ key: 'low', title: 'Running low', lines: low })
  for (const [recipe, lines] of recipes) groups.push({ key: `recipe-${recipe}`, title: `For ${recipe}`, lines })
  if (hand.length) groups.push({ key: 'hand', title: 'Added by hand', lines: hand })
  return groups
}

export function ShoppingList() {
  const toast = useToast()
  const navigate = useNavigate()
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
        void api.shopping
          .bought(id, { restock: false })
          .then(announceShoppingChange)
          .catch(() => undefined)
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
      announceShoppingChange()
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
      announceShoppingChange()
      resource.refetch()
    } catch (err) {
      toast(errorMessage(err), 'clay')
    }
  }

  async function clearBought() {
    try {
      await api.shopping.clear()
      setLines((cur) => cur.filter((l) => !l.done))
      announceShoppingChange()
    } catch (e) {
      toast(errorMessage(e), 'clay')
    }
  }

  async function removeLine(line: ShoppingLine) {
    settle(line.id)
    try {
      await api.shopping.clear([line.id])
      setLines((cur) => cur.filter((l) => l.id !== line.id))
      announceShoppingChange()
    } catch (e) {
      toast(errorMessage(e), 'clay')
    }
  }

  async function copyText() {
    const open = lines.filter((l) => !l.done)
    const out = open.map((l) => (l.qty !== null ? `${fmtQty(l.qty, l.unit)} ${l.name}` : l.name)).join('\n')
    try {
      await navigator.clipboard.writeText(out)
      toast(`Copied ${open.length} ${open.length === 1 ? 'item' : 'items'}`)
    } catch {
      toast('Could not copy the list', 'clay')
    }
  }

  const open = lines.filter((l) => !l.done)
  const bought = lines.filter((l) => l.done)
  const groups = groupLines(open)
  const lede = open.length === 0 ? 'Nothing to buy.' : `${open.length} ${open.length === 1 ? 'item' : 'items'} to buy.`

  const row = (line: ShoppingLine, done: boolean) => (
    <LineRow
      key={line.id}
      line={line}
      checked={done || pending.has(line.id)}
      done={done}
      choice={!done && pending.has(line.id) && line.pantryItemId !== null}
      onToggle={() => toggle(line)}
      onRestock={() => void commit(line, true)}
      onRemove={() => void removeLine(line)}
    />
  )

  return (
    <>
      <PageHead title="List" lede={lede} />

      <form className={styles.add} onSubmit={add}>
        <input
          className={styles.addInput}
          aria-label="Add a line"
          placeholder="Add, like 3 lemons"
          autoComplete="off"
          enterKeyHint="done"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <Button type="submit" variant="quiet" disabled={!text.trim()}>
          Add
        </Button>
      </form>

      <Toolbar>
        <div className={page.actions}>
          <Button variant="bare" size="sm" onClick={() => void copyText()} disabled={open.length === 0}>
            Copy as text
          </Button>
          <Button variant="bare" size="sm" onClick={() => void clearBought()} disabled={bought.length === 0}>
            {bought.length > 0 ? `Clear ${bought.length} bought` : 'Clear bought'}
          </Button>
        </div>
      </Toolbar>

      {resource.error ? (
        <p role="alert" className={cx('t-small', page.error)}>
          {errorMessage(resource.error)}
        </p>
      ) : null}

      {!resource.loading && !resource.error && lines.length === 0 ? (
        <EmptyState
          title="Nothing to buy."
          action={
            <Button onClick={() => navigate('/pantry')}>
              <Icon name="jar" size={16} />
              Open the pantry
            </Button>
          }
        >
          Anything that runs low lands here. You can also add a line above.
        </EmptyState>
      ) : null}

      {groups.map((g) => (
        <section key={g.key} className={styles.group} aria-label={g.title}>
          <SectionHead note={g.lines.length}>{g.title}</SectionHead>
          {g.lines.map((line) => row(line, false))}
        </section>
      ))}

      {bought.length > 0 ? (
        <section className={styles.group} aria-label="In the cart">
          <SectionHead note={bought.length}>In the cart</SectionHead>
          {bought.map((line) => row(line, true))}
        </section>
      ) : null}
    </>
  )
}

function LineRow({
  line,
  checked,
  done,
  choice,
  onToggle,
  onRestock,
  onRemove,
}: {
  line: ShoppingLine
  checked: boolean
  done: boolean
  choice: boolean
  onToggle: () => void
  onRestock: () => void
  onRemove: () => void
}) {
  return (
    <Row className={cx(styles.line, done && styles.bought)}>
      <RowControl>
        <button
          type="button"
          role="checkbox"
          aria-checked={checked}
          aria-label={`Bought: ${line.name}`}
          disabled={done}
          className={cx(styles.check, checked && styles.checked)}
          onClick={onToggle}
        >
          <span className={styles.box} aria-hidden="true">
            {checked ? <Icon name="check" size={12} /> : null}
          </span>
        </button>
      </RowControl>
      <div className={styles.text}>
        <span className={cx(styles.name, checked && styles.struck)}>{line.name}</span>
        {line.note ? <span className={styles.note}>{line.note}</span> : null}
      </div>
      {line.qty !== null ? (
        <QuantityCell className={styles.qty} tone={done ? 'muted' : 'ink'}>
          {fmtQty(line.qty, line.unit)}
        </QuantityCell>
      ) : (
        <span />
      )}
      <RowControl>
        <IconButton aria-label={`Remove ${line.name}`} title="Remove" onClick={onRemove}>
          <Icon name="x" size={16} />
        </IconButton>
      </RowControl>
      {choice ? (
        <RowControl className={styles.choice}>
          <Button variant="quiet" size="sm" onClick={onRestock}>
            Add 1 package to pantry
          </Button>
        </RowControl>
      ) : null}
    </Row>
  )
}
