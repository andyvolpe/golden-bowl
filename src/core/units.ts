/**
 * Units: three families (mass, volume, count). Conversion only within a family.
 * Pure: no I/O, no Date.now().
 */
import { UNIT_FAMILIES } from './types'

type Family = 'mass' | 'volume' | 'count'

/** Factor to the family's base unit: grams for mass, millilitres for volume. */
const FACTORS: Record<string, number> = {
  g: 1,
  kg: 1000,
  oz: 28.3495,
  lb: 453.592,
  ml: 1,
  l: 1000,
  tsp: 4.92892,
  tbsp: 14.7868,
  cup: 236.588,
  'fl oz': 29.5735,
  pinch: 0.308,
}

export function family(unit: string): Family | null {
  for (const f of ['mass', 'volume', 'count'] as const) {
    if (UNIT_FAMILIES[f].includes(unit)) return f
  }
  return null
}

export function isCount(unit: string): boolean {
  return family(unit) === 'count'
}

/** True for the count family, including the bare countable unit (empty string). */
export function isCountUnit(unit: string): boolean {
  return isCount(unit)
}

/** Countable units are whole (invariant 4). Throws for a fractional quantity in a count-family unit. */
export function assertWhole(qty: number, unit: string): void {
  if (isCountUnit(unit) && Math.abs(qty - Math.round(qty)) > 1e-9) {
    throw new Error(`${qty} ${unit}`.trim() + ' is not a whole count; countable units are whole')
  }
}

/**
 * Convert within a family. Count units convert only to themselves, except dozen
 * which is 12 bare units and back. Anything else returns null; no density is guessed.
 */
export function conv(amount: number, from: string, to: string): number | null {
  if (from === to) return family(from) === null ? null : amount
  const ff = family(from)
  const ft = family(to)
  if (ff === null || ft === null || ff !== ft) return null
  if (ff === 'count') {
    if (from === 'dozen' && to === '') return amount * 12
    if (from === '' && to === 'dozen') return amount / 12
    return null
  }
  return (amount * FACTORS[from]!) / FACTORS[to]!
}

function toStep(amount: number, step: number): number {
  const r = Math.round(amount / step) * step
  return amount > 0 && r === 0 ? step : r
}

function toDecimals(amount: number, places: number): number {
  const m = 10 ** places
  return Math.round(amount * m) / m
}

/**
 * Round for display. Count: nearest whole, floor of 1 when above zero. g and ml: whole above 10,
 * one decimal below. tsp and tbsp: nearest quarter. cup: nearest eighth. Others: sensible decimals.
 */
export function roundUnit(amount: number, unit: string): number {
  if (isCount(unit)) return amount > 0 ? Math.max(1, Math.round(amount)) : 0
  if (amount <= 0) return 0
  switch (unit) {
    case 'g':
    case 'ml':
      return amount > 10 ? Math.round(amount) : toDecimals(amount, 1)
    case 'tsp':
    case 'tbsp':
      return toStep(amount, 0.25)
    case 'cup':
      return toStep(amount, 0.125)
    case 'kg':
    case 'l':
      return toDecimals(amount, 2)
    default:
      return toDecimals(amount, 1)
  }
}

const FRACTIONS: [number, string][] = [
  [0, ''],
  [1 / 8, '1/8'],
  [1 / 4, '1/4'],
  [1 / 3, '1/3'],
  [3 / 8, '3/8'],
  [1 / 2, '1/2'],
  [5 / 8, '5/8'],
  [2 / 3, '2/3'],
  [3 / 4, '3/4'],
  [7 / 8, '7/8'],
  [1, ''],
]

function cooksFraction(amount: number): string {
  let whole = Math.floor(amount)
  const rest = amount - whole
  let best = FRACTIONS[0]!
  for (const f of FRACTIONS) if (Math.abs(f[0] - rest) < Math.abs(best[0] - rest)) best = f
  if (best[0] === 1) whole += 1
  if (whole === 0 && best[1] === '') return '0'
  return [whole > 0 ? String(whole) : '', best[1]].filter(Boolean).join(' ')
}

function trimmed(n: number, places: number): string {
  return String(Number(n.toFixed(places)))
}

const PLURALS: Record<string, string> = {
  clove: 'cloves',
  slice: 'slices',
  can: 'cans',
  jar: 'jars',
  bag: 'bags',
  box: 'boxes',
  head: 'heads',
  bunch: 'bunches',
  stalk: 'stalks',
  sprig: 'sprigs',
  loaf: 'loaves',
  pkg: 'pkgs',
  pack: 'packs',
  bottle: 'bottles',
  carton: 'cartons',
  dozen: 'dozen',
  piece: 'pieces',
}

/** Unit name for a count, pluralised when the count is not exactly one. */
export function pluralUnit(unit: string, count: number): string {
  return count === 1 ? unit : (PLURALS[unit] ?? unit)
}

export function fmtAmt(amount: number | null, unit: string): string {
  if (amount === null) return 'to taste'
  if (isCount(unit)) {
    const n = roundUnit(amount, unit)
    return unit === '' ? String(n) : `${n} ${pluralUnit(unit, n)}`
  }
  if (unit === 'tsp' || unit === 'tbsp' || unit === 'cup') {
    return `${cooksFraction(amount)} ${unit}`
  }
  return `${trimmed(roundUnit(amount, unit), 2)} ${unit}`
}

/** Tabular quantity column: no fractions, fixed precision, unit suffix. */
export function fmtQty(qty: number, unit: string): string {
  let places = 2
  if (unit === 'g' || unit === 'ml') places = 0
  else if (unit === 'oz' || unit === 'lb' || unit === 'fl oz' || unit === 'pinch') places = 1
  else if (isCountUnit(unit)) places = 0
  const n = qty.toFixed(places)
  if (unit === '') return n
  return `${n} ${isCountUnit(unit) ? pluralUnit(unit, Number(n)) : unit}`
}
