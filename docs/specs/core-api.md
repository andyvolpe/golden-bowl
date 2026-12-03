# Core module public contract

The services layer, the REST function, the MCP function, and the UI import only these names
from `src/core`. Types come from `src/core/types.ts` (BOWL-2). Everything here is pure: no I/O,
no React, no database, no `Date.now()` inside anything whose output is asserted. Time, when
needed, is a parameter.

## units.ts

The count family (`UNIT_FAMILIES.count` in `types.ts`) is what a cook counts: the bare unit `''`
(each), `clove`, `bunch`, `bag`, `box`, `jar`, `loaf`, `bottle`, `pack`, `pkg`, `head`, `stalk`,
`slice`, `sprig`, `can`, `carton`, `dozen`, `piece`. Each has a plural for display. Input `ct`,
`each`, `pc`, `pcs` normalise to the bare unit; `pieces`, `packs`, `cartons` to their singular.

- `family(unit: string): 'mass' | 'volume' | 'count' | null`
- `isCount(unit: string): boolean`
- `isCountUnit(unit: string): boolean`
  True for the count family, including the bare countable unit.
- `assertWhole(qty: number, unit: string): void`
  Throws for a fractional quantity in a count-family unit (invariant 4); other units pass.
  Services turn the throw into a BadRequest.
- `conv(amount: number, from: string, to: string): number | null`
  Within a family only. Count units convert only to themselves, except `dozen` which is 12
  bare units and back. Cross-family returns null. Never guesses a density.
- `roundUnit(amount: number, unit: string): number`
  Count units round to nearest whole, floor of 1 when the input is above 0. Mass and volume
  round to a sensible precision for display (whole grams and millilitres above 10, one
  decimal below; tsp and tbsp to the nearest quarter; cups to the nearest eighth).
- `fmtAmt(amount: number | null, unit: string): string`
  null renders as "to taste". Volume in tsp, tbsp, cup renders as cook's fractions
  ("1/2", "1 1/4", "2/3"). Metric mass and volume render as decimals with the unit. Count
  renders as a whole number with the unit name pluralised when not bare.
- `pluralUnit(unit: string, count: number): string`
  The count unit's name, pluralised when the count is not exactly one (`cloves`, `loaves`,
  `cartons`, `pieces`; `dozen` stays `dozen`).
- `fmtQty(qty: number, unit: string): string`
  Tabular variant for the quantity column: no fractions, fixed precision, unit suffix.
  Count-family quantities render with no decimals (2.4 bag is "2 bags"); level items are
  never shown through it.

## shopping.ts

- `buyable(shortfall: number | null, unit: string, pkg: { unit: string, contains: number | null } | null): { qty: number | null, unit: string, note: string | null }`
  A shortfall in the item unit, as an amount a shop sells. A null shortfall gives
  `{ qty: null, unit: '', note: 'check how much' }`: the owner is asked, never guessed for. A
  package whose `contains` is in the item unit gives whole packages, `ceil(shortfall / contains)`,
  in the package unit, with the exact need in the note through `fmtQty` (`about 3493 g`). A
  package whose unit equals the item unit (bags of chips held by the bag) is not a conversion and
  takes the count rule. A count rounds up to a whole (invariant 4). `g` rounds up to the next 50
  under 500 and 100 at or above; `ml` to 100 under 1000 and 250 at or above; note null in those
  cases. Any other unit passes through unchanged. Float dust under 1e-9 is not a fraction.

- `putAwayPlan(lines: ShoppingLine[], items: PantryItem[]): PutAwayPlan`
  The proposed restock for delivered lines. A line with no pantry item, or whose item is archived
  or missing, goes to `untracked`; a level tracked item to `levelLines` (to return to full);
  anything else to `lines`, one per pantry item, in the item's unit. With a package set the
  package is what arrived: a line in the package unit puts away `qty` packages (1 when null), a
  line in the item unit puts away `ceil(qty / contains)` packages, both with note
  `2 packs of 200 g`; any other unit or a null qty gives `suggested: null`, `packages: null`,
  `checked: false`, note `check how much`. With no package, a line in the item unit gives
  `suggested = qty`, checked; null qty or another unit asks. Counts are whole. Two lines for one
  item sum when both are known, else ask. Never converts across families.

## prompts.ts

- `PromptName = 'cook_tonight' | 'plan_week' | 'order_list' | 'plan_and_shop_week'`
- `SHARED_RULES: string`
- `PROMPTS: Record<PromptName, { title, description, args: Record<string, string>, text(args): string }>`
  The four prompts the owner's Claude is given. The MCP server registers them from this table and
  the app builds its handoff links from the same text.
- `promptText(name: PromptName, args?: Record<string, string | undefined>): string`

## scaling.ts

- `scaleRecipe(recipe: Recipe, servings: number): Recipe`
  Returns a copy with every non-null ingredient amount multiplied by servings / recipe.servings
  and passed through `roundUnit`. Steps and everything else unchanged.
- `scaleAmount(amount: number, unit: string, from: number, to: number): number`

## packages.ts

- `TYPICAL_PACKAGES`: the built-in table. Entries have `match` (lowercase substrings matched
  against the item name), `category` (fallback match), `unit` (package unit name), `contains`
  (how much of the base unit), `baseUnit`. Must include at least: vinegar bottle 500 ml, olive
  oil bottle 750 ml, neutral oil bottle 950 ml, soy sauce bottle 500 ml, canned tomatoes can
  400 g, tomato paste tube 200 g, butter block 454 g, eggs dozen 12, flour bag 2270 g, sugar
  bag 1800 g, stock carton 950 ml, milk carton 1890 ml, garlic head 10 clove, lemon 1, bread
  loaf 1, dried spice jar 50 g, whole spice jar 40 g, pasta bag 500 g, rice bag 900 g, cheese
  block 225 g, bacon pack 340 g, ground meat pack 450 g.
- `lookupPackage(name: string, category: PantryCategory, unit: string): Package | null`
  Name match first, then category default, then null. Returned `contains` is in `unit` when
  the families agree, otherwise null (never guess across families).
- `packageDefaultsFor(category: PantryCategory): { trackingMode: TrackingMode, packageUnit: string }`
  `packageUnit` is the package name for a level item with no known package: `jar` for spice
  and condiment, otherwise `package`.
  spice and condiment are level; everything else quantity.
- `LEVEL_VALUES: Record<Level, number>` = full 1, half 0.5, low 0.25, out 0.
- `LEVEL_PAR = 0.25`
- `levelFromQty(qty: number): Level` (nearest of the four, 0 only when exactly 0)
- `qtyFromLevel(level: Level): number`

## pantry.ts

- `status(item: PantryItem): StockStatus`
  qty 0 is out; qty <= par is low; else have. Works for both tracking modes because level
  items store qty in packages with par 0.25.
- `fillRatio(item: PantryItem): number` (qty / par, capped at 1 for display)
- `ingredientStatus(ing: Ingredient, item: PantryItem | null, servings: number, recipeServings: number): Gap`
  untracked when no item; manual when families differ; otherwise compares the scaled,
  converted amount with qty and reports status and shortfall in the item's unit. Level items
  report status with shortfall null.
- `gaps(recipe: Recipe, items: PantryItem[], servings: number): Gap[]`
  One Gap per ingredient, in position order. Each carries `pantryItemId` when tracked.
- `mergeShortfalls(gaps: Gap[]): Shortfall[]`
  The week's shopping in one pass: the short lines from any number of dinners' gaps, merged
  by pantry item, numeric shortfalls summed in the item unit. A manual line makes the item
  manual with a null amount; a low or out level item appears once with a null amount.
  Optional, ready and untracked lines drop out. Order is first appearance.

## withdraw.ts

- `buildWithdrawalPlan(recipe: Recipe, items: PantryItem[], servings: number): WithdrawalPlan`
  Quantity-tracked linked ingredients become `lines`: scaled, converted into the item's
  unit (using the item's package when the ingredient unit is the package unit or vice
  versa, with a `note` label like "via 1 head = 10 cloves"), merged per pantry item (sum),
  capped at qty with `capped` true, `amount` holding the uncapped number, `suggested` the capped one (0 when manual), `checked` true
  unless qty is 0 (then false), `manual` true with amount 0 when conversion fails.
  Level-tracked linked ingredients become `levelLines`, one per item, with the ingredient
  names that use it. Unlinked ingredients become `untracked`. Optional ingredients are
  included like any other.
- `restockLines(plan: WithdrawalPlan, confirmed: { pantryItemId: string, amount: number }[], items: PantryItem[]): RestockLine[]`
  For each confirmed quantity line, the item's qty after subtracting amount; if that is at or
  below par, a RestockLine with note "Running low, X left, par Y" using fmtQty. Only items the
  cook drew down. Never level items.

## warnings.ts

- `bakingWarnings(recipe: RecipeInput): string[]`
  Only for category baking. One warning per ingredient in a volume unit other than tsp,
  tbsp, pinch, ml, l, naming the line. Metric volume (ml, l) is exempt on purpose: 120 ml of
  milk is fine in a baking recipe, cups and spoons are the problem. One warning per step whose body contains a number equal to a
  non-null ingredient amount of that recipe, naming the step title.

## queue.ts

- `type QueueEntry = { clientId: string, input: AdjustInput, state: 'pending' | 'sent' | 'acked' | 'failed', attempts: number }`
- `type QueueState = { entries: QueueEntry[] }`
- `emptyQueue(): QueueState`
- `enqueue(q, input: AdjustInput): QueueState` (no-op if clientId already present)
- `markSent(q, clientId)`, `markAcked(q, clientId)`, `markFailed(q, clientId)` (failed returns to pending with attempts + 1)
- `nextToSend(q): QueueEntry | null` (first pending)
- `pendingDeltaFor(q, pantryItemId): number` (sum of pending and sent deltas, for optimistic display)
- `toDelta(input: { qty: number }, lastKnownQty: number): number` helper for "set to X"

## slug.ts

- `slugify(name: string): string` lowercase ASCII, hyphens, no leading or trailing hyphen.

## types.ts, the shapes added for the item page and the list

- `PantryUnitChange = { unit: Unit, qty: number, clientId: string }`
  The body of a unit change: the new unit and what is on hand now, in it. The service clears par
  and package (both were in the old unit) and writes one `correction`.
- `ShoppingLineInput` carries `replace?: boolean`: a computed need replaces itself. When the open
  line's unit matches, qty becomes the larger of the two rather than the sum.

- `ShoppingStatus = 'open' | 'ordered' | 'delivered' | 'bought'` and `ShoppingSource` (the adjustment `Source`).
  `ShoppingLine` drops `done` and gains `status`, `orderUrl`, `orderedAt?`, `updatedAt?` and `source`;
  `Dinner` gains `source`.
- `PutAwayLine`, `PutAwayLevelLine`, `PutAwayPlan`: the shapes `putAwayPlan` returns.
- `ShoppingMarkBody = { ids, status: 'ordered' | 'delivered', url? }` and
  `PutAwayBody = { confirmed: { lineId, pantryItemId, amount, clientId }[], levels: { lineId, pantryItemId, level, clientId }[] }`:
  the REST bodies.

## index.ts

Re-exports everything above plus `types.ts`.
