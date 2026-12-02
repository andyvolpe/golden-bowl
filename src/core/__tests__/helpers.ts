/** Test corpus: maps the raw seed fixtures onto the shared Zod schemas. */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { PantryItem, Recipe } from '../types'

const raw = (name: string) =>
  readFileSync(fileURLToPath(new URL(`../../../fixtures/raw/${name}.ndjson`, import.meta.url)), 'utf8')
    .trim()
    .split('\n')
    .map((l) => JSON.parse(l) as { id: string; data: any })

export function loadRecipes(): Record<string, Recipe> {
  const out: Record<string, Recipe> = {}
  for (const { id, data } of raw('recipes')) {
    out[id] = Recipe.parse({
      id,
      title: data.title,
      subtitle: data.subtitle ?? null,
      category: data.category,
      servings: data.servings,
      timeActive: data.time?.active ?? null,
      timeTotal: data.time?.total ?? null,
      timeLabel: data.time?.label ?? null,
      provenance: data.provenance ?? null,
      source: data.source || null,
      tags: data.tags ?? [],
      notes: data.notes ?? null,
      ingredients: data.ingredients.map((i: any, position: number) => ({
        position,
        name: i.name,
        amount: i.amount,
        unit: i.unit,
        note: i.note,
        optional: i.optional,
        group: i.group,
        pantryItemId: i.item,
      })),
      steps: data.steps.map((s: any, position: number) => ({
        position,
        title: s.title,
        body: s.body,
        timerSeconds: s.timer ?? null,
        ingredientPositions: [],
      })),
    })
  }
  return out
}

export function loadPantry(): PantryItem[] {
  return raw('pantry').map(({ id, data }) =>
    PantryItem.parse({
      id,
      name: data.name,
      qty: data.qty,
      unit: data.unit,
      par: data.par,
      category: data.category,
      location: data.location,
      tags: data.tags ?? [],
      trackingMode: 'quantity',
      packageUnit: null,
      packageContains: null,
      archivedAt: null,
    }),
  )
}

export function item(over: Partial<PantryItem> & Pick<PantryItem, 'id'>): PantryItem {
  return PantryItem.parse({
    name: over.id,
    qty: 0,
    unit: 'g',
    par: 0,
    category: 'pantry',
    trackingMode: 'quantity',
    packageUnit: null,
    packageContains: null,
    archivedAt: null,
    ...over,
  })
}

/** Replace one pantry item in the corpus. */
export function withItem(items: PantryItem[], replacement: PantryItem): PantryItem[] {
  return [...items.filter((i) => i.id !== replacement.id), replacement]
}
