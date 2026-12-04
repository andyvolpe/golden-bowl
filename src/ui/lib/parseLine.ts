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
const norm = (name: string): string => name.trim().toLowerCase().split(/\s+/).map(singular).join(' ')

/**
 * The pantry item a typed name means: "onions" is Yellow onions, "carrots" is Carrots and not
 * Baby carrots. Tiers, each tried on items still in the pantry before removed ones: the exact
 * name, the same name in the other number, then the one item whose name ends with the typed
 * words. Null when nothing fits or two items do. A removed match is returned so it can be
 * brought back rather than twinned. `suffix: false` stops after the first two tiers, for a caller
 * that wants to look among removed items before settling for a suffix match.
 */
export function matchItem<T extends { name: string; archivedAt?: string | null }>(
  items: T[],
  name: string,
  opts: { suffix?: boolean } = {},
): T | null {
  const want = name.trim().toLowerCase()
  if (!want) return null
  const wantWords = norm(want)
  const n = wantWords.split(' ').length
  const tiers: ((i: T) => boolean)[] = [
    (i) => i.name.toLowerCase() === want,
    (i) => norm(i.name) === wantWords,
    (i) => {
      const words = norm(i.name).split(' ')
      return words.length > n && words.slice(-n).join(' ') === wantWords
    },
  ]
  for (const fits of opts.suffix === false ? tiers.slice(0, 2) : tiers) {
    for (const pool of [items.filter((i) => !i.archivedAt), items.filter((i) => i.archivedAt)]) {
      const hits = pool.filter(fits)
      if (hits.length === 1) return hits[0]!
      if (hits.length > 1) return null
    }
  }
  return null
}
