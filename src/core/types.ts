/**
 * Shared domain shapes. Zod schemas plus inferred types, imported by the SPA,
 * the REST layer, and the MCP server alike. Everything is camelCase here; the
 * database layer maps to snake_case. Vocabulary follows CONTEXT.md.
 * Pure: no I/O, no React, no database.
 */
import { z } from 'zod'

// ---------------------------------------------------------------- enums

export const RecipeCategory = z.enum([
  'dinner',
  'breakfast',
  'kids-lunch',
  'snack',
  'dessert',
  'baking',
  'basics',
])
export type RecipeCategory = z.infer<typeof RecipeCategory>

export const PantryCategory = z.enum([
  'produce',
  'meat',
  'dairy',
  'pantry',
  'baking',
  'spice',
  'condiment',
  'kids-lunch',
  'snack',
  'breakfast',
  'frozen',
  'other',
])
export type PantryCategory = z.infer<typeof PantryCategory>

export const Location = z.enum(['pantry', 'fridge', 'freezer'])
export type Location = z.infer<typeof Location>

/**
 * Tracking mode: "Whether a pantry item is tracked by quantity (a number in a
 * base unit, deducted by cooks) or by level (a glance, never deducted)."
 */
export const TrackingMode = z.enum(['quantity', 'level'])
export type TrackingMode = z.infer<typeof TrackingMode>

/** Level: "How much of a level-tracked item remains, read as full, half, low, or out." */
export const Level = z.enum(['full', 'half', 'low', 'out'])
export type Level = z.infer<typeof Level>

/** Reason: "Why an adjustment happened: cooked, restocked, correction, used, or initial." */
export const Reason = z.enum(['cooked', 'restocked', 'correction', 'used', 'initial'])
export type Reason = z.infer<typeof Reason>

/** Source: "Who made an adjustment: ui, mcp, or seed." */
export const Source = z.enum(['ui', 'mcp', 'seed'])
export type Source = z.infer<typeof Source>

/** candidate: written by Claude for a pick, kept out of the library until the owner says yes. */
export const RecipeOrigin = z.enum(['manual', 'claude', 'imported', 'candidate'])
export type RecipeOrigin = z.infer<typeof RecipeOrigin>

/** Stock status: "One of have, low, out, or untracked, derived from quantity against par, or from level." */
export const StockStatus = z.enum(['have', 'low', 'out', 'untracked'])
export type StockStatus = z.infer<typeof StockStatus>

// ---------------------------------------------------------------- units

const MASS_UNITS = ['g', 'kg', 'oz', 'lb'] as const
const VOLUME_UNITS = ['ml', 'l', 'tsp', 'tbsp', 'cup', 'fl oz', 'pinch'] as const
const COUNT_UNITS = [
  '',
  'clove',
  'slice',
  'can',
  'jar',
  'bag',
  'box',
  'head',
  'bunch',
  'stalk',
  'sprig',
  'loaf',
  'pkg',
  'pack',
  'bottle',
  'carton',
  'dozen',
  'piece',
] as const

/** Mass, volume, and count never interconvert (CLAUDE.md invariant 3). */
export const UNIT_FAMILIES: Record<'mass' | 'volume' | 'count', readonly string[]> = {
  mass: MASS_UNITS,
  volume: VOLUME_UNITS,
  count: COUNT_UNITS,
}

const KNOWN_UNITS: ReadonlySet<string> = new Set([...MASS_UNITS, ...VOLUME_UNITS, ...COUNT_UNITS])

const COUNTABLE_ALIASES: ReadonlySet<string> = new Set(['ct', 'each', 'pcs', 'pc'])

/** Plural spellings of count units that arrive as input. `piece` is a unit of its own, so `pieces` is its plural. */
const UNIT_SINGULARS: Readonly<Record<string, string>> = { pieces: 'piece', packs: 'pack', cartons: 'carton' }

/** Countable: "The bare unit, written as an empty unit... Input `ct` is normalised to it." */
export function normalizeUnit(u: string): string {
  const s = u.trim().toLowerCase()
  if (COUNTABLE_ALIASES.has(s)) return ''
  return UNIT_SINGULARS[s] ?? s
}

/** A unit from the known set. Input is normalised first, so 'ct' becomes ''. */
/** A unit as a cook writes it on a shopping line: normalised when known, kept as typed otherwise. */
export const LooseUnit = z.preprocess((v) => {
  if (typeof v !== 'string') return v
  const n = normalizeUnit(v.trim())
  if (KNOWN_UNITS.has(n)) return n
  const one = normalizeUnit(n.replace(/s$/, ''))
  return KNOWN_UNITS.has(one) ? one : n
}, z.string().max(24))

export const Unit = z.preprocess(
  (v) => (typeof v === 'string' ? normalizeUnit(v) : v),
  z.string().refine((s) => KNOWN_UNITS.has(s), { message: 'Unknown unit' }),
)
export type Unit = z.infer<typeof Unit>

// ---------------------------------------------------------------- recipes

/**
 * Ingredient: "A line in a recipe calling for an amount of something. May link
 * to one pantry item." Amount null means to taste.
 */
export const Ingredient = z.object({
  position: z.number().int().min(0),
  name: z.string(),
  amount: z.number().nullable(),
  unit: Unit.default(''),
  note: z.string().default(''),
  optional: z.boolean().default(false),
  group: z.string().default(''),
  pantryItemId: z.string().nullable(),
})
export type Ingredient = z.infer<typeof Ingredient>

/**
 * Step: "One instruction in a recipe, with an optional timer and the
 * ingredients it uses. Ingredients no step claims belong to the first step."
 */
export const Step = z.object({
  position: z.number().int().min(0),
  title: z.string(),
  body: z.string(),
  timerSeconds: z.number().int().nullable(),
  ingredientPositions: z.array(z.number().int()).default([]),
})
export type Step = z.infer<typeof Step>

/** Recipe: "A titled set of ingredients and steps for a stated number of servings, with provenance." */
export const Recipe = z.object({
  id: z.string(),
  title: z.string(),
  subtitle: z.string().nullable(),
  category: RecipeCategory,
  /** Cuisine: "The cooking tradition a recipe belongs to, named the way a cook would say it." Free text. */
  cuisine: z.string().nullable().default(null),
  servings: z.number().int().positive(),
  timeActive: z.string().nullable(),
  timeTotal: z.string().nullable(),
  timeLabel: z.string().nullable(),
  provenance: z.string().nullable(),
  source: z.string().nullable(),
  tags: z.array(z.string()).default([]),
  notes: z.string().nullable(),
  origin: RecipeOrigin.default('manual'),
  ingredients: z.array(Ingredient),
  steps: z.array(Step),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
})
export type Recipe = z.infer<typeof Recipe>

export const RecipeInput = Recipe.omit({ createdAt: true, updatedAt: true })
export type RecipeInput = z.infer<typeof RecipeInput>

// ---------------------------------------------------------------- pantry

/**
 * Pantry item: "A thing kept in stock, with a quantity, a unit, and a par."
 * Par: "The quantity at or below which a quantity-tracked pantry item counts as low."
 */
export const PantryItem = z.object({
  id: z.string(),
  name: z.string(),
  qty: z.number().min(0),
  unit: Unit,
  par: z.number().min(0),
  category: PantryCategory,
  location: Location.default('pantry'),
  tags: z.array(z.string()).default([]),
  trackingMode: TrackingMode.default('quantity'),
  packageUnit: z.string().nullable(),
  packageContains: z.number().positive().nullable(),
  archivedAt: z.string().nullable(),
  updatedAt: z.string().optional(),
})
export type PantryItem = z.infer<typeof PantryItem>

/** Entry convenience: level or packagesOnHand may stand in for a raw qty. */
export const PantryItemInput = PantryItem.omit({ updatedAt: true }).extend({
  qty: z.number().min(0).default(0),
  par: z.number().min(0).default(0),
  trackingMode: TrackingMode.default('quantity'),
  level: Level.optional(),
  packagesOnHand: z.number().optional(),
})
export type PantryItemInput = z.infer<typeof PantryItemInput>

/**
 * Partial edit of a pantry item. Quantity is never patched here: a change of tracking mode
 * converts it and writes a correction adjustment. `unit` is only read when switching a level
 * item to quantity tracking and names the base unit the quantity will be kept in.
 */
export const PantryItemPatch = z.object({
  name: z.string().min(1).optional(),
  par: z.number().min(0).optional(),
  category: PantryCategory.optional(),
  location: Location.optional(),
  tags: z.array(z.string()).optional(),
  packageUnit: z.string().nullable().optional(),
  packageContains: z.number().positive().nullable().optional(),
  trackingMode: TrackingMode.optional(),
  unit: Unit.optional(),
})
export type PantryItemPatch = z.infer<typeof PantryItemPatch>

/**
 * A unit change on a quantity-tracked item: the new unit and what is on hand now, in it.
 * The service clears par and package (they were in the old unit) and writes one `correction`.
 */
export const PantryUnitChange = z.object({
  unit: Unit,
  qty: z.number().min(0),
  clientId: z.string().min(1),
})
export type PantryUnitChange = z.infer<typeof PantryUnitChange>

/** Package: "The unit a pantry item is bought and handled in... and how much of the item's base unit one package contains." */
export const Package = z.object({
  unit: z.string(),
  contains: z.number(),
})
export type Package = z.infer<typeof Package>

/**
 * Adjustment: "One append-only ledger row that changes a pantry item's
 * quantity by a delta, with a reason and a source."
 */
export const Adjustment = z.object({
  id: z.number(),
  pantryItemId: z.string(),
  delta: z.number(),
  unit: Unit,
  reason: Reason,
  source: Source,
  note: z.string().nullable(),
  cookLogId: z.number().nullable(),
  clientId: z.string(),
  at: z.string(),
})
export type Adjustment = z.infer<typeof Adjustment>

/** A request to change a quantity: exactly one of delta, qty (absolute), or level. */
export const AdjustInput = z
  .object({
    pantryItemId: z.string(),
    clientId: z.string(),
    reason: Reason,
    source: Source,
    note: z.string().optional(),
    delta: z.number().optional(),
    qty: z.number().min(0).optional(),
    level: Level.optional(),
  })
  .refine(
    (v) => [v.delta, v.qty, v.level].filter((x) => x !== undefined).length === 1,
    { message: 'Provide exactly one of delta, qty, or level' },
  )
export type AdjustInput = z.infer<typeof AdjustInput>

// ---------------------------------------------------------------- cooking

/** Cook log entry: "The record of a finished cook." */
export const CookLogEntry = z.object({
  id: z.number(),
  recipeId: z.string().nullable(),
  title: z.string(),
  servings: z.number(),
  at: z.string(),
})
export type CookLogEntry = z.infer<typeof CookLogEntry>

/**
 * Cook session: "The cook in progress on this device: recipe, servings, step,
 * timer targets, start time." Client-side only. Timers store a target epoch
 * ms, never a counter.
 */
export const CookSession = z.object({
  recipeId: z.string(),
  servings: z.number(),
  stepIndex: z.number().int(),
  timerTargets: z.record(z.string(), z.number().nullable()),
  startedAt: z.number(),
})
export type CookSession = z.infer<typeof CookSession>

// ---------------------------------------------------------------- calendar

/** A plain calendar date, the device's own, as YYYY-MM-DD. Never converted. */
export const CalendarDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected a date as YYYY-MM-DD')
export type CalendarDate = z.infer<typeof CalendarDate>

/** Dinner: "The recipe, or a note such as "out" or "leftovers", set for one date's evening meal. One per date." */
export const Dinner = z.object({
  date: CalendarDate,
  recipeId: z.string().nullable(),
  /** The recipe's title at read time. Null when the dinner is a note or the recipe is gone. */
  title: z.string().nullable(),
  /** Null means the recipe's own servings. */
  servings: z.number().int().positive().nullable(),
  note: z.string().nullable(),
  source: Source.default('ui'),
  updatedAt: z.string().optional(),
})
export type Dinner = z.infer<typeof Dinner>

export const DinnerInput = z
  .object({
    date: CalendarDate,
    recipeId: z.string().nullable().optional(),
    servings: z.number().int().positive().nullable().optional(),
    note: z.string().trim().min(1).nullable().optional(),
  })
  .refine((v) => !!v.recipeId || !!v.note, { message: 'A dinner needs a recipe or a note' })
export type DinnerInput = z.infer<typeof DinnerInput>

// ---------------------------------------------------------------- shopping

/**
 * Shopping status: where a line is in the loop. open (to buy), ordered (a cart was built and
 * paid for), delivered (the bags came, not yet put away), bought (put away, or ticked off).
 */
export const ShoppingStatus = z.enum(['open', 'ordered', 'delivered', 'bought'])
export type ShoppingStatus = z.infer<typeof ShoppingStatus>

/** Who made a shopping line change: ui, mcp, or seed. The same set as an adjustment's source. */
export const ShoppingSource = Source
export type ShoppingSource = Source

/** Shopping line: "An entry on the shopping list, with an optional quantity and a free-text note." */
export const ShoppingLine = z.object({
  id: z.string(),
  name: z.string(),
  qty: z.number().nullable(),
  unit: LooseUnit.default(''),
  note: z.string().nullable(),
  pantryItemId: z.string().nullable(),
  status: ShoppingStatus.default('open'),
  /** The Instacart checkout link, set when the line is marked ordered. */
  orderUrl: z.string().nullable(),
  orderedAt: z.string().optional(),
  autoAdded: z.boolean().default(false),
  source: ShoppingSource.default('ui'),
  addedAt: z.string().optional(),
  updatedAt: z.string().optional(),
})
export type ShoppingLine = z.infer<typeof ShoppingLine>

export const ShoppingLineInput = z.object({
  name: z.string(),
  qty: z.number().nullable().optional(),
  unit: LooseUnit.optional(),
  note: z.string().nullable().optional(),
  pantryItemId: z.string().nullable().optional(),
  /** A computed need replaces itself: when the open line's unit matches, qty becomes the larger of the two rather than the sum. */
  replace: z.boolean().optional(),
})
export type ShoppingLineInput = z.infer<typeof ShoppingLineInput>

// ---------------------------------------------------------------- core output shapes

/**
 * Withdrawal plan: "The proposed set of adjustments a cook would make, shown
 * for confirmation before any of it lands." One line per quantity-tracked
 * pantry item, duplicates merged.
 */
export const WithdrawalLine = z.object({
  pantryItemId: z.string(),
  name: z.string(),
  unit: z.string(),
  /** Converted to the pantry unit, before capping. */
  amount: z.number(),
  capped: z.boolean(),
  /** The amount to propose: `amount` capped at `inStock`, 0 when manual. Confirm from this, never from `amount`. */
  suggested: z.number(),
  inStock: z.number(),
  checked: z.boolean(),
  mode: z.literal('quantity'),
  /** Conversion labels, e.g. "via 1 head = 10 cloves". */
  note: z.string().nullable(),
  /** True when a cross-family conversion failed and the owner must type the number. */
  manual: z.boolean(),
})
export type WithdrawalLine = z.infer<typeof WithdrawalLine>

/** A level-tracked item a cook touches; never deducted, shown for a level check. */
export const LevelLine = z.object({
  pantryItemId: z.string(),
  name: z.string(),
  mode: z.literal('level'),
  currentLevel: Level,
  ingredientNames: z.array(z.string()),
})
export type LevelLine = z.infer<typeof LevelLine>

/** An ingredient with no linked pantry item. */
export const UntrackedLine = z.object({
  ingredientName: z.string(),
  amount: z.number().nullable(),
  unit: z.string(),
})
export type UntrackedLine = z.infer<typeof UntrackedLine>

export const WithdrawalPlan = z.object({
  recipeId: z.string(),
  servings: z.number(),
  lines: z.array(WithdrawalLine),
  levelLines: z.array(LevelLine),
  untracked: z.array(UntrackedLine),
})
export type WithdrawalPlan = z.infer<typeof WithdrawalPlan>

export const RestockLine = z.object({
  pantryItemId: z.string(),
  name: z.string(),
  note: z.string(),
})
export type RestockLine = z.infer<typeof RestockLine>

/** Gap: "An ingredient that is short or missing for a recipe at a servings count, with the shortfall." */
export const Gap = z.object({
  ingredientPosition: z.number().int(),
  ingredientName: z.string(),
  status: StockStatus,
  /** In the pantry unit. */
  shortfall: z.number().nullable(),
  unit: z.string().nullable(),
  manual: z.boolean(),
  /** An optional ingredient never makes a recipe short. */
  optional: z.boolean().default(false),
  /** The pantry item's own name, for copy. Null when untracked. */
  itemName: z.string().nullable().default(null),
  /** The pantry item the line is checked against. Null when untracked. */
  pantryItemId: z.string().nullable().default(null),
})
export type Gap = z.infer<typeof Gap>

/** Shortfall: one item short across a run of dinners, the amounts summed in the item unit. */
export const Shortfall = z.object({
  pantryItemId: z.string(),
  name: z.string(),
  /** Null when any line needs typing by hand, or the item is tracked by level. */
  shortfall: z.number().nullable(),
  unit: z.string().nullable(),
  manual: z.boolean(),
})
export type Shortfall = z.infer<typeof Shortfall>

/** Mark body: lines to ordered (with the cart link) or delivered. */
export const ShoppingMarkBody = z.object({
  ids: z.array(z.string()).min(1),
  status: z.enum(['ordered', 'delivered']),
  url: z.string().optional(),
})
export type ShoppingMarkBody = z.infer<typeof ShoppingMarkBody>

// ---------------------------------------------------------------- put away

/** One quantity line of a put away plan: what the owner confirms to restock. */
export const PutAwayLine = z.object({
  lineId: z.string(),
  pantryItemId: z.string(),
  name: z.string(),
  /** The pantry item's unit. */
  unit: z.string(),
  /** Proposed restock in the item unit. Null when the owner must say how much. */
  suggested: z.number().nullable(),
  packages: z.number().nullable(),
  checked: z.boolean(),
  note: z.string().nullable(),
})
export type PutAwayLine = z.infer<typeof PutAwayLine>

/** A level tracked item that returns to full on put away. */
export const PutAwayLevelLine = z.object({
  lineId: z.string(),
  pantryItemId: z.string(),
  name: z.string(),
  currentLevel: Level,
})
export type PutAwayLevelLine = z.infer<typeof PutAwayLevelLine>

/** Put away plan: the proposed restock for delivered lines, shown for confirmation. */
export const PutAwayPlan = z.object({
  lines: z.array(PutAwayLine),
  levelLines: z.array(PutAwayLevelLine),
  untracked: z.array(
    z.object({ lineId: z.string(), name: z.string(), qty: z.number().nullable(), unit: z.string() }),
  ),
})
export type PutAwayPlan = z.infer<typeof PutAwayPlan>

/** Put away body: the lines the owner confirmed, and the level items to return to full. */
export const PutAwayBody = z.object({
  confirmed: z.array(
    z.object({
      lineId: z.string(),
      pantryItemId: z.string(),
      amount: z.number(),
      clientId: z.string().min(1),
    }),
  ),
  levels: z.array(
    z.object({
      lineId: z.string(),
      pantryItemId: z.string(),
      level: Level.default('full'),
      clientId: z.string().min(1),
    }),
  ),
})
export type PutAwayBody = z.infer<typeof PutAwayBody>
