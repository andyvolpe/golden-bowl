import { McpServer, ResourceTemplate } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import {
  CalendarDate,
  DinnerInput,
  Level,
  levelFromQty,
  Location,
  PantryCategory,
  PantryItem,
  PROMPTS,
  promptText,
  Reason,
  RecipeCategory,
  RecipeInput,
  RecipeOrigin,
  ShoppingLineInput,
  status,
  TrackingMode,
  type PromptName,
} from '../../src/core/index'
import type { Location as LocationT, PantryCategory as PantryCategoryT } from '../../src/core/index'
import { NotFound, type Services } from '../../src/server/services/index'

type ToolResult = {
  content: { type: 'text'; text: string }[]
  structuredContent?: Record<string, unknown>
  isError?: boolean
}

const ok = (result: unknown): ToolResult => ({
  content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
  structuredContent: { result } as Record<string, unknown>,
})

const fail = (e: unknown): ToolResult => ({
  content: [{ type: 'text', text: e instanceof Error ? e.message : String(e) }],
  isError: true,
})

/** Wrap a handler so failures come back as isError results, never thrown through the transport. */
const guard =
  <A>(fn: (args: A) => Promise<unknown>) =>
  async (args: A): Promise<ToolResult> => {
    try {
      return ok(await fn(args))
    } catch (e) {
      return fail(e)
    }
  }

const newClientId = () => `mcp-${crypto.randomUUID()}`

const publicBase = (): string => {
  const env = (globalThis as { Netlify?: { env?: { get(k: string): string | undefined } } }).Netlify?.env
  return (env?.get('PUBLIC_URL') ?? process.env.PUBLIC_URL ?? env?.get('URL') ?? process.env.URL ?? '').replace(/\/$/, '')
}

const describeItem = (i: PantryItem) => ({
  id: i.id,
  name: i.name,
  category: i.category,
  location: i.location,
  qty: i.qty,
  unit: i.unit,
  par: i.par,
  trackingMode: i.trackingMode,
  level: i.trackingMode === 'level' ? levelFromQty(i.qty) : null,
  package: i.packageUnit ? { unit: i.packageUnit, contains: i.packageContains } : null,
  status: status(i),
  /** Set when the item is removed from the pantry; restore it with pantry_restore. */
  archivedAt: i.archivedAt,
})

/** A shopping line as Claude sends it: the shared shape, with `replace` explained for the tool. */
const ShoppingLineArg = ShoppingLineInput.extend({
  replace: z
    .boolean()
    .optional()
    .describe(
      'True when the quantity is a computed need (from recipe_gaps) rather than something to add: if an open line for the item holds the same unit, its qty becomes the larger of the two instead of the sum, so the need replaces itself when asked again.',
    ),
})

const userMessage = (text: string) => ({
  messages: [{ role: 'user' as const, content: { type: 'text' as const, text } }],
})

export function createMcpServer(services: Services): McpServer {
  const server = new McpServer({ name: 'golden-bowl', version: '1.0.0' })

  // ------------------------------------------------------------------ read tools

  server.registerTool(
    'pantry_list',
    {
      description:
        'List pantry items with id, name, qty, unit, par, trackingMode, level (for level tracked items), package and stock status, optionally filtered by category, low or out items only, or a name search. Removed items are left out unless includeArchived is true.',
      inputSchema: {
        category: PantryCategory.optional().describe('Only items in this category.'),
        lowOnly: z.boolean().optional().describe('Only items whose status is low or out.'),
        query: z.string().optional().describe('Case insensitive match on item name or tag.'),
        includeArchived: z
          .boolean()
          .optional()
          .describe('Also list removed items (archivedAt set), so one can be found and restored with pantry_restore.'),
      },
    },
    guard(async (a: { category?: PantryCategory; lowOnly?: boolean; query?: string; includeArchived?: boolean }) =>
      (await services.pantry.list(a)).map(describeItem),
    ),
  )

  server.registerTool(
    'pantry_history',
    {
      description:
        'Show the adjustment ledger for one pantry item, newest first, with delta in the item unit, reason, source and note.',
      inputSchema: {
        item: z.string().describe('Pantry item id, as returned by pantry_list.'),
        limit: z.number().int().positive().max(200).optional().describe('Maximum rows, default 50.'),
      },
    },
    guard(async (a: { item: string; limit?: number }) => services.pantry.history(a.item, a.limit)),
  )

  server.registerTool(
    'recipe_list',
    {
      description:
        'List recipes in the library with id, title, subtitle, category, cuisine, servings and time, optionally filtered by category, cuisine, a pantry item they use, or a search over title, subtitle and tags. Candidates (origin candidate, written for the Pick page and not yet kept) are left out unless includeCandidates is true.',
      inputSchema: {
        category: RecipeCategory.optional().describe('Only recipes in this category.'),
        query: z.string().optional().describe('Case insensitive match on title, subtitle or tag.'),
        cuisine: z.string().optional().describe('Only recipes of this cuisine, such as Thai; case insensitive.'),
        using: z.string().optional().describe('Only recipes with an ingredient linked to this pantry item id.'),
        includeCandidates: z.boolean().optional().describe('Also list candidates written for the Pick page.'),
      },
    },
    guard(async (a: { category?: RecipeCategory; query?: string; cuisine?: string; using?: string; includeCandidates?: boolean }) =>
      services.recipes.list(a),
    ),
  )

  server.registerTool(
    'recipe_get',
    {
      description: 'Get one full recipe, with ingredients and steps, by recipe id.',
      inputSchema: { id: z.string().describe('Recipe id, as returned by recipe_list.') },
    },
    guard(async (a: { id: string }) => {
      const r = await services.recipes.get(a.id)
      if (!r) throw new NotFound(`Recipe not found: ${a.id}`)
      return r
    }),
  )

  server.registerTool(
    'recipe_gaps',
    {
      description:
        'Report what is short or missing in the pantry for a recipe at a servings count, with shortfalls in each pantry item unit. The app computes this with its own arithmetic, so never work out quantities yourself, and treat rows marked manual as questions for the owner.',
      inputSchema: {
        id: z.string().describe('Recipe id.'),
        servings: z.number().int().positive().optional().describe('Servings to cook, default the recipe servings.'),
      },
    },
    guard(async (a: { id: string; servings?: number }) => {
      return services.recipes.gapReport(a.id, a.servings)
    }),
  )

  server.registerTool(
    'shopping_list_get',
    {
      description:
        'Get the shopping list: every line not yet bought, each with its id, name, optional quantity and unit, a note saying why it is there, and a status of open, ordered or delivered. An ordered line carries the Instacart checkout link as orderUrl. Pass includeBought to see bought lines too.',
      inputSchema: {
        includeBought: z.boolean().optional().describe('Also list lines already bought and put away.'),
      },
    },
    guard(async (a: { includeBought?: boolean }) => services.shopping.get({ includeBought: a.includeBought })),
  )

  server.registerTool(
    'cook_log_list',
    {
      description: 'List what has actually been cooked, newest first, with recipe, servings and time.',
      inputSchema: {
        since: z.string().optional().describe('ISO 8601 date or time; only cooks at or after it.'),
        limit: z.number().int().positive().max(200).optional().describe('Maximum entries.'),
      },
    },
    guard(async (a: { since?: string; limit?: number }) => services.cooks.list(a)),
  )

  // ------------------------------------------------------------------ write tools

  server.registerTool(
    'pantry_add',
    {
      description:
        'Add a new pantry item and record its initial stock. Quantity items take qty in the given unit, or packagesOnHand with a package; level items (spices, condiments) take a level. If a typical package size is assumed it is returned in the assumption note so the owner can correct it.',
      inputSchema: {
        name: z.string().describe('Item name, for example "Olive oil".'),
        category: PantryCategory,
        location: Location.optional(),
        trackingMode: TrackingMode.optional().describe('quantity or level; defaults by category.'),
        unit: PantryItem.shape.unit.optional().describe('Base unit such as g, ml, or empty for countable.'),
        qty: z.number().min(0).optional().describe('Quantity on hand in unit.'),
        par: z.number().min(0).optional().describe('Quantity at or below which the item counts as low, in unit.'),
        level: Level.optional().describe('For level tracked items: full, half, low or out.'),
        packagesOnHand: z.number().min(0).optional().describe('Number of packages on hand, converted using the package size.'),
        packageUnit: z.string().optional().describe('Package name such as bottle, jar or bag.'),
        packageContains: z.number().positive().optional().describe('How much of the base unit one package holds.'),
      },
    },
    guard(async (a: Record<string, unknown> & { name: string; category: PantryCategory }) => {
      const res = await services.pantry.add({
        ...(a as object),
        unit: (a.unit as string | undefined) ?? '',
        location: (a.location as Location | undefined) ?? 'pantry',
        tags: [],
        packageUnit: (a.packageUnit as string | undefined) ?? null,
        packageContains: (a.packageContains as number | undefined) ?? null,
        archivedAt: null,
        id: '',
        clientId: newClientId(),
        source: 'mcp',
      } as never)
      return { item: describeItem(res.item), adjustment: res.adjustment, assumption: res.adjustment.note }
    }),
  )

  server.registerTool(
    'pantry_adjust',
    {
      description:
        'Change one pantry item and write a ledger row, from this chat. Give exactly one of delta (change in the item unit), qty (new absolute quantity), or level (full, half, low, out, for level tracked items). Always confirm the change with the owner in chat first.',
      inputSchema: {
        item: z.string().describe('Pantry item id, as returned by pantry_list.'),
        delta: z.number().optional().describe('Signed change in the item unit.'),
        qty: z.number().min(0).optional().describe('New quantity in the item unit.'),
        level: Level.optional().describe('New level for a level tracked item.'),
        reason: Reason.describe('cooked, restocked, correction, used or initial.'),
        note: z.string().optional(),
        clientId: z.string().optional().describe('Optional idempotency key; repeating it writes nothing new.'),
      },
    },
    guard(async (a: { item: string; delta?: number; qty?: number; level?: Level; reason: Reason; note?: string; clientId?: string }) => {
      const res = await services.pantry.adjust({
        pantryItemId: a.item,
        clientId: a.clientId ?? newClientId(),
        reason: a.reason,
        source: 'mcp',
        note: a.note,
        delta: a.delta,
        qty: a.qty,
        level: a.level,
      })
      return { item: describeItem(res.item), adjustment: res.adjustment, duplicate: res.duplicate }
    }),
  )

  server.registerTool(
    'pantry_archive',
    {
      description:
        'Remove a pantry item so it no longer lists. Its ledger history is kept, and pantry_restore undoes it. Writes to a removed item are refused until then.',
      inputSchema: { item: z.string().describe('Pantry item id.') },
    },
    guard(async (a: { item: string }) => describeItem(await services.pantry.archive(a.item))),
  )

  server.registerTool(
    'pantry_restore',
    {
      description:
        'Restore a removed pantry item: undoes pantry_archive, so the item lists again and takes adjustments. Its history is kept throughout. Find removed items with pantry_list and includeArchived true.',
      inputSchema: { item: z.string().describe('Pantry item id.') },
    },
    guard(async (a: { item: string }) => describeItem(await services.pantry.restore(a.item))),
  )

  server.registerTool(
    'pantry_change_unit',
    {
      description:
        'Change the unit a quantity item is held in and state what is on hand now in that unit, for example onions from g to a bare count. Writes one correction row; par and package are cleared because they were in the old unit. Counts are whole. A level item or a removed item is refused. Never convert between units yourself: ask the owner what they have.',
      inputSchema: {
        item: z.string().describe('Pantry item id.'),
        unit: z.string().describe('The new unit: g, ml, a count unit such as stalk or clove, or "" for a bare count.'),
        qty: z.number().nonnegative().describe('What is on hand now, in the new unit.'),
        clientId: z.string().optional().describe('Optional idempotency key; repeating it writes nothing new.'),
      },
    },
    guard(async (a: { item: string; unit: string; qty: number; clientId?: string }) =>
      describeItem(
        await services.pantry.changeUnit(a.item, { unit: a.unit, qty: a.qty, clientId: a.clientId ?? newClientId(), source: 'mcp' }),
      ),
    ),
  )

  server.registerTool(
    'pantry_update',
    {
      description:
        'Change the facts about a pantry item that are not its quantity: the low mark (par, in the item unit, 0 means never low), its name, location or category. No ledger row, since nothing on hand changes. For the quantity use pantry_adjust; for the unit, pantry_change_unit. A removed item is refused.',
      inputSchema: {
        item: z.string().describe('Pantry item id.'),
        par: z.number().nonnegative().optional().describe('Quantity at or below which the item counts as low, in the item unit. 0 means never.'),
        name: z.string().min(1).optional(),
        location: Location.optional(),
        category: PantryCategory.optional(),
        clientId: z.string().optional(),
      },
    },
    guard(async (a: { item: string; par?: number; name?: string; location?: LocationT; category?: PantryCategoryT; clientId?: string }) => {
      const { item, clientId, ...patch } = a
      return describeItem(await services.pantry.update(item, patch, { clientId: clientId ?? newClientId(), source: 'mcp' }))
    }),
  )

  server.registerTool(
    'recipe_save',
    {
      description:
        'Create or update a recipe by id, replacing its ingredients and steps. Returns the id, a link and any warnings, such as volume units in a baking recipe, which should be grams. Link ingredients to pantry items with pantryItemId where one exists. Set cuisine the way a cook would say it (Thai, Hungarian). Origin candidate is for recipes written for the Pick page: they stay out of the library until the owner says yes there.',
      inputSchema: {
        // origin has no default here, so an omitted one becomes 'claude' in the handler below.
        recipe: RecipeInput.extend({ origin: RecipeOrigin.optional() }),
      },
    },
    guard(async (a: { recipe: Omit<RecipeInput, 'origin'> & { origin?: RecipeOrigin } }) => {
      const { recipe, warnings } = await services.recipes.save({ ...a.recipe, origin: a.recipe.origin ?? 'claude' })
      return { id: recipe.id, url: `${publicBase()}/recipes/${recipe.id}`, warnings }
    }),
  )

  server.registerTool(
    'shopping_list_add',
    {
      description:
        'Add lines to the shopping list, one line per pantry item. A line that is already ordered or delivered is refused: mark it delivered and the owner puts it away in the app first. A line with pantryItemId takes the item name and merges into the line already linked to that item, else into the line with the same name. Quantities in the same unit add, or with replace true the larger wins. Quantity is optional, and the note says why it is needed; notes join without repeating.',
      inputSchema: { items: z.array(ShoppingLineArg).min(1) },
    },
    guard(async (a: { items: ShoppingLineInput[] }) => services.shopping.add(a.items, { source: 'mcp' })),
  )

  server.registerTool(
    'shopping_list_mark',
    {
      description:
        'Move shopping lines forward: ordered after the Instacart cart is built, with the checkout link as url, or delivered when the owner says the bags came. Ordered is allowed from open, delivered from open or ordered; anything else is refused. This only records the state: the owner confirms put away, the restock of the pantry, in the app. Never check out.',
      inputSchema: {
        ids: z.array(z.string()).min(1).describe('Line ids from shopping_list_get.'),
        status: z.enum(['ordered', 'delivered']),
        url: z.string().optional().describe('The Instacart checkout link, for ordered.'),
      },
    },
    guard(async (a: { ids: string[]; status: 'ordered' | 'delivered'; url?: string }) =>
      services.shopping.mark(a.ids, a.status, { url: a.url, source: 'mcp' }),
    ),
  )

  server.registerTool(
    'shopping_list_clear',
    {
      description: 'Clear shopping lines by id, or with no ids clear every line already marked bought. Returns how many were removed.',
      inputSchema: { ids: z.array(z.string()).optional().describe('Line ids from shopping_list_get.') },
    },
    guard(async (a: { ids?: string[] }) => ({ cleared: await services.shopping.clear(a.ids) })),
  )

  // ------------------------------------------------------------------ dinners

  server.registerTool(
    'dinner_list',
    {
      description:
        'The dinners set on the calendar, one per date, from one date to another inclusive. Dates are plain YYYY-MM-DD in the owner\'s own calendar, never converted. With no range, the seven days behind and ahead of today by the UTC clock; pass the range when the owner\'s date matters.',
      inputSchema: {
        from: CalendarDate.optional().describe('First date, YYYY-MM-DD.'),
        to: CalendarDate.optional().describe('Last date, YYYY-MM-DD, inclusive.'),
      },
    },
    guard(async (a: { from?: string; to?: string }) => {
      const today = new Date()
      const day = (offset: number) => {
        const d = new Date(today)
        d.setUTCDate(d.getUTCDate() + offset)
        return d.toISOString().slice(0, 10)
      }
      return services.dinners.list({ from: a.from ?? day(-7), to: a.to ?? day(7) })
    }),
  )

  server.registerTool(
    'dinner_set',
    {
      description:
        'Set the dinner for one date, replacing what was there. Give a recipe id from recipe_list, or a note such as "out" or "leftovers", or both. servings is optional and defaults to the recipe\'s own. An unknown recipe id is refused. Call it once per date after the owner agrees to a week.',
      inputSchema: {
        date: CalendarDate.describe('YYYY-MM-DD, the owner\'s own calendar date.'),
        recipeId: z.string().optional(),
        servings: z.number().int().positive().optional(),
        note: z.string().optional(),
      },
    },
    guard(async (a: { date: string; recipeId?: string; servings?: number; note?: string }) =>
      services.dinners.set(DinnerInput.parse(a), { source: 'mcp' }),
    ),
  )

  server.registerTool(
    'dinner_clear',
    {
      description: 'Clear the dinner on one date. Returns whether anything was there.',
      inputSchema: { date: CalendarDate.describe('YYYY-MM-DD.') },
    },
    guard(async (a: { date: string }) => ({ cleared: await services.dinners.clear(a.date) })),
  )

  // ------------------------------------------------------------------ resources

  server.registerResource(
    'recipe',
    new ResourceTemplate('recipe://{id}', { list: undefined }),
    { title: 'Recipe', description: 'One recipe as readable markdown.', mimeType: 'text/markdown' },
    async (uri, vars) => {
      const id = String(Array.isArray(vars.id) ? vars.id[0] : vars.id)
      const md = await services.recipes.markdown(id)
      if (md === null) throw new NotFound(`Recipe not found: ${id}`)
      return { contents: [{ uri: uri.href, mimeType: 'text/markdown', text: md }] }
    },
  )

  server.registerResource(
    'pantry-current',
    'pantry://current',
    { title: 'Pantry snapshot', description: 'Compact snapshot of the pantry, grouped by category.', mimeType: 'text/plain' },
    async (uri) => {
      const items = await services.pantry.list()
      const byCat = new Map<string, string[]>()
      for (const i of items) {
        const line =
          i.trackingMode === 'level'
            ? `${i.name}: ${levelFromQty(i.qty)}`
            : `${i.name}: ${i.qty} ${i.unit} (${status(i)})`.replace(/ {2}/g, ' ')
        const arr = byCat.get(i.category) ?? []
        arr.push(line)
        byCat.set(i.category, arr)
      }
      const text = [...byCat.entries()].map(([c, lines]) => `${c}\n${lines.join('\n')}`).join('\n\n')
      return { contents: [{ uri: uri.href, mimeType: 'text/plain', text }] }
    },
  )

  // ------------------------------------------------------------------ prompts

  for (const name of Object.keys(PROMPTS) as PromptName[]) {
    const p = PROMPTS[name]
    server.registerPrompt(
      name,
      {
        title: p.title,
        description: p.description,
        argsSchema: Object.fromEntries(
          Object.entries(p.args).map(([k, desc]) => [k, z.string().optional().describe(desc)]),
        ),
      },
      (args: Record<string, string | undefined>) => userMessage(promptText(name, args)),
    )
  }

  return server
}
