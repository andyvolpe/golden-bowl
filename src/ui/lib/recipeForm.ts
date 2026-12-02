/**
 * Text forms for editing a recipe. Ingredients are one per line as "amount unit name",
 * with "## Group" lines and an optional "(optional)" suffix. Steps are blocks separated by
 * blank lines, with an optional "# Title" first line and an optional "timer: 25 min" line.
 * Pure string work; the server validates the result.
 */
import { UNIT_FAMILIES, normalizeUnit } from '@core/index'
import type { Ingredient, Recipe, Step } from '@core/index'

const ALIASES: Record<string, string> = {
  tablespoon: 'tbsp',
  tablespoons: 'tbsp',
  teaspoon: 'tsp',
  teaspoons: 'tsp',
  gram: 'g',
  grams: 'g',
  kilogram: 'kg',
  kilograms: 'kg',
  ounce: 'oz',
  ounces: 'oz',
  pound: 'lb',
  pounds: 'lb',
  lbs: 'lb',
  cups: 'cup',
  cloves: 'clove',
  slices: 'slice',
  cans: 'can',
  jars: 'jar',
  bags: 'bag',
  boxes: 'box',
  heads: 'head',
  bunches: 'bunch',
  stalks: 'stalk',
  sprigs: 'sprig',
  loaves: 'loaf',
  pkgs: 'pkg',
  packages: 'pkg',
  package: 'pkg',
  bottles: 'bottle',
  liter: 'l',
  liters: 'l',
  litre: 'l',
  litres: 'l',
  milliliter: 'ml',
  milliliters: 'ml',
  pinches: 'pinch',
}

const KNOWN = new Set<string>(
  [...UNIT_FAMILIES.mass, ...UNIT_FAMILIES.volume, ...UNIT_FAMILIES.count].filter((u) => u !== ''),
)

function asUnit(token: string): string | null {
  const t = token.toLowerCase()
  if (KNOWN.has(t)) return t
  const a = ALIASES[t]
  return a && KNOWN.has(a) ? a : null
}

const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 }

/** "2", "0.5", "1/2", "1 1/2", "1½" to a number, or null. */
export function parseAmountText(s: string): number | null {
  const t = s.trim()
  if (!t) return null
  let total = 0
  for (const part of t.split(/\s+/)) {
    const m = /^(\d+)?([½¼¾⅓⅔⅛])$/.exec(part)
    if (m) {
      total += (m[1] ? Number(m[1]) : 0) + FRACTIONS[m[2]!]!
      continue
    }
    const f = /^(\d+)\/(\d+)$/.exec(part)
    if (f) {
      if (Number(f[2]) === 0) return null
      total += Number(f[1]) / Number(f[2])
      continue
    }
    if (/^\d*\.?\d+$/.test(part)) {
      total += Number(part)
      continue
    }
    return null
  }
  return total
}

/** The shortest plain decimal that reads back as exactly this number. */
function rawNumber(n: number): string {
  const s = String(n)
  return /e/i.test(s) ? n.toFixed(12).replace(/\.?0+$/, '') : s
}

/**
 * An amount as text that parses back to the same number. A fraction glyph is used only when
 * reading it back gives exactly the stored value; otherwise the plain decimal is written.
 */
export function amountToText(amount: number): string {
  const whole = Math.floor(amount)
  const frac = amount - whole
  if (frac > 0) {
    for (const [glyph, value] of Object.entries(FRACTIONS)) {
      if (Math.abs(frac - value) > 1e-9) continue
      const text = whole > 0 ? `${whole}${glyph}` : glyph
      if (parseAmountText(text) === amount) return text
    }
  }
  const plain = rawNumber(amount)
  return parseAmountText(plain) === amount ? plain : String(amount)
}

export function ingredientsToText(ingredients: Ingredient[]): string {
  const lines: string[] = []
  let group = ''
  const sorted = [...ingredients].sort((a, b) => a.position - b.position)
  sorted.forEach((ing, i) => {
    if (ing.group !== group || (i === 0 && ing.group !== '')) {
      group = ing.group
      lines.push(`## ${group}`.trimEnd())
    }
    // "amount unit name", with the stored number and unit, so parsing the text gives them back.
    const amount = ing.amount === null ? '' : [amountToText(ing.amount), ing.unit].filter(Boolean).join(' ')
    const head = ing.amount === null ? ing.name : `${amount} ${ing.name}`
    let line = head
    if (ing.note) line += ` (${ing.note})`
    if (ing.optional) line += ' (optional)'
    lines.push(line)
  })
  return lines.join('\n')
}

export type ParsedIngredient = Omit<Ingredient, 'pantryItemId'>

export function parseIngredients(text: string): ParsedIngredient[] {
  const out: ParsedIngredient[] = []
  let group = ''
  for (const raw of text.split('\n')) {
    let line = raw.trim()
    if (!line) continue
    if (line.startsWith('##')) {
      group = line.replace(/^#+\s*/, '').trim()
      continue
    }
    let optional = false
    const notes: string[] = []
    for (;;) {
      const m = /\s*\(([^()]*)\)\s*$/.exec(line)
      if (!m) break
      const inner = m[1]!.trim()
      if (inner.toLowerCase() === 'optional') optional = true
      else if (inner) notes.unshift(inner)
      line = line.slice(0, m.index).trim()
    }
    // Amount: leading numeric tokens.
    const tokens = line.split(/\s+/)
    let i = 0
    const numeric: string[] = []
    while (i < tokens.length && /^(\d+([./]\d+)?|\d*\.\d+|\d*[½¼¾⅓⅔⅛])$/.test(tokens[i]!)) {
      numeric.push(tokens[i]!)
      i += 1
    }
    const amount = numeric.length > 0 ? parseAmountText(numeric.join(' ')) : null
    let unit = ''
    if (amount !== null) {
      const two = tokens.slice(i, i + 2).join(' ').toLowerCase()
      if (two === 'fl oz') {
        unit = 'fl oz'
        i += 2
      } else if (i < tokens.length - 1) {
        const u = asUnit(tokens[i]!)
        if (u) {
          unit = normalizeUnit(u)
          i += 1
        }
      }
    }
    const name = tokens.slice(i).join(' ').trim()
    if (!name) continue
    out.push({
      position: out.length,
      name,
      amount,
      unit,
      note: notes.join('; '),
      optional,
      group,
    })
  }
  return out
}

export function formatTimer(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  const parts: string[] = []
  if (h) parts.push(`${h} hr`)
  if (m) parts.push(`${m} min`)
  if (s) parts.push(`${s} sec`)
  return parts.join(' ') || '0 sec'
}

/** "25 min", "1 hr 30 min", "90 sec", "45s", or a bare number of minutes. Null when unreadable. */
export function parseTimer(text: string): number | null {
  const t = text.trim().toLowerCase()
  if (!t) return null
  if (/^\d+$/.test(t)) return Number(t) * 60
  let total = 0
  let matched = false
  const re = /(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\b/g
  let m: RegExpExecArray | null
  while ((m = re.exec(t))) {
    matched = true
    const n = Number(m[1])
    const u = m[2]![0]!
    total += u === 'h' ? n * 3600 : u === 'm' ? n * 60 : n
  }
  return matched ? Math.round(total) : null
}

export function stepsToText(steps: Step[]): string {
  return [...steps]
    .sort((a, b) => a.position - b.position)
    .map((s) => {
      const lines: string[] = []
      if (s.title) lines.push(`# ${s.title}`)
      lines.push(s.body.replace(/\n{2,}/g, '\n'))
      if (s.timerSeconds) lines.push(`timer: ${formatTimer(s.timerSeconds)}`)
      return lines.join('\n')
    })
    .join('\n\n')
}

export type ParsedStep = Omit<Step, 'ingredientPositions'>

export function parseSteps(text: string): ParsedStep[] {
  return text
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block, i) => {
      const lines = block.split('\n')
      let title = ''
      if (lines[0] && /^#\s*/.test(lines[0].trim())) title = lines.shift()!.replace(/^#+\s*/, '').trim()
      let timerSeconds: number | null = null
      const rest = lines.filter((l) => {
        const m = /^\s*timer:\s*(.+)$/i.exec(l)
        if (m) {
          timerSeconds = parseTimer(m[1]!)
          return false
        }
        return true
      })
      return { position: i, title, body: rest.join('\n').trim(), timerSeconds }
    })
}

/**
 * Carry hidden links across an edit: pantry links by ingredient name, and each step's
 * ingredient positions by the ingredient they pointed at, matched by step index.
 */
export function mergeEdited(
  original: Recipe,
  ingredients: ParsedIngredient[],
  steps: ParsedStep[],
): { ingredients: Ingredient[]; steps: Step[] } {
  const key = (n: string) => n.trim().toLowerCase()
  const linkByName = new Map(original.ingredients.map((i) => [key(i.name), i.pantryItemId]))
  const nameByOldPosition = new Map(original.ingredients.map((i) => [i.position, key(i.name)]))
  const newPositionByName = new Map(ingredients.map((i) => [key(i.name), i.position]))
  const oldSteps = [...original.steps].sort((a, b) => a.position - b.position)
  return {
    ingredients: ingredients.map((i) => ({ ...i, pantryItemId: linkByName.get(key(i.name)) ?? null })),
    steps: steps.map((s, idx) => {
      const old = oldSteps[idx]
      const positions = (old?.ingredientPositions ?? [])
        .map((p) => newPositionByName.get(nameByOldPosition.get(p) ?? ''))
        .filter((p): p is number => p !== undefined)
      return { ...s, ingredientPositions: positions }
    }),
  }
}
