# Golden Bowl v1

Tracker: Plane epic BOWL-1 (project Golden Bowl). Status: ready-for-agent. Written 2026-12-02 from the architecture doc, the design system, four
rounds of grilling, ADRs 0001 to 0008, and the connector research. Vocabulary follows
`CONTEXT.md`. Where this spec and `docs/ARCHITECTURE.md` disagree, this spec wins and the
architecture doc is updated in the first ticket that touches the area.

## Problem Statement

Andy cooks for a family from a real pantry and wants to trust a single source of truth for
three things: what recipes are in the house library and exactly how to cook them, what is in
stock right now, and what needs buying. Today that lives in a Claude artifact prototype that
works but is bound to the artifact runtime, cannot be opened from a phone propped against a
backsplash, and carries its own AI and commerce integrations that cost money and rot.

The failure mode that kills every pantry app is the owner losing confidence in the numbers and
quietly abandoning it. So the app must be precise where precision pays (is there enough chicken
for eight) and forgiving where it does not (is there still cumin), and every change to a
quantity must be explainable and undoable.

## Solution

A single-user web app on one Netlify deployment: recipe library, cook mode built for a kitchen
phone, a pantry with an append-only ledger, and a shopping list. The app owns all arithmetic
and all state. It exposes an MCP server so the owner's own Claude, on any device, can read the
pantry, save recipes, adjust stock, and hand the shopping list to the Instacart connector
already on the account. The app ships no AI and no commerce code (ADR 0001).

Pantry items are tracked in one of two modes (ADR 0008): by quantity, in a base unit with a
package that says what one bottle or bag contains, or by level, a four-stop glance that is
never deducted. Cooking proposes a withdrawal plan and the owner confirms it (ADR 0005). Every
quantity change is an adjustment row with a reason, a source, and a client id (ADRs 0003, 0006,
0007).

## User Stories

### Recipes

1. As the owner, I want to browse my recipe library by category on a phone, so that I can pick
   something to cook without a laptop.
2. As the owner, I want each recipe to have a stable URL, so that a link opens that recipe.
3. As the owner, I want to see a recipe's title, subtitle, servings, active and total time,
   tags, provenance and source, so that I know what I am committing to and where it came from.
4. As the owner, I want to change the servings on a recipe and see every amount rescale, so that
   I can cook for four or for twelve from the same page.
5. As the owner, I want scaled countable amounts to stay whole, so that I am never told to use
   3.6 cloves of garlic.
6. As the owner, I want volume amounts shown as cook's fractions and metric amounts as decimals,
   so that a tablespoon reads like a tablespoon.
7. As the owner, I want each ingredient line to show its stock status with a dot and a word, so
   that I can see at a glance what I am short of without relying on colour.
8. As the owner, I want ingredients grouped as the recipe groups them ("To finish"), so that the
   list reads the way the recipe was written.
9. As the owner, I want optional ingredients marked as optional, so that a missing garnish
   does not look like a blocker.
10. As the owner, I want a recipe's gaps at a chosen servings count, with shortfall amounts, so
    that I know exactly what to buy before I start.
11. As the owner, I want a recipe's markdown form available to copy, so that I can paste it into
    a conversation or a message.
12. As the owner, I want to edit a recipe's text in the app, so that a correction does not need
    Claude.
13. As the owner, I want to delete a recipe, so that failed experiments leave the library, while
    the cook log keeps the title of what I cooked.
14. As the owner, I want baking recipes to warn when an ingredient is in cups or tablespoons, so
    that the grams rule holds without rejecting a teaspoon of vanilla.

### Cook mode

15. As the owner, I want one step per screen in large type, so that I can read it from three
    feet away with floury hands.
16. As the owner, I want the ingredients each step uses listed under the instruction, scaled to
    tonight's servings, so that I never scroll back to the top.
17. As the owner, I want a timer on steps that have one, large and tabular, so that I can see
    it from across the kitchen.
18. As the owner, I want timers to survive the screen locking, the tab backgrounding, and a page
    reload, so that a braise is never mistimed.
19. As the owner, I want an audible alert when a timer ends, with no asset to download, so that
    it works on bad kitchen wifi.
20. As the owner, I want the screen to stay awake while I cook, so that the phone never sleeps
    mid-braise.
21. As the owner, I want to move between steps with large touch targets or arrow keys, and start
    or pause a timer with space, so that I can drive it without precision.
22. As the owner, I want to leave and come back to a cook in progress on the same device, with
    the step and timers intact, so that a reload costs nothing.
23. As the owner, I want the home screen to offer "Resume Chicken Paprikash, step 6" while a
    cook is in progress, so that I find my way back in one tap.
24. As the owner, I want to abandon a cook without recording it, so that a false start does not
    pollute the log.
25. As the owner, I want progress shown as hairline segments across the top, so that I know how
    far along I am without chrome.

### Withdrawal

26. As the owner, I want finishing a cook to show me a withdrawal plan rather than deducting
    anything, so that the inventory only changes when I say so.
27. As the owner, I want each plan line scaled to the servings I actually cooked and converted
    into the pantry item's own unit, so that the numbers match my shelves.
28. As the owner, I want duplicate lines for one pantry item merged into one withdrawal, so that
    two marshmallow lines deduct once.
29. As the owner, I want a line capped at what was in stock, and told so, so that a quantity
    never goes negative or silently clamps.
30. As the owner, I want out-of-stock items left unchecked with a prompt to enter what I used if
    I bought some, so that the plan never asserts something I do not own.
31. As the owner, I want lines that cannot convert across unit families flagged for manual
    entry, so that the app never guesses a density.
32. As the owner, I want lines that used a count conversion via the package (4 cloves via 1 head
    = 10 cloves) labelled as such, so that I can see the assumption.
33. As the owner, I want level-tracked ingredients shown in their own "Running low on any of
    these?" group with the four level buttons and nothing preselected, so that spices get a
    glance, not arithmetic.
34. As the owner, I want untracked ingredients listed in a "Not tracked" group with a quiet
    "Track this" action, so that I can see why the plan is short and fix it in one tap.
35. As the owner, I want confirming the plan to write one adjustment per line, reason `cooked`,
    linked to the cook log entry, so that the ledger explains every change.
36. As the owner, I want only the items this cook drew down to at or below par added to the
    shopping list, so that the list stays short and I keep reading it.
37. As the owner, I want a confirmed cook recorded with its title and servings even if the recipe
    is later deleted, so that the history stays whole.

### Pantry

38. As the owner, I want to see my pantry grouped by category with quantity, unit, par, and
    stock status, so that I know what is low before I shop.
39. As the owner, I want to filter the pantry to low items, so that a shopping trip starts from
    the right list.
40. As the owner, I want to search the pantry by name, so that I can find "vinegar" among
    seventy items.
41. As the owner, I want each item to have a location (pantry, fridge, freezer), so that the
    list matches where I stand.
42. As the owner, I want 44px steppers on the pantry on touch, so that I can adjust with a wet
    thumb.
43. As the owner, I want to restock a quantity item by a whole package, a fraction of a package,
    or a typed number, so that "half a bottle" is a tap and not a calculation.
44. As the owner, I want a package default assumed from a built-in table of typical sizes, shown
    as "assuming a 500 ml bottle, tap to change", so that I am not asked for a bottle size I
    do not know.
45. As the owner, I want every adjustment that used an assumed package to say so in its note, so
    that I can audit it later.
46. As the owner, I want to set a quantity directly when I have counted the shelf, recorded as a
    correction, so that a recount is one gesture.
47. As the owner, I want level-tracked items to have four buttons, full, half, low, out, and no
    number anywhere, so that the spice drawer costs me nothing to maintain.
48. As the owner, I want dropping a level to low or out to add a shopping line, and raising it
    back to remove that line if it is still open, so that the list listens to what I notice.
49. As the owner, I want to flip an item between quantity and level tracking, so that the
    category default is a default and not a rule.
50. As the owner, I want to add a pantry item with a name, category, location, tracking mode,
    unit, package, quantity, and par, with the mode and package prefilled from the category and
    the typical-sizes table, so that adding takes seconds.
51. As the owner, I want to archive a pantry item rather than delete it, so that its ledger and
    its links to recipes survive.
52. As the owner, I want an item's adjustment history, newest first, with reason, source, note,
    delta, and time, so that "why is my flour at 300 g" is always answerable.
53. As the owner, I want to undo an adjustment, so that a mistaken withdrawal is one tap to
    reverse, recorded as a correction and never as a deletion.
54. As the owner, I want to edit an item's name, par, category, location, and package, so that
    the model matches my kitchen as it changes.

### Shopping list

55. As the owner, I want a shopping list of open lines with name, optional quantity, and a note
    such as "Running low, 300 g left, par 500 g" or "For Chicken Paprikash", so that I know why
    each line is there.
56. As the owner, I want to add a line by name with optional quantity, so that "lemons" is one
    field.
57. As the owner, I want adding a line that already exists to merge, so that lemons appear once.
58. As the owner, I want to check a line off as bought, so that the list shrinks at the store.
59. As the owner, I want checking a linked line to offer "Add 1 package to pantry" that writes a
    restocked adjustment, so that buying and stocking are one flow when I want them to be.
60. As the owner, I want to clear all bought lines, so that the list resets after a trip.

### Claude over MCP

61. As the owner's Claude, I want to list pantry items with quantity, unit, par, level, tracking
    mode, and status, optionally filtered by category, low only, or query, so that I can reason
    about dinner.
62. As the owner's Claude, I want an item's adjustment history, so that I can answer "when did we
    last buy butter".
63. As the owner's Claude, I want to list and fetch recipes, so that I do not propose something
    already in the library and can read a full recipe.
64. As the owner's Claude, I want a recipe's gaps at a servings count, computed by the app, so
    that I never do the arithmetic myself.
65. As the owner's Claude, I want the shopping list, so that I can hand it to Instacart.
66. As the owner's Claude, I want the cook log, so that I can avoid repeating this week's dinners.
67. As the owner's Claude, I want to add a pantry item with a tracking mode and a package, and to
    say "half a bottle" or "level: low", so that stocking from a conversation is natural.
68. As the owner's Claude, I want to adjust a pantry item by delta, by absolute quantity, or by
    level, with a reason and a note, and have it land as a fact with source `mcp`, so that the
    owner's yes in chat is the confirmation (ADR 0006).
69. As the owner's Claude, I want to archive a pantry item, so that the owner can tidy by voice.
70. As the owner's Claude, I want to save a recipe, validated by the same schema the UI uses,
    with baking warnings returned, and get back its id and URL, so that a recipe is in the app
    before the conversation ends.
71. As the owner's Claude, I want to add and clear shopping lines, so that a plan becomes a list.
72. As the owner's Claude, I want a compact pantry snapshot resource and a recipe markdown
    resource, so that I can drop either into a prompt cheaply.
73. As the owner's Claude, I want `plan_week` and `cook_tonight` prompts, so that the common asks
    start from the pantry.
74. As the owner, I want to add the MCP server as a custom connector on my Claude account with a
    bearer token in a request header, so that the phone and desktop Claude reach it with no
    OAuth server.

### Access and reliability

75. As the owner, I want to sign in once with a passphrase and stay signed in for months, so
    that a kitchen phone never asks me to type.
76. As the owner, I want the MCP endpoint to refuse requests without the bearer token, so that the
    pantry is mine alone.
77. As the owner, I want the app to open and show the last-known recipe and pantry with no
    connection, so that bad kitchen wifi does not stop dinner.
78. As the owner, I want quantity changes to feel instant and never be lost when the connection
    drops, so that I trust the numbers I just entered.
79. As the owner, I want the app installable to the home screen, so that it opens like an app.
80. As the owner, I want dark mode to follow the system and stay warm rather than blue-black,
    so that it matches the design system at night.
81. As the owner, I want every interactive element to have a visible focus ring and the app to
    honour reduced motion, so that it is usable by keyboard and does not animate when I ask it
    not to.

## Implementation Decisions

### Shape

- Vite, React 19, TypeScript, React Router v7 declarative. Plain CSS with custom properties and
  CSS Modules per component, tokens from the design system. No Tailwind, no state library, no
  AI SDK, no Instacart SDK, no auth provider.
- Netlify Functions in TypeScript for the REST API and the MCP server. Netlify Database (Neon
  Postgres) through Drizzle with migrations in the repo (ADR 0002). Zod schemas define every
  domain shape once and are shared by the SPA, REST, and MCP.
- Three layers: core (pure domain, no I/O), services (business logic, the single source for both
  transports), transports (REST and MCP, thin). No business logic in a route or tool handler.
- Deploy from `main` only. No deploy previews. Local development uses one dev database branch,
  seeded once.

### Core module

Pure functions, no I/O, no `Date.now()` in anything asserted. Time is passed in.

- Units: three families (mass, volume, count), conversion only within a family, cross-family
  returns null. `ct` normalises to the bare countable unit. Countable results round to nearest
  with a floor of one when the input is above zero. Volume formats as cook's fractions, metric
  as decimals, with a quantity formatter for the tabular column.
- Scaling: scale a recipe to N servings, applying the countable rule.
- Packages: a built-in table of typical package sizes keyed by name match then category, and a
  lookup that returns a package (unit name and contents in the base unit) or null. Level items
  have the package as their base unit with contents of one.
- Pantry status: have, low, out, untracked, from quantity against par. Level items are quantity
  in packages (full 1, half 0.5, low 0.25, out 0) with par fixed at 0.25, so one status function
  serves both modes.
- Gaps: for a recipe at a servings count, each ingredient's status and shortfall in the pantry
  item's unit; level items report status with no shortfall number; untracked and cross-family
  rows are flagged as such.
- Withdrawal plan: scales each linked ingredient, converts into the pantry unit, applies
  package-based count conversion with a label, merges duplicate lines per pantry item, caps at
  stock and says so, leaves out-of-stock rows unchecked, puts level items in a separate glance
  group with no preselection, puts untracked ingredients in a "Not tracked" group, and computes
  the shopping lines to add: only items this cook drew down to at or below par, as a name with a
  "Running low" note and no quantity.
- Baking warnings: for a recipe in the baking category, list ingredient lines using volume units
  other than tsp, tbsp, pinch, ml, and l (metric volume is fine in baking), and step bodies containing a number equal to any ingredient's
  amount. Warnings, never rejection.
- Offline queue: a pure reducer over queued adjustments. Entries carry a client id and a delta;
  enqueue, acknowledge, and replay are idempotent by client id (ADR 0007). A "set to X" gesture
  is converted to a correction delta against the last-known quantity before it enters the queue.
- Slugs: from a name, lowercase, hyphenated, stable.

### Schema

Changes relative to the architecture doc's section 4:

- Pantry item gains `tracking_mode` (quantity or level), `package_unit` and `package_contains`
  (nullable for items with no package), and `archived_at`. A level item keeps `package_contains` as information about one package (ADR 0008) while its `qty` is in packages; it is null when no package size is known. Category list adds `condiment`. For a
  level item, `unit` is the package unit, `qty` is in packages, `par` is 0.25.
- Adjustment gains `source` (ui, mcp, seed) and `client_id` (text, unique). The foreign key to
  the pantry item no longer cascades; pantry items are archived, never deleted (Q23). `note`
  carries any package assumption used.
- Recipe step gains `ingredient_positions` (an array of ingredient positions it uses).
  Ingredients no step claims render under the first step.
- Shopping line: `reason` is renamed `note`; `qty` becomes nullable; gains `auto_added` so a
  level raised back to half or full can remove the line it created, if still open.
- Cook log gains `client_id` (text, unique) so finishing a cook is idempotent.
- Everything else as the architecture doc has it: slugs as primary keys (ADR 0004), cook log
  with denormalised title, settings as key and JSON value.

### Services

- Pantry: list (with filters), get, add (resolves package default, writes an `initial`
  adjustment), adjust (quantity delta, absolute quantity, or level; writes item and adjustment in
  one transaction; idempotent on client id; recomputes shopping lines for manual drops past par
  and for level changes), archive, history.
- Recipes: list, get, save (upsert by slug, replaces ingredients and steps, returns baking
  warnings), delete, gaps (delegates to core), markdown rendering for the resource.
- Cooks: finish (writes the cook log entry, applies the confirmed plan lines as `cooked`
  adjustments linked to it, adds the computed shopping lines) in one transaction. Cook sessions
  are not a server concept; they live in the device's local storage.
- Shopping: get open lines, add or merge by slug, mark bought with an optional restock
  adjustment of one package for linked items, clear bought.
- Session: passphrase check with timing-safe equality, HMAC-signed cookie using a signing secret
  from the environment, 180-day expiry, HTTP-only, Secure, SameSite Lax. Environment variables:
  passphrase, session secret, MCP token, database URL.

### Transports

- REST under one function: session, recipes, pantry, adjustments, cooks, shopping. Every
  handler verifies the cookie, parses with the shared Zod schema, calls a service, returns JSON.
  Write endpoints accept a client id and are idempotent on it.
- MCP under one function: Streamable HTTP in stateless mode, a fresh server and transport per
  request, JSON responses rather than SSE, 405 for GET and DELETE, bearer token compared
  timing-safe. Tools: `pantry_list`, `pantry_history`, `recipe_list`, `recipe_get`,
  `recipe_gaps`, `shopping_list_get`, `cook_log_list`, `pantry_add`, `pantry_adjust`,
  `pantry_archive`, `recipe_save`, `shopping_list_add`, `shopping_list_clear`. Resources
  `recipe://{id}` and `pantry://current`. Prompts `plan_week` and `cook_tonight`. No tool
  converts units, scales, or decides what is missing.
- Connector: added once on the Claude account as a custom connector with "No sign-in" and an
  `Authorization: Bearer` request header, per the research note. First step of that ticket is
  confirming the Request headers section is present on this account; if absent, fall back to
  OAuth with one pre-registered client, as a separate ticket.

### UI

- Routes: home (resume banner, low items, recent cooks), recipe library, recipe detail with
  servings control and gaps, cook mode (full bleed, wake lock, timers, keyboard path), pantry
  list and item history, shopping list, sign-in.
- Cook session persisted to local storage: recipe id, servings, step index, timer targets as
  timestamps, start time. Resume banner on home. Abandon discards it.
- Withdrawal sheet: the one elevated surface. Groups in order: quantity lines, level glance
  group, not tracked group. Confirm writes once.
- Pantry entry: fraction picker (whole, three quarters, half, quarter, almost gone) plus a
  numeric field for quantity items; four level buttons for level items; assumption label when a
  package default was used.
- Status marker always dot plus text (LOW, NEED). Focus rings, reduced motion, 44px targets on
  touch, no dashes in copy, no emoji, radius 2px or pill.
- PWA manifest, offline shell showing last-known recipes and pantry, optimistic writes through
  the core queue reducer with a durable local store.

### Fixtures and seed

- Export the prototype artifact's `recipes` and `pantry` collections to JSON fixtures. Add to
  each pantry item a tracking mode and package, recategorise sauces, oils, and vinegars as
  `condiment`, and assign step ingredient positions to the four recipes by hand. Seed writes an
  `initial` adjustment per item with source `seed`.
- Port the prototype's 45 unit tests as the starting core suite. The paprikash fixture exercises
  count units, cross-family refusal, duplicate lines, and stock capping.

## Testing Decisions

A good test asserts external behaviour at a seam: what a pure function returns for an input,
or what the database holds after a service call. It never asserts on internal structure, call
order, or private helpers. Fixtures are the test corpus; reach for the paprikash before
inventing data.

- Seam one, the core module, in Vitest: conversion and refusal, fraction and decimal
  formatting, countable rounding, status for quantity and level items, gaps with shortfall,
  withdrawal plan merging and capping and grouping, restock line selection, baking warnings,
  package lookup, queue reducer idempotency. Starts from the 45 ported cases.
- Seam two, the services layer, in Vitest against PGlite with the Drizzle schema: adjust writes
  item and ledger row or neither; adjust is idempotent on client id; add resolves a package
  default and writes an initial row; archive hides an item and keeps its ledger; recipe save
  upserts without orphaning ingredients or steps and returns warnings; finishing a cook writes
  the log entry, one adjustment per confirmed line, and only the drawn-down low items as
  shopping lines; marking bought with restock writes a restocked adjustment; level changes add
  and remove auto-added lines.
- No tests for REST handlers, MCP handlers, or React components. Each milestone ends with a
  manual check on a phone and the desktop in both themes, and the MCP tools are verified from
  Claude Code.
- Prior art: the prototype's test file, ported in the first core ticket.

## Out of Scope

- Any AI, LLM call, or Instacart integration inside the app (ADR 0001).
- A second user, accounts, registration, password reset.
- An OAuth server for MCP, unless the connector check finds request headers unavailable.
- Meal planning or a planned-cooks list; the shopping line note is the only trace of a plan.
- Full-text search and pagination of the library; it loads everything at this size.
- Recipe import from URLs or photos; Claude authors and saves recipes.
- Conflict resolution for offline writes beyond last-write-wins for one person on two devices.
- Deploy previews and per-preview database seeding.
- Multiple simultaneous timers per step.

## Further Notes

- Glossary terms are binding in code, tests, tickets, and copy: pantry item, quantity, par,
  package, tracking mode, level, stock status, adjustment, reason, source, ingredient, amount,
  countable, step, gap, cook, cook session, cook log entry, withdrawal plan, shopping line.
- Invariant 3 is reworded in CLAUDE.md: recipe amounts never convert across families and no
  density is ever guessed; a typical package size is a labelled, correctable default.
- The architecture doc's build order is horizontal. Tickets should be vertical: the first
  deployed slice is one recipe from Postgres on the phone behind the passphrase, because the
  unfamiliar integration work lives there, not in core.
- Research on connector auth and stateless Streamable HTTP is in the research folder and
  decided both questions in the app's favour.
