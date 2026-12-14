# Display logic: counts, dinner scoping, remove from pantry, sticky head, a buyable list

Decided with the owner on 3 December 2026 from the audit and the research report in
`reports/Kitchen app display conventions.md` (notes in `research_notes/`). Owner's choices:
produce moves to counts with **no reconciliation** (a gram line in a recipe for a counted
item is "unsure, check"), and the owner converts live items **on the item page**, one at a
time.

## Problem Statement

Celery is held in grams and offers "Used 10 g". Tonight proposes a breakfast. The owner
could not find how to drop spatzle from the pantry. The head scrolls away. The shopping list
holds two lines for one item and asks for 3493 g of chicken.

## Solution

Counts for what a cook counts, with a way to change an item's unit that writes a ledger row.
Dinner suggestions come only from dinner recipes. "Remove from pantry" is a visible action
with an undo, removed items can be shown and restored. The head sticks. Shopping lines are
one per pantry item, named by the item, in buyable amounts.

## User Stories

1. As the owner, I want celery counted by the stalk, so that the app speaks my units.
2. As the owner, I want to change an item's unit from the item page by typing what I have now, so that moving an item to counts is one line and one ledger row.
3. As the owner, I want a recipe line in grams for a counted item to read "unsure, check", never a guessed conversion.
4. As the owner, I want Tonight, the week's suggestions and "or cook" to offer dinners only.
5. As the owner, I want a day's row to say "3 ingredients short", not "short 3".
6. As the owner, I want "Remove from pantry" where I can see it, with an undo, so that a rarely used item goes without a dialog.
7. As the owner, I want to show removed items and restore one.
8. As the owner, I want a recipe line whose item I removed to read as untracked, and the app to stop counting a removed item's quantity.
9. As the owner's Claude, I want to restore an item over MCP, and to be told how when an adjustment hits a removed item.
10. As the owner, I want the hour and the way home to stay in view while I scroll.
11. As the owner, I want one shopping line per pantry item, named by the item, with the recipe in the note.
12. As the owner, I want shopping amounts I can buy: whole counts, whole packages when a package is set, otherwise rounded up to a sensible step, with the exact need kept in the note.
13. As the owner, I want "Add missing to list" to say when it is already on the list.
14. As the owner, I want the toast to be in the app's own voice, with an undo word when there is one.

## Implementation Decisions

**Counts.** The count family gains `stalk`, `slice`, `head`, `can`, `carton`, `dozen`, `piece` where missing, each with a plural. The bare unit (empty string) stays "each". Display of a countable is the bare number beside the noun, with the unit word only for a subdivision (clove, stalk, slice, pack). Never a decimal on a count. Steps for a count are 1.

**Unit change.** A new pantry service method `changeUnit(id, { unit, qty, clientId, source })` in one transaction: refuses an archived item (Conflict) and a fractional count (invariant 4); sets `unit` and `qty`; clears `par`, `packageUnit` and `packageContains`, since they were in the old unit; writes a `correction` adjustment in the new unit with delta `qty - oldQty` and note `unit changed from g to stalk (was 450 g)`. REST `POST /api/pantry/:id/unit`, body `{ unit, qty, clientId }`. Exposed over MCP as `pantry_change_unit` since 4 December 2026, so Claude can fix a unit the owner names in chat. The item page offers it as "Count by stalk instead" style words under Details for a g or ml item (stalk, each, head, bunch, slice, clove, pack chosen by category) and an "Other unit" typed line, each asking "How many do you have now?".

**Dinner scoping.** `Home` ranks `dinner` recipes only for the lead sentence, the "or cook" alternatives and the empty state; `Week` passes the same ranked list to its day picker. The recipe page keeps "Dinner: tonight · tomorrow" on every recipe. The empty state when no dinner is ready names the nearest dinner and its gap; it never widens the category. Week flag copy: `ready`, `N ingredients short` (`1 ingredient short`), `unsure`.

**Remove from pantry.** The service already archives. Added: `restore(id)` clears `archivedAt` (NotFound if unknown); REST `POST /api/pantry/:id/restore`; MCP `pantry_restore`; `pantry_list` and `GET /api/pantry` take `includeArchived`. The Conflict message for an adjustment on a removed item reads `Pantry item is removed: <name>. Restore it first (pantry_restore).` UI: the item page carries "Remove from pantry" in its actions line, no dialog, a toast "Removed <name>. Undo" for six seconds; undo calls restore. Home's pantry section ends with "Show removed" which lists removed items with the dot plus the word "removed" and a "Restore" word each. The glossary word is **removed** (the column stays `archivedAt`). Gaps in the UI are computed on live items only; a recipe line linked to a removed item shows as untracked.

**Sticky head.** `.head { position: sticky; top: 0 }` inside `.layer`, which is the scroll container; padding `max(0px, env(safe-area-inset-top))`; solid field colour; a 1 px rule in `--f-rule` once the page has scrolled (a `data-scrolled` attribute set from the layer's scroll position, no blur); `scroll-padding-top` on `.layer` equal to the head's height so Foot jumps land below it; `min-height`, never `height`. The head keeps only the hour and the one word on the right. `index.html` adds `apple-mobile-web-app-status-bar-style` `default` (the field is light).

**Buyable list.** Core gains `buyable(shortfall, unit, pkg)` returning `{ qty, unit, note }`: a null shortfall gives `{ null, '', 'check how much' }`; a count rounds up to a whole; with a package whose `contains` is in the same unit, `qty = ceil(shortfall / contains)`, unit the package unit, note `about <shortfall> <unit>`; g rounds up to 50 under 500 and 100 above, ml to 100 under 1000 and 250 above, note null. `shopping.add` merges on `pantryItemId` before name, names a linked line by the pantry item, and takes `replace` per line: when true and the open line's unit matches, qty becomes the larger of the two (a computed need replaces itself), otherwise quantities add as today. Notes are joined with "; " without repeats. The UI's recipe and week paths pass computed lines through `buyable` with `replace: true`; the recipe page shows "On the list" instead of the add word when every short item already has an open line. Shopping lines render as `<amount> <name>` for linked lines ("2 tomatoes", "3 packs chicken thighs, about 3.5 kg").

**Toast.** Rebuilt in the sentence voice: a line of serif text at the bottom above the foot, field colour, with an optional `Undo` word; one at a time; six seconds when there is an undo, otherwise three and a half.

## Testing Decisions

- Core: `buyable` cases (null, count, package, g steps, ml steps) and the new count units in `src/core/__tests__/units.test.ts`.
- Services (PGlite): `changeUnit` writes one correction row with the note and clears par and package, refuses a fraction and a removed item; `restore` round trip; `shopping.add` merges on `pantryItemId` across two names, `replace` takes the larger, plain add sums, notes join once.
- Transports: one REST case each for `/unit` and `/restore`; MCP `pantry_restore` and the Conflict message; tool count 17.
- UI by hand at 375 and 1200: celery to stalks, Tonight with only breakfast ready, remove and undo, show removed and restore, head while scrolling Home, list after both add paths.

## Out of Scope

- Per piece weights and any count to mass conversion (owner chose none).
- The Claude and Instacart handoffs, trace and ordered loop (BOWL-16).

## Further Notes

- 4 December 2026: the owner tried four times to get yellow onions out of grams and could not
  ("Why can't I just say 5 onions"). Produce bought by the item is now seeded as counts (yellow
  onions, carrots, celery by the stalk, potatoes) and the fixture recipes ask for them in counts
  with the gram weight kept in the note. The Home line matches "onions" to Yellow onions and
  offers a one word unit switch when the item is held in another unit; the item page takes
  "2 packs" or "5 onions" as a unit switch. Restating the fixture recipes in counts left Out of Scope.
- 4 December 2026, later: the owner removed Carrots and could not add it back ("I can't add new
  items to the pantry manually"): `add` refused the id as a duplicate. Adding a removed item's name
  now brings it back with the typed values in one transaction (one `correction` row, note
  `re-added, was removed at 900 g`), and Home looks among removed items before settling for a
  suffix match, so "6 carrots" brings Carrots back rather than adding to Baby carrots.
- 14 December 2026: a cold walk-through found the box understood only "number plus name" and two
  core-loop buttons failed. Superseded in part by `speak-like-a-cook.md` (BOWL-18): the grammar
  moved to `core/say.ts`, the matcher to `core/match.ts`, aisles to `core/aisle.ts`; shopping
  lines take any unit word; readiness names untracked lines; Tonight knows today's cooks.
