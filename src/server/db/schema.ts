/**
 * Drizzle schema. Shape follows docs/ARCHITECTURE.md section 4 as amended by
 * docs/specs/golden-bowl.md "Schema". Columns are snake_case, TS keys camelCase.
 * Numeric columns use mode 'number' so services see numbers.
 */
import {
  bigint,
  bigserial,
  boolean,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from 'drizzle-orm/pg-core'

const num = (name: string) => numeric(name, { mode: 'number' })
const ts = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' })

export const recipes = pgTable('recipes', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  subtitle: text('subtitle'),
  category: text('category').notNull(),
  cuisine: text('cuisine'),
  servings: integer('servings').notNull(),
  timeActive: text('time_active'),
  timeTotal: text('time_total'),
  timeLabel: text('time_label'),
  provenance: text('provenance'),
  source: text('source'),
  tags: text('tags').array().notNull().default([]),
  notes: text('notes'),
  origin: text('origin').notNull().default('manual'),
  createdAt: ts('created_at').notNull().defaultNow(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
})

export const pantryItems = pgTable('pantry_items', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  qty: num('qty').notNull().default(0),
  unit: text('unit').notNull().default(''),
  par: num('par').notNull().default(0),
  category: text('category').notNull(),
  location: text('location').notNull().default('pantry'),
  tags: text('tags').array().notNull().default([]),
  trackingMode: text('tracking_mode').notNull().default('quantity'),
  packageUnit: text('package_unit'),
  packageContains: num('package_contains'),
  archivedAt: ts('archived_at'),
  updatedAt: ts('updated_at').notNull().defaultNow(),
})

export const recipeIngredients = pgTable(
  'recipe_ingredients',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    recipeId: text('recipe_id')
      .notNull()
      .references(() => recipes.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    name: text('name').notNull(),
    amount: num('amount'),
    unit: text('unit').notNull().default(''),
    note: text('note'),
    optional: boolean('optional').notNull().default(false),
    groupName: text('group_name').notNull().default(''),
    pantryItemId: text('pantry_item_id').references(() => pantryItems.id, { onDelete: 'set null' }),
  },
  (t) => [unique('recipe_ingredients_recipe_position').on(t.recipeId, t.position)],
)

export const recipeSteps = pgTable(
  'recipe_steps',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    recipeId: text('recipe_id')
      .notNull()
      .references(() => recipes.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    timerSeconds: integer('timer_seconds'),
    ingredientPositions: integer('ingredient_positions').array().notNull().default([]),
  },
  (t) => [unique('recipe_steps_recipe_position').on(t.recipeId, t.position)],
)

export const cookLog = pgTable(
  'cook_log',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    recipeId: text('recipe_id').references(() => recipes.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    servings: integer('servings').notNull(),
    /** Client-generated, makes finishing a cook idempotent. Null only on rows from before it existed. */
    clientId: text('client_id'),
    at: ts('at').notNull().defaultNow(),
  },
  (t) => [uniqueIndex('cook_log_client_id_unique').on(t.clientId)],
)

/** Append-only. No service ever updates or deletes a row. No cascade from the item. */
export const pantryAdjustments = pgTable('pantry_adjustments', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  pantryItemId: text('pantry_item_id')
    .notNull()
    .references(() => pantryItems.id, { onDelete: 'restrict' }),
  delta: num('delta').notNull(),
  unit: text('unit').notNull(),
  reason: text('reason').notNull(),
  source: text('source').notNull(),
  note: text('note'),
  cookLogId: bigint('cook_log_id', { mode: 'number' }).references(() => cookLog.id, {
    onDelete: 'set null',
  }),
  clientId: text('client_id').notNull().unique(),
  at: ts('at').notNull().defaultNow(),
})

export const shoppingList = pgTable('shopping_list', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  qty: num('qty'),
  unit: text('unit').notNull().default(''),
  note: text('note'),
  pantryItemId: text('pantry_item_id').references(() => pantryItems.id, { onDelete: 'set null' }),
  /** open, ordered, delivered or bought. Replaces the old done flag. */
  status: text('status').notNull().default('open'),
  /** The Instacart checkout link, set when the line is marked ordered. */
  orderUrl: text('order_url'),
  orderedAt: ts('ordered_at'),
  autoAdded: boolean('auto_added').notNull().default(false),
  /** Who last wrote the line: ui, mcp or seed. */
  source: text('source').notNull().default('ui'),
  addedAt: ts('added_at').notNull().defaultNow(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
})

/** Dinner: the recipe, or a note, set for one date. Keyed by the device's calendar date, stored as text. */
export const dinners = pgTable('dinners', {
  date: text('date').primaryKey(),
  recipeId: text('recipe_id').references(() => recipes.id, { onDelete: 'set null' }),
  servings: integer('servings'),
  note: text('note'),
  /** Who last set the dinner: ui, mcp or seed. */
  source: text('source').notNull().default('ui'),
  updatedAt: ts('updated_at').notNull().defaultNow(),
})

export const settings = pgTable('settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').notNull(),
})
