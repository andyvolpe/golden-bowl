/**
 * Transform the verbatim prototype export in fixtures/raw/ into the seed fixtures.
 *
 *   npx tsx scripts/transform-fixtures.ts
 *
 * Reads  fixtures/raw/recipes.ndjson, fixtures/raw/pantry.ndjson (read-only source material)
 * Writes fixtures/recipes.json, fixtures/pantry.json
 *
 * Deterministic and re-runnable. Every output row is validated with the shared Zod schemas.
 * Step ingredient assignments are made by hand, in STEP_INGREDIENTS below.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import { PantryItem, RecipeInput, lookupPackage } from '../src/core/index'
import type { PantryCategory } from '../src/core/index'

const root = new URL('../fixtures/', import.meta.url)
const path = (p: string) => fileURLToPath(new URL(p, root))

type RawRow = { id: string; data: any }
function readNdjson(file: string): RawRow[] {
  return readFileSync(path(file), 'utf8')
    .split('\n')
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l) as RawRow)
}

// ---------------------------------------------------------------- hand assignments

/**
 * For each recipe id, for each step (by 0-based position), the ingredient positions the step
 * uses. Positions index the recipe's ingredient array. Every ingredient must appear in at
 * least one step; a step that uses none gets [].
 */
/** Cuisine by recipe id, the way a cook would say it. Filled in by hand for the pick (docs/specs/pick.md). */
const CUISINE: Record<string, string> = {
  'chicken-paprikash': 'Hungarian',
  'ragu-alla-bolognese': 'Italian',
  'bacon-and-scrambled-eggs': 'American',
  'brown-butter-rice-krispie-treats': 'American',
}

const STEP_INGREDIENTS: Record<string, number[][]> = {
  // 0 bacon, 1 eggs, 2 sour cream, 3 butter, 4 kosher salt, 5 black pepper, 6 cheddar, 7 chives
  'bacon-and-scrambled-eggs': [
    [0], // Bacon into a cold pan: bacon
    [0], // Render and pull it: bacon
    [3], // Set up the pan for the eggs: unsalted butter (if the bacon fat is not used)
    [1, 2], // Beat the eggs: eggs, sour cream
    [], // Low and slow, constant motion: the beaten eggs are already in hand
    [6], // Pull them early: cheddar folded in at the end
    [4, 5, 7], // Season at the end: kosher salt, black pepper, chives
  ],
  // 0 butter, 1 milk powder, 2 marshmallows melting, 3 marshmallows reserved, 4 vanilla,
  // 5 kosher salt, 6 cereal, 7 flaky salt
  'brown-butter-rice-krispie-treats': [
    [0, 6], // Prep the pan and weigh the cereal: butter for the parchment, cereal
    [0], // Brown the butter: butter
    [1], // Toast in the milk powder: dry milk powder
    [2], // Melt the marshmallows low and slow: marshmallows for melting
    [4, 5], // Season it: vanilla, kosher salt
    [6], // Fold in the cereal: cereal
    [3], // Fold in the reserved marshmallows: reserved marshmallows
    [7], // Press gently and finish: flaky salt
    [], // Cool, then cut
  ],
  // 0 lard, 1 chicken, 2 onions, 3 garlic, 4 paprika, 5 tomatoes, 6 caraway, 7 bay, 8 wax peppers,
  // 9 kosher salt, 10 stock, 11 sour cream, 12 flour, 13 spatzle, 14 butter, 15 black pepper
  'chicken-paprikash': [
    [1, 2, 5, 8, 9], // Prep everything: chicken, onions, tomatoes, wax peppers, salt (half)
    [0, 2, 3, 9], // Sweat the onions down: lard, onions, garlic, salt
    [4, 5, 6, 7], // Bloom the paprika off the heat: paprika, tomatoes, caraway, bay
    [1, 9, 10], // Chicken in: chicken, remaining salt, stock
    [], // Rest it off the heat
    [8], // Chicken out, reduce the sauce: two thirds of the wax peppers go in
    [13], // Boil the spatzle: spatzle
    [14], // Brown the spatzle in butter: butter
    [11, 12], // Temper the sour cream: sour cream, flour
    [8, 15], // Plate it: raw wax pepper rings, black pepper
  ],
  // 0 butter, 1 pancetta, 2 onion, 3 carrot, 4 celery, 5 beef, 6 pork, 7 milk, 8 wine,
  // 9 tomato paste, 10 stock, 11 kosher salt, 12 black pepper, 13 milk for finishing,
  // 14 tagliatelle, 15 parmigiano
  'ragu-alla-bolognese': [
    [0, 1], // Render the pancetta: butter, pancetta
    [2, 3, 4, 11], // Build the soffritto: onion, carrot, celery, a pinch of salt
    [5, 6], // Brown the meat properly: beef, pork
    [7], // Milk first: milk
    [8], // Then the wine: white wine
    [9, 10, 11, 12], // The small amount of tomato: paste, stock, salt, pepper
    [], // The long simmer
    [13], // Finish with milk: the final milk
    [14, 15], // Marry the pasta and the sauce: tagliatelle, parmigiano
  ],
}

// ---------------------------------------------------------------- recipes

function buildRecipe(row: RawRow): RecipeInput {
  const r = row.data
  const assignments = STEP_INGREDIENTS[row.id]
  if (!assignments) throw new Error(`No hand-assigned step ingredients for recipe ${row.id}`)
  if (assignments.length !== r.steps.length) {
    throw new Error(`${row.id}: ${assignments.length} assignments for ${r.steps.length} steps`)
  }
  const used = new Set(assignments.flat())
  r.ingredients.forEach((ing: any, i: number) => {
    if (!used.has(i)) throw new Error(`${row.id}: ingredient ${i} (${ing.name}) is in no step`)
  })
  for (const p of used) {
    if (p < 0 || p >= r.ingredients.length) throw new Error(`${row.id}: bad position ${p}`)
  }

  return RecipeInput.parse({
    id: row.id,
    title: r.title,
    subtitle: r.subtitle || null,
    category: r.category,
    cuisine: CUISINE[row.id] ?? null,
    servings: r.servings,
    timeActive: r.time?.active || null,
    timeTotal: r.time?.total || null,
    timeLabel: r.time?.label || null,
    provenance: r.provenance || null,
    source: r.source || null,
    tags: r.tags ?? [],
    notes: r.notes || null,
    origin: 'imported',
    ingredients: r.ingredients.map((ing: any, position: number) => ({
      position,
      name: ing.name,
      amount: ing.amount,
      unit: ing.unit,
      note: ing.note ?? '',
      optional: ing.optional ?? false,
      group: ing.group ?? '',
      pantryItemId: ing.item ?? null,
    })),
    steps: r.steps.map((s: any, position: number) => ({
      position,
      title: s.title,
      body: s.body,
      timerSeconds: s.timer ?? null,
      ingredientPositions: assignments[position],
    })),
  })
}

// ---------------------------------------------------------------- pantry

/** Sauces, oils, syrups, spreads and the like, recategorised as condiments. */
const CONDIMENT_IDS = new Set([
  'neutral-oil',
  'olive-oil',
  'honey',
  'maple-syrup',
  'peanut-butter',
  'jelly',
  'salsa',
])

/**
 * Items whose name would hit the wrong row in the typical package table ("peanut butter"
 * matches "butter", a dairy block; "crisp rice cereal" matches "rice", a bag of grain). These skip the lookup and take the category fallback.
 */
const SKIP_LOOKUP = new Set(['peanut-butter', 'crisp-rice'])

/** Raw units that are already a package word. */
const PACKAGE_WORDS = new Set(['bag', 'box', 'loaf', 'bunch', 'bottle'])

const LEVEL_FALLBACK: Partial<Record<PantryCategory, { unit: string; contains: number }>> = {
  spice: { unit: 'jar', contains: 50 },
  condiment: { unit: 'bottle', contains: 500 },
}

/** Gram-based condiments (honey, jelly, peanut butter) come in jars, not bottles. */
const GRAM_CONDIMENT_FALLBACK = { unit: 'jar', contains: 500 }

/** qty/par ratio to a level value: 0 out, at or below par low, up to 2x par half, above full. */
function levelValue(qty: number, par: number): number {
  if (qty <= 0) return 0
  if (qty <= par) return 0.25
  if (qty <= 2 * par) return 0.5
  return 1
}

function buildPantryItem(row: RawRow): Omit<PantryItem, 'updatedAt'> {
  const d = row.data
  const category: PantryCategory = CONDIMENT_IDS.has(row.id) ? 'condiment' : d.category
  const isLevel = category === 'spice' || category === 'condiment'
  const base = { id: row.id, name: d.name, category, location: d.location, tags: d.tags ?? [], archivedAt: null }

  let out: Omit<PantryItem, 'updatedAt'>
  if (isLevel) {
    const looked = SKIP_LOOKUP.has(row.id) ? null : lookupPackage(d.name, category, d.unit)
    const fallback =
      category === 'condiment' && d.unit === 'g' ? GRAM_CONDIMENT_FALLBACK : LEVEL_FALLBACK[category]!
    const pkg = looked ?? fallback
    out = {
      ...base,
      trackingMode: 'level',
      qty: levelValue(d.qty, d.par),
      unit: pkg.unit,
      par: 0.25,
      packageUnit: pkg.unit,
      packageContains: pkg.contains,
    }
  } else if (PACKAGE_WORDS.has(d.unit)) {
    out = {
      ...base,
      trackingMode: 'quantity',
      qty: d.qty,
      unit: d.unit,
      par: d.par,
      packageUnit: d.unit,
      packageContains: 1,
    }
  } else {
    const found = SKIP_LOOKUP.has(row.id) ? null : lookupPackage(d.name, category, d.unit)
    // A bare countable (lemon, apple) has no package word worth storing.
    const pkg = found && found.unit !== '' ? found : null
    out = {
      ...base,
      trackingMode: 'quantity',
      qty: d.qty,
      unit: d.unit,
      par: d.par,
      packageUnit: pkg?.unit ?? null,
      packageContains: pkg?.contains ?? null,
    }
  }
  return PantryItem.omit({ updatedAt: true }).parse(out)
}

// ---------------------------------------------------------------- main

const pantry = readNdjson('raw/pantry.ndjson').map(buildPantryItem)
const recipes = readNdjson('raw/recipes.ndjson').map(buildRecipe)

// Every linked pantry item must exist.
const pantryIds = new Set(pantry.map((p) => p.id))
for (const r of recipes) {
  for (const ing of r.ingredients) {
    if (ing.pantryItemId && !pantryIds.has(ing.pantryItemId)) {
      throw new Error(`${r.id}: ingredient "${ing.name}" links to unknown pantry item ${ing.pantryItemId}`)
    }
  }
}

writeFileSync(path('pantry.json'), JSON.stringify(z.array(z.any()).parse(pantry), null, 2) + '\n')
writeFileSync(path('recipes.json'), JSON.stringify(recipes, null, 2) + '\n')

const pad = (s: unknown, n: number) => String(s).padEnd(n)
console.log(pad('id', 24) + pad('category', 11) + pad('mode', 10) + pad('qty', 8) + pad('unit', 8) + 'package')
for (const p of pantry) {
  const pkg = p.packageUnit == null ? '-' : `${p.packageUnit} (${p.packageContains})`
  console.log(pad(p.id, 24) + pad(p.category, 11) + pad(p.trackingMode, 10) + pad(p.qty, 8) + pad(p.unit || "''", 8) + pkg)
}
console.log(`\nWrote ${pantry.length} pantry items and ${recipes.length} recipes.`)
