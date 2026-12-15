/** Withdrawal plan and restock lines. Pure. */
import { levelFromQty } from './packages'
import { resolveItem, toItemUnit } from './pantry'
import { scaleAmount } from './scaling'
import { fmtQty, roundUnit } from './units'
import type {
  LevelLine,
  PantryItem,
  Recipe,
  RestockLine,
  UntrackedLine,
  WithdrawalLine,
  WithdrawalPlan,
} from './types'

export function buildWithdrawalPlan(
  recipe: Recipe,
  items: PantryItem[],
  servings: number,
): WithdrawalPlan {
  type Acc = { item: PantryItem; amount: number; notes: string[]; manual: boolean }
  const quantity = new Map<string, Acc>()
  const level = new Map<string, LevelLine>()
  const untracked: UntrackedLine[] = []

  const ordered = [...recipe.ingredients].sort((a, b) => a.position - b.position)
  for (const ing of ordered) {
    const scaled =
      ing.amount === null ? null : scaleAmount(ing.amount, ing.unit, recipe.servings, servings)
    // The stand-in the pantry holds is what gets drawn down, the same choice readiness made.
    const item = resolveItem(ing, items, servings, recipe.servings)
    if (!item) {
      untracked.push({ ingredientName: ing.name, amount: scaled, unit: ing.unit })
      continue
    }
    if (item.trackingMode === 'level') {
      const line = level.get(item.id)
      if (line) line.ingredientNames.push(ing.name)
      else
        level.set(item.id, {
          pantryItemId: item.id,
          name: item.name,
          mode: 'level',
          currentLevel: levelFromQty(item.qty),
          ingredientNames: [ing.name],
        })
      continue
    }
    // To taste with a quantity-tracked item: nothing to withdraw.
    if (scaled === null) continue
    const acc = quantity.get(item.id) ?? { item, amount: 0, notes: [], manual: false }
    const converted = toItemUnit(scaled, ing.unit, item)
    if (converted === null) acc.manual = true
    else {
      acc.amount += converted.amount
      if (converted.note && !acc.notes.includes(converted.note)) acc.notes.push(converted.note)
    }
    quantity.set(item.id, acc)
  }

  const lines: WithdrawalLine[] = [...quantity.values()].map(({ item, amount, notes, manual }) => {
    const rounded = manual ? 0 : roundUnit(amount, item.unit)
    return {
      pantryItemId: item.id,
      name: item.name,
      unit: item.unit,
      amount: rounded,
      capped: rounded > item.qty,
      suggested: manual ? 0 : Math.min(rounded, item.qty),
      inStock: item.qty,
      checked: item.qty > 0 && !manual,
      mode: 'quantity',
      note: notes.length > 0 ? notes.join('; ') : null,
      manual,
    }
  })

  return {
    recipeId: recipe.id,
    servings,
    lines,
    levelLines: [...level.values()],
    untracked,
  }
}

/**
 * Restock lines only for quantity-tracked items this cook drew down to at or below par.
 * Items low before the cook that the plan does not touch never appear.
 */
export function restockLines(
  plan: WithdrawalPlan,
  confirmed: { pantryItemId: string; amount: number }[],
  items: PantryItem[],
): RestockLine[] {
  const byId = new Map(items.map((i) => [i.id, i]))
  const planned = new Set(plan.lines.map((l) => l.pantryItemId))
  const drawn = new Map<string, number>()
  for (const c of confirmed) {
    if (!planned.has(c.pantryItemId) || c.amount <= 0) continue
    drawn.set(c.pantryItemId, (drawn.get(c.pantryItemId) ?? 0) + c.amount)
  }
  const out: RestockLine[] = []
  for (const [id, amount] of drawn) {
    const item = byId.get(id)
    if (!item || item.trackingMode === 'level') continue
    const left = Math.max(0, item.qty - amount)
    if (left <= item.par) {
      out.push({
        pantryItemId: id,
        name: item.name,
        note: `Running low, ${fmtQty(left, item.unit)} left, par ${fmtQty(item.par, item.unit)}`,
      })
    }
  }
  return out
}
