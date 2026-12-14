import { isCount, unitOf } from '@core/index'

export { matchItem, unitOf } from '@core/index'

/** "3 lemons" is qty 3, name lemons. "500 g flour" is qty 500, unit g, name flour. */
export function parseLine(text: string): { name: string; qty: number | null; unit: string; error?: string } {
  const t = text.trim()
  const m = /^(\d+(?:\.\d+)?)\s+(.+)$/.exec(t)
  if (!m) return { name: t, qty: null, unit: '' }
  const qty = Number(m[1])
  const rest = (m[2] ?? '').trim()
  const [first = '', ...others] = rest.split(/\s+/)
  const tail = others.join(' ')
  const unit = tail ? unitOf(first) : null
  const parsed = unit === null ? { name: rest, qty, unit: '' } : { name: tail, qty, unit }
  // Countable things are whole: 3 lemons, never 2.5.
  if (isCount(parsed.unit) && !Number.isInteger(qty)) {
    return { ...parsed, error: `Whole numbers for ${parsed.unit || parsed.name}` }
  }
  return parsed
}
