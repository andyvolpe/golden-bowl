/**
 * The pick: one recipe at a time, yes or no. The deal's order, the dealt line's words, the
 * pass rule and the use-it-up examples live here so the page never sorts or phrases anything.
 * Pure. The `using` narrowing is applied by the recipes service, which has the ingredient
 * lines; everything else is here.
 */
import { fillRatio, readiness, status } from './pantry'
import type { Readiness } from './pantry'
import type { CookLogEntry, Gap, PantryItem, Recipe, RecipeCategory } from './types'

/** What the deal needs to know about a recipe: the summary plus its gaps at its own servings. */
export type Dealable = Pick<Recipe, 'id' | 'title' | 'category' | 'cuisine' | 'servings' | 'timeTotal' | 'timeLabel' | 'origin'> & {
  gaps?: Gap[]
}

export type Narrowing = {
  /** A category, or `any`. Missing means any. */
  category?: RecipeCategory | 'any'
  /** A cuisine, matched case-insensitively, or `anywhere`. Missing means anywhere. */
  cuisine?: string
}

export const ANY_CATEGORY = 'any'
export const ANYWHERE = 'anywhere'
/** A pass is remembered this long. */
export const PASS_DAYS = 7
const DAY_MS = 24 * 60 * 60 * 1000

/** A candidate is a recipe written for the pick and not yet kept. */
export const isCandidate = (r: Pick<Recipe, 'origin'>) => r.origin === 'candidate'

export const sameCuisine = (a: string | null | undefined, b: string | null | undefined) =>
  (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase()

/** Does the recipe fit the narrowing? Recipes with no cuisine fit `anywhere` only. */
export function fits(r: Dealable, n: Narrowing): boolean {
  if (n.category && n.category !== ANY_CATEGORY && r.category !== n.category) return false
  if (n.cuisine && n.cuisine !== ANYWHERE && !sameCuisine(r.cuisine, n.cuisine)) return false
  return true
}

/** The latest cook of each recipe, by id. */
export function lastCooked(cooks: CookLogEntry[]): Map<string, string> {
  const out = new Map<string, string>()
  for (const c of cooks) {
    if (!c.recipeId) continue
    const prev = out.get(c.recipeId)
    if (!prev || c.at > prev) out.set(c.recipeId, c.at)
  }
  return out
}

/** ready, then unsure, then short by how many short. Lower deals first. */
export function readinessRank(s: Readiness): number {
  if (s.state === 'ready') return 0
  if (s.state === 'unknown') return 1
  return 2 + s.short.length
}

/**
 * The deck, in order: those that fit the narrowing and are not passed, readiest first, ties to
 * the least recently cooked (never cooked first), then title. Candidates deal with the rest.
 */
export function deal(recipes: Dealable[], cooks: CookLogEntry[], narrowing: Narrowing, passes: Iterable<string> = []): Dealable[] {
  const passed = new Set(passes)
  const last = lastCooked(cooks)
  return recipes
    .filter((r) => !passed.has(r.id) && fits(r, narrowing))
    .map((r) => ({ r, rank: readinessRank(readiness(r.gaps ?? [])), at: last.get(r.id) ?? '' }))
    .sort((a, b) => a.rank - b.rank || a.at.localeCompare(b.at) || a.r.title.localeCompare(b.r.title))
    .map((x) => x.r)
}

/** The cuisines the library holds, each once, in the order first seen; candidates do not count. */
export function cuisinesOf(recipes: Dealable[]): string[] {
  const seen = new Map<string, string>()
  for (const r of recipes) {
    const c = r.cuisine?.trim()
    if (!c || isCandidate(r)) continue
    const k = c.toLowerCase()
    if (!seen.has(k)) seen.set(k, c)
  }
  return [...seen.values()]
}

/** The categories the library holds, in the enum's order; candidates do not count. */
export function categoriesOf(recipes: Dealable[], order: readonly RecipeCategory[]): RecipeCategory[] {
  const have = new Set(recipes.filter((r) => !isCandidate(r)).map((r) => r.category))
  return order.filter((c) => have.has(c))
}

/* ---- the dealt line ---- */

const gapWord = (g: Gap) => (g.itemName ?? g.ingredientName.split(',')[0] ?? g.ingredientName).toLowerCase()
const andList = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** The honest part: ready, short of what, or probably fine with the reason. */
export function readinessWords(s: Readiness): string {
  if (s.state === 'ready') return 'Ready.'
  if (s.state === 'short') {
    const names = s.short.slice(0, 3).map(gapWord)
    const more = s.short.length - names.length
    return `Short ${andList(names)}${more > 0 ? `, and ${more} more` : ''}.`
  }
  if (s.unknown[0]) return `Probably fine. Check the ${gapWord(s.unknown[0])}.`
  const u = s.untracked.map(gapWord)
  if (!u.length) return 'Probably fine.'
  return `Probably fine. ${cap(andList(u))} ${u.length === 1 ? 'is' : 'are'} not in the pantry.`
}

/** "Last cooked yesterday", "on Tuesday" inside the week, "in November" beyond it, with the year when it differs. */
export function lastCookedWords(at: string, now: Date): string {
  const then = new Date(at)
  const days = Math.floor((now.getTime() - then.getTime()) / DAY_MS)
  if (days <= 0) return 'Last cooked today.'
  if (days === 1) return 'Last cooked yesterday.'
  if (days < 7) return `Last cooked on ${DAYS[then.getDay()]}.`
  const year = then.getFullYear() === now.getFullYear() ? '' : ` ${then.getFullYear()}`
  return `Last cooked in ${MONTHS[then.getMonth()]}${year}.`
}

/**
 * One line under the title: what is short first, then the time as the recipe states it, then
 * when it was last cooked, then the cuisine unless the pick was narrowed by one.
 */
export function dealtLine(r: Dealable, cooks: CookLogEntry[], now: Date, opts: { sayCuisine: boolean }): string {
  const parts = [readinessWords(readiness(r.gaps ?? []))]
  const time = r.timeLabel ?? r.timeTotal
  if (time) parts.push(`${cap(time.trim())}.`)
  const at = lastCooked(cooks).get(r.id)
  if (at) parts.push(lastCookedWords(at, now))
  if (opts.sayCuisine && r.cuisine?.trim()) parts.push(`${cap(r.cuisine.trim())}.`)
  return parts.join(' ')
}

/* ---- passes ---- */

export type Passes = Record<string, string>

/** Passes still in force: those younger than PASS_DAYS. */
export function livePasses(passes: Passes, now: Date): Passes {
  const cutoff = now.getTime() - PASS_DAYS * DAY_MS
  const out: Passes = {}
  for (const [id, at] of Object.entries(passes)) {
    const t = new Date(at).getTime()
    if (Number.isFinite(t) && t > cutoff) out[id] = at
  }
  return out
}

/* ---- use it up ---- */

/**
 * The in-stock, quantity-tracked items with the most on hand relative to their low mark, for the
 * examples under the item input. Items with no low mark rank by quantity after those with one.
 */
export function useUpExamples(items: PantryItem[], n = 4): PantryItem[] {
  return items
    .filter((i) => !i.archivedAt && i.trackingMode === 'quantity' && status(i) === 'have')
    .map((i) => ({ i, k: i.par > 0 ? i.qty / i.par : 0, f: fillRatio(i) }))
    .sort((a, b) => b.k - a.k || b.f - a.f || b.i.qty - a.i.qty || a.i.name.localeCompare(b.i.name))
    .slice(0, n)
    .map((x) => x.i)
}
