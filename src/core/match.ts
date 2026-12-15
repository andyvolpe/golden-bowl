/**
 * Matching a typed name to a pantry item, and the small word helpers the sentence parser shares.
 * Pure: no I/O, no Date.now().
 */
import { UNIT_FAMILIES, normalizeUnit } from './types'

const KNOWN_UNITS = new Set([...UNIT_FAMILIES.mass, ...UNIT_FAMILIES.volume, ...UNIT_FAMILIES.count])
const COUNT_ALIASES = ['ct', 'each', 'pcs', 'pc']

/** The known unit a word names, '' for count aliases, or null when it is not a unit. Plurals are stripped. */
export function unitOf(word: string): string | null {
  const w = word.toLowerCase()
  if (COUNT_ALIASES.includes(w)) return normalizeUnit(w)
  const candidates = [w]
  if (w.endsWith('s')) candidates.push(w.slice(0, -1))
  if (w.endsWith('es')) candidates.push(w.slice(0, -2))
  return candidates.find((c) => c !== '' && KNOWN_UNITS.has(c)) ?? null
}

const singularWord = (w: string): string =>
  w
    .replace(/ies$/, 'y')
    .replace(/(ch|sh|s|x|z)es$/, '$1')
    .replace(/oes$/, 'o')
    .replace(/([^s])s$/, '$1')

/**
 * The things an ingredient line offers as one another's stand-in: "lard, or neutral oil" and
 * "sharp cheddar or gruyere, grated" each name two; "ground pork, shoulder or belly" names one,
 * since the "or" there sits in a note after the comma. The first is the line's own name.
 */
export function alternatives(name: string): string[] {
  const [head = '', ...rest] = name.split(',')
  const out = head.split(/\s+or\s+/i)
  for (const seg of rest) {
    const m = /^\s*or\s+(.+)$/i.exec(seg)
    if (m) out.push(...m[1]!.split(/\s+or\s+/i))
  }
  return out.map((s) => s.trim()).filter(Boolean)
}

/** The normalised form used for comparing names: lower case, each word singular. "Yellow onions" is "yellow onion". */
export function singularName(name: string): string {
  return name.trim().toLowerCase().split(/\s+/).filter(Boolean).map(singularWord).join(' ')
}

/** Words that mean the same thing. The first of each group is the form compared. Singular, lower case. */
export const ALIASES: readonly (readonly string[])[] = [
  ['parmesan', 'parmigiano'],
  ['scallion', 'green onion', 'spring onion'],
  ['cilantro', 'coriander'],
  ['courgette', 'zucchini'],
  ['aubergine', 'eggplant'],
  ['capsicum', 'bell pepper'],
  ['garbanzo', 'chickpea'],
  ['rocket', 'arugula'],
  ['confectioners sugar', 'powdered sugar', 'icing sugar'],
]

/** Every alias phrase as words, longest first, with the group's head. */
const PHRASES: { words: string[]; head: string[] }[] = ALIASES.flatMap((group) =>
  group.map((p) => ({ words: singularName(p).split(' '), head: singularName(group[0]!).split(' ') })),
).sort((a, b) => b.words.length - a.words.length)

/** Singular words with alias phrases replaced by their group head. "coriander seed" is a spice, not cilantro. */
function canonWords(words: string[]): string[] {
  const out: string[] = []
  for (let i = 0; i < words.length; ) {
    const hit = PHRASES.find(
      (p) =>
        p.words.every((w, k) => words[i + k] === w) &&
        !(p.words[0] === 'coriander' && words[i + 1] === 'seed'),
    )
    if (hit) {
      out.push(...hit.head)
      i += hit.words.length
    } else {
      out.push(words[i]!)
      i += 1
    }
  }
  return out
}

/** The word lists a name can be compared as: as written, and with aliases folded to their head. */
function variants(name: string): string[][] {
  const words = singularName(name).split(' ').filter(Boolean)
  const canon = canonWords(words)
  return canon.join(' ') === words.join(' ') ? [words] : [words, canon]
}

/**
 * Words that mark the plain, default version of a thing. When two items fit a typed name, the one
 * whose extra words are all plain wins: "butter" is Unsalted butter, not Peanut butter; "flour" is
 * All purpose flour, not Bread flour; "salt" is Diamond Crystal kosher salt, not Flaky sea salt.
 */
const PLAIN = new Set(['unsalted', 'all', 'purpose', 'plain', 'large', 'fresh', 'whole', 'regular', 'yellow', 'kosher', 'diamond', 'crystal'])

const startsAt = (hay: string[], needle: string[]): boolean => needle.every((w, k) => hay[k] === w)
const contains = (hay: string[], needle: string[]): boolean =>
  hay.length >= needle.length && hay.some((_, i) => startsAt(hay.slice(i), needle))

/**
 * The pantry item a typed name means: "onions" is Yellow onions, "carrots" is Carrots and not
 * Baby carrots. Tiers, each tried on items still in the pantry before removed ones: the exact
 * name, the same name in the other number (aliases folded), the one item whose name ends with the
 * typed words, then the one item whose name holds the typed words as a contiguous run ("chicken
 * thighs" inside "bone-in chicken thighs and drumsticks"). Null when nothing fits or two items do.
 * A removed match is returned so it can be brought back rather than twinned. `suffix: false` stops
 * after the first two tiers, for a caller that wants to look among removed items before settling
 * for a suffix or contiguous match.
 */
export function matchItem<T extends { name: string; archivedAt?: string | null }>(
  items: T[],
  name: string,
  opts: { suffix?: boolean } = {},
): T | null {
  const want = name.trim().toLowerCase()
  if (!want) return null
  const wants = variants(want)
  const anyFit = (i: T, test: (have: string[], want: string[]) => boolean): boolean =>
    variants(i.name).some((have) => wants.some((w) => test(have, w)))
  const tiers: ((i: T) => boolean)[] = [
    (i) => i.name.trim().toLowerCase() === want,
    (i) => anyFit(i, (have, w) => have.join(' ') === w.join(' ')),
    (i) => anyFit(i, (have, w) => have.length > w.length && startsAt(have.slice(-w.length), w)),
    (i) => anyFit(i, (have, w) => have.length > w.length && contains(have, w)),
  ]
  for (const fits of opts.suffix === false ? tiers.slice(0, 2) : tiers) {
    for (const pool of [items.filter((i) => !i.archivedAt), items.filter((i) => i.archivedAt)]) {
      const hits = pool.filter(fits)
      if (hits.length === 1) return hits[0]!
      if (hits.length > 1) {
        const typed = new Set(wants.flat())
        const plain = hits.filter((h) => variants(h.name).some((have) => have.every((w) => typed.has(w) || PLAIN.has(w))))
        return plain.length === 1 ? plain[0]! : null
      }
    }
  }
  return null
}

/**
 * A typed name read as packages of an item: "2 sticks butter" says sticks, and Unsalted butter is
 * packed in sticks, so it is that item and its package. The first word must be the package of the
 * one item the remaining words name. Null otherwise.
 */
export function asPackageOf<T extends { name: string; packageUnit: string | null; archivedAt?: string | null }>(
  items: T[],
  name: string,
): { item: T; packageUnit: string } | null {
  const [first = '', ...rest] = name.trim().toLowerCase().split(/\s+/)
  const tail = rest.join(' ').replace(/^of\s+/, '')
  if (!first || !tail) return null
  const word = singularName(first)
  const live = items.filter((i) => !i.archivedAt && i.packageUnit && singularName(i.packageUnit) === word)
  const hit = matchItem(live, tail)
  return hit && hit.packageUnit ? { item: hit, packageUnit: hit.packageUnit } : null
}
