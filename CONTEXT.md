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

**Removed**:
A pantry item taken out of the pantry on purpose. It no longer lists, counts toward a recipe, or takes an adjustment, but its ledger stays and recipes still name it. The owner can show removed items and restore one.
_Avoid_: archived (the column is still `archivedAt`, the word in copy is removed), deleted, hidden, inactive

**Restore**:
Bringing a removed pantry item back, as it was.
_Avoid_: unarchive, undelete, reactivate

**Count unit**:
A unit a cook counts rather than weighs or measures: each (the empty unit), clove, stalk, slice, head, bunch, piece, and the package words such as pack, can, carton, bag, box, jar, bottle, loaf, dozen. Always whole. Produce, eggs, garlic, bacon and bread are counted; meat and anything baked stay in grams.
_Avoid_: piece unit, discrete unit, countable (as a noun)

**Unit change**:
Moving a pantry item to another unit, by stating what is in stock now in the new unit. One correction adjustment records it; par and package are cleared because they were in the old unit. Never a conversion.
_Avoid_: convert, reunit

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

**Cuisine**:
The cooking tradition a recipe belongs to, named the way a cook would say it: Hungarian, Thai, Sichuan, Southern. Free text on the recipe; the app offers the ones the library already holds. Not a country.
_Avoid_: region, country, origin (origin is where the recipe record came from), ethnicity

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
An entry on the shopping list, with an optional quantity and a free-text note. One line per pantry item, named by the item when it links to one.
_Avoid_: item, shopping item, reason (reason belongs to adjustments)

**Buyable amount**:
A shortfall rounded up to something a shop sells: a whole count, whole packages when the item has a package, otherwise grams or millilitres at a buying step. The exact shortfall stays in the note. A shortfall the app cannot state (another family, no unit) is a line with no quantity and "check how much".
_Avoid_: rounded quantity, purchase quantity

**Line status**:
Where a shopping line is in the loop: open (still to buy), ordered (Claude put it in an Instacart cart, the line carries the cart link), delivered (the bags came, or the owner ticked the line on Home: "In the bags"), bought (put away). Ordered and delivered lines stay on the list and cannot be added to again.
_Avoid_: done, checked, state

**Cart link**:
The Instacart checkout link Claude stores when it marks lines ordered. The app shows it as "Cart ready, open it" and never builds or changes the cart itself.
_Avoid_: order, basket

**Put away**:
The restock the app proposes when delivered lines exist: one line per linked pantry item, the package when the item has one, confirmed by the owner exactly as a withdrawal is. Confirming writes restocked adjustments and marks the lines bought. The mirror of the withdrawal plan.
_Avoid_: restock (that is the adjustment reason), check in, receive

**Source**:
Who made a change: ui (the owner in the app), mcp (Claude over the connector), seed (the fixtures). Pantry adjustments, dinners and shopping lines all carry one.
_Avoid_: actor, author, origin (origin belongs to recipes)

**Trace**:
The one line on Home that says what Claude did since the owner last looked, read from sources and times. Nothing when nothing changed.
_Avoid_: activity feed, notifications, log

**Handoff**:
A pressable word that opens the owner's Claude with the request already written: ask what to make, plan the week, order with Instacart. The app's only mention of Claude or Instacart. A link, never a call.
_Avoid_: integration, assistant, chat, AI

### Picking

**Pick**:
Choosing one recipe by seeing candidates one at a time and saying yes or no to each. Narrowed up front by category, cuisine and a pantry item in stock. A word on Home and on a day of the week.
_Avoid_: swipe (the gesture, not the thing), browse, discover, deck, match

**Candidate**:
A recipe dealt during a pick, with one line on why it was dealt and how ready it is. A recipe from the library, or one Claude wrote for this pick and saved with origin candidate, which stays out of the library until the owner says yes.
_Avoid_: suggestion, card, option, result

**Pass**:
Saying no to a candidate. Remembered on this device for seven days so the candidate is not dealt again; never a preference, never on the server.
_Avoid_: reject, dislike, swipe left, skip (skip is a cook mode word)

### Calendar

**Dinner**:
The recipe, or a note such as "out" or "leftovers", set for one date's evening meal. One per date. Stored on the server so every device and Claude see the same week.
_Avoid_: plan (that is the withdrawal plan), meal plan, slot, tonight (tonight is today's dinner, not a separate thing)

**Calendar**:
The dinners for a run of dates: the week ahead set by the owner or by Claude, the days behind filled from the cook log.
_Avoid_: schedule, meal planner, menu
