# Golden Bowl

A single-user recipe library, pantry inventory, and cooking app. The app owns the
arithmetic and the record of what is in stock; the owner's Claude reads and writes it over MCP.

## Language

### Pantry

**Pantry item**:
A thing kept in stock, with a quantity, a unit, and a par.
_Avoid_: ingredient, stock item, item

**Quantity**:
How much of a pantry item is in stock, in the item's own unit.
_Avoid_: amount, qty (in prose), stock level

**Par**:
The quantity at or below which a quantity-tracked pantry item counts as low.
_Avoid_: minimum, threshold, reorder point

**Package**:
The unit a pantry item is bought and handled in (bottle, jar, bag, head, dozen), and how much of the item's base unit one package contains.
_Avoid_: contains factor, pack, container, container size

**Tracking mode**:
Whether a pantry item is tracked by quantity (a number in a base unit, deducted by cooks) or by level (a glance, never deducted). Defaults by category; any item can be flipped.
_Avoid_: precision, mode (alone)

**Level**:
How much of a level-tracked item remains, read as full, half, low, or out. Underneath, it is the item's quantity in packages, so it shares the ledger and the status rule.
_Avoid_: amount, status, fill

**Stock status**:
One of have, low, out, or untracked, derived from quantity against par, or from level.
_Avoid_: state, availability

**Adjustment**:
One append-only ledger row that changes a pantry item's quantity by a delta, with a reason and a source.
_Avoid_: transaction, change, update, withdrawal (a withdrawal is one kind of adjustment)

**Reason**:
Why an adjustment happened: cooked, restocked, correction, used, or initial.
_Avoid_: type, kind

**Source**:
Who made an adjustment: ui, mcp, or seed.
_Avoid_: actor, origin, author

### Recipes

**Recipe**:
A titled set of ingredients and steps for a stated number of servings, with provenance.

**Ingredient**:
A line in a recipe calling for an amount of something. May link to one pantry item.
_Avoid_: item, component

**Amount**:
What a recipe calls for, in the recipe's unit. Reconciled with a quantity only by conversion.
_Avoid_: quantity, qty

**Countable**:
The bare unit, written as an empty unit, for things counted rather than measured. Input `ct` is normalised to it.
_Avoid_: each, pcs, ct (as a stored value)

**Step**:
One instruction in a recipe, with an optional timer and the ingredients it uses. Ingredients no step claims belong to the first step.
_Avoid_: instruction, direction, stage

**Gap**:
An ingredient that is short or missing for a recipe at a servings count, with the shortfall.
_Avoid_: missing item, deficit

### Cooking

**Cook**:
One instance of cooking a recipe at a chosen servings count.
_Avoid_: session (alone), run

**Cook session**:
The cook in progress on this device: recipe, servings, step, timer targets, start time.
_Avoid_: cook mode state, progress

**Cook log entry**:
The record of a finished cook.
_Avoid_: history item, cook record

**Withdrawal plan**:
The proposed set of adjustments a cook would make, shown for confirmation before any of it lands.
_Avoid_: deduction, auto-deduct

### Shopping

**Shopping line**:
An entry on the shopping list, with an optional quantity and a free-text note.
_Avoid_: item, shopping item, reason (reason belongs to adjustments)

### Calendar

**Dinner**:
The recipe, or a note such as "out" or "leftovers", set for one date's evening meal. One per date. Stored on the server so every device and Claude see the same week.
_Avoid_: plan (that is the withdrawal plan), meal plan, slot, tonight (tonight is today's dinner, not a separate thing)

**Calendar**:
The dinners for a run of dates: the week ahead set by the owner or by Claude, the days behind filled from the cook log.
_Avoid_: schedule, meal planner, menu
