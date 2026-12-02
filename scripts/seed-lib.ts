/**
 * Shared by seed.ts (Neon) and seed-pglite.ts (in-memory): loads the fixtures through the
 * services. Pantry first (recipes link to it), then recipes.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { PantryItem, RecipeInput, levelFromQty } from '../src/core/index'
import type { Services } from '../src/server/services'

const fixture = (name: string) =>
  JSON.parse(readFileSync(fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url)), 'utf8'))

export async function loadFixtures(services: Services) {
  const pantry = (fixture('pantry.json') as unknown[]).map((r) => PantryItem.omit({ updatedAt: true }).parse(r))
  const recipes = (fixture('recipes.json') as unknown[]).map((r) => RecipeInput.parse(r))

  let added = 0
  let existing = 0
  for (const p of pantry) {
    // Level items take their starting level, not a raw qty (the service ignores qty for them).
    const level = p.trackingMode === 'level' ? levelFromQty(p.qty) : undefined
    const res = await services.pantry.add({ ...p, level, clientId: `seed:${p.id}`, source: 'seed' })
    if (res.duplicate) existing++
    else added++
  }

  let warnings = 0
  for (const r of recipes) {
    const res = await services.recipes.save(r)
    warnings += res.warnings.length
    for (const w of res.warnings) console.log(`  warning [${r.id}]: ${w}`)
  }

  const items = await services.pantry.list({ includeArchived: true })
  const saved = await services.recipes.list()
  console.log(`Pantry items: ${added} added, ${existing} already present, ${items.length} in database`)
  console.log(`Recipes: ${recipes.length} saved, ${saved.length} in database, ${warnings} warnings`)
  return { items: items.length, recipes: saved.length }
}
