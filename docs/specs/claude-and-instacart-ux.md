# Claude and Instacart: the UX between the app and the owner's Claude

Proposed 3 December 2026 after the owner connected the MCP server and asked where the
Claude integration was. ADR 0001 stands: the app ships no AI and no commerce. What changes
is that the app now points at Claude at the moments Claude is useful, shows what Claude did,
and hands Claude a list Instacart can fill.

## Problem Statement

The connector works, but from inside the app nothing says so. The owner has to remember
that Claude exists, switch apps, and describe the situation Claude could have read for
itself. Coming back, nothing in the app says what Claude changed. The shopping list is
built for the owner's eyes, not for a cart: lines named after recipe ingredients with their
prep notes, duplicates for one item, raw gram counts. Ordering through Instacart is a
conversation the owner has to invent each time, and when the bags arrive the pantry does not
know.

## Solution

Three handoff words in the sentence UI, each opening Claude with the right request already
written; one trace line that says what Claude did since the owner last looked; a shopping
list that reads like a shopping list; and an ordered, then delivered, then put away loop
that the app can follow without ever touching Instacart.

The app stays deterministic. The handoff is a link. The trace is a `source` column. The
loop is two new line states and one restock the owner confirms.

## The three handoffs

Each is a pressable word in the voice the UI already has, and each opens Claude (the app
when installed, claude.ai otherwise) with a new chat whose first message is prefilled. The
text of that message is the same text the MCP server already serves as a prompt, kept once
in `core/prompts.ts` and imported by both the MCP server and the UI, so the two can never
drift.

1. **Tonight.** When nothing is set and the readiest dinner is short, after the lead
   sentence: "Ask Claude what to make." Opens Claude with the `cook_tonight` request. When
   something is set, the word is quieter and lives in the hints line.
2. **Week.** Under the seven days: "Ask Claude to plan the week." Opens Claude with the
   `plan_week` request. Claude calls `dinner_list`, proposes, and on a yes calls
   `dinner_set` per date; the Week section refetches when the owner returns (visibility
   change), so the days fill in without a reload.
3. **List.** Under the open lines: "Order with Instacart." Opens Claude with a new
   `order_list` request: read the list with `shopping_list_get`, build an Instacart cart
   from the open lines using the names as written, one product per line, quantities as
   given, ask before anything is bought, then call `shopping_list_mark` with `ordered` for
   the lines that went in the cart. The owner checks out in Instacart.

The handoff words are the only place the app names Claude or Instacart. They are words,
not buttons, and they sit after the app's own actions, never before them.

## The trace

Dinners and shopping lines gain a `source` (`ui`, `mcp`, `seed`), as pantry adjustments
already have. With it, Home can say one quiet sentence under the head when there is
something to say: "Claude set Thursday and Friday and added six lines to the list." The
sentence lists what changed with source `mcp` since the owner's last visit (a timestamp in
local storage), capped at the three most recent kinds. Nothing when nothing changed. Recipe
pages keep "from Claude", ledger rows keep "by Claude".

## A list a cart can take

The list is for buying, so each line is one buyable thing:

- Named by the pantry item when the line links to one ("Celery", not "celery, finely
  minced"), with the recipe in the note ("For the ragu").
- One line per pantry item. Adding a shortfall for an item already on the list replaces the
  quantity with the larger of the two when both come from recipes, and keeps a manual
  quantity the owner typed. Lines merge on `pantryItemId` first, name second.
- A buyable quantity. Count units stay whole. Grams and millilitres round up to the item's
  package when one is set ("2 packs", with the grams in the note) and otherwise to a
  sensible step: 50 g under 500 g, 100 g above, 100 ml and 250 ml likewise. The exact
  shortfall stays in the note so nothing is lost.
- A cross family or unitless shortfall is a line with no quantity and the words "check how
  much" in the note.

The rounding is one pure function in core, `buyable(shortfall, unit, package)`, with tests.
Claude reads the same list, so what the owner sees is what Instacart is asked for.

## The loop: ordered, delivered, put away

Shopping lines gain two states beyond open and bought:

- **ordered**: Claude marked it after building the cart. The List section shows "Ordered:
  celery, chicken thighs and 4 more. Delivered?" The lines stay visible and cannot be
  re-added.
- **delivered**: the owner presses "Delivered", or Claude marks it when the owner tells it
  the bags came. The section then offers "Put away", which proposes a restock, one line per
  linked item with the bought quantity (the package when there is one), for the owner to
  confirm exactly as a cook's withdrawal is confirmed. Confirming writes the `restocked`
  adjustments and clears the lines. Level tracked items restock to full.

The put away is a plan the app proposes and the owner confirms. It is the mirror of the
withdrawal plan and reuses its confirm layer.

## In Claude

The owner keeps one Claude Project, "Golden Bowl", with the connector and the Instacart
connector enabled and these standing instructions: use the app's tools for every fact about
the pantry and never estimate a quantity the app can compute; confirm before any write;
when ordering, use the list's names and quantities as written and stop before checkout;
after a cart is built, mark the lines ordered. The MCP prompts become the project's three
quick starts, the same three as the app's handoff words.

## Out of scope

- Calling Claude or Instacart from the app. ADR 0001.
- Showing Instacart prices, availability or delivery state in the app.
- Any chat surface inside the app.
- Multi-store carts.

## Open questions for the owner

1. Should "Ask Claude what to make" show only when the readiest dinner is short, or
   always?
2. Does the put away restock the whole package or the line's quantity when the two differ?
   Proposed: the package, since that is what arrived.
3. Should Claude be allowed to mark lines delivered, or only the owner? Proposed: both,
   with the trace line saying which.
