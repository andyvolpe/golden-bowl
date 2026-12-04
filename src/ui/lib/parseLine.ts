import { UNIT_FAMILIES, isCount, normalizeUnit } from '@core/index'

const KNOWN_UNITS = new Set([...UNIT_FAMILIES.mass, ...UNIT_FAMILIES.volume, ...UNIT_FAMILIES.count])
const COUNT_ALIASES = ['ct', 'each', 'pcs', 'pc']

/** The known unit a word names, '' for count aliases, or null when it is not a unit. */
export function unitOf(word: string): string | null {
  const w = word.toLowerCase()
  if (COUNT_ALIASES.includes(w)) return normalizeUnit(w)
  const candidates = [w]
  if (w.endsWith('s')) candidates.push(w.slice(0, -1))
  if (w.endsWith('es')) candidates.push(w.slice(0, -2))
  return candidates.find((c) => c !== '' && KNOWN_UNITS.has(c)) ?? null
}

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

const singular = (w: string): string => w.replace(/ies$/, 'y').replace(/(ch|sh|s|x|z)es$/, '$1').replace(/s$/, '')

/**
 * The pantry item a typed name means: "onions" is Yellow onions, "carrots" is Carrots and not
 * Baby carrots. Exact name first, then the same name in the other number, then the one item whose
 * name ends with the typed words. Null when nothing fits or two items do.
 */
export function matchItem<T extends { name: string }>(items: T[], name: string): T | null {
  const want = name.trim().toLowerCase()
  if (!want) return null
  const exact = items.find((i) => i.name.toLowerCase() === want)
  if (exact) return exact
  const wantWords = want.split(/\s+/).map(singular).join(' ')
  const same = items.filter((i) => i.name.toLowerCase().split(/\s+/).map(singular).join(' ') === wantWords)
  if (same.length === 1) return same[0]!
  const ends = items.filter((i) => {
    const words = i.name.toLowerCase().split(/\s+/).map(singular)
    const n = wantWords.split(' ').length
    return words.length > n && words.slice(-n).join(' ') === wantWords
  })
  return ends.length === 1 ? ends[0]! : null
}
