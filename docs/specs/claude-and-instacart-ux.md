# Claude and Instacart: the loop between the app and the owner's Claude

Proposed 3 December 2026 after the owner connected the MCP server and asked where the
Claude integration was; reshaped the same evening when the owner asked for the most seamless
experience. ADR 0001 stands: the app ships no AI and no commerce. What changes is that the
initiative moves to Claude on a schedule, Claude's results land back in the app, and the
owner leaves the app only to pay.

## Problem Statement

The connector works, but from inside the app nothing says so. The owner has to remember
that Claude exists, switch apps, and describe the situation Claude could have read for
itself. Coming back, nothing in the app says what Claude changed. Ordering through Instacart
is a conversation the owner has to invent each time, the cart lives only in that chat, and
when the bags arrive the pantry does not know.

## Solution

Four principles. Claude already knows, so the owner never explains: three handoff words open
Claude with the request written. The initiative moves to Claude: a Sunday scheduled task in
the owner's Claude plans the week and builds the list before the owner looks. Results land
back in the app: a trace line says what Claude did, and the Instacart cart link sits on the
List. Stock changes stay one tap in the app: ordered, delivered, put away, each a proposal
the owner confirms.

The app stays deterministic. The handoff is a link. The trace is a `source` column. The cart
is a link Claude stores. The loop is two new line states and one restock the owner confirms.

## The loop, owner's view

Sunday morning Claude plans and lists. The owner opens the app, the week is set, the trace
line reads "Claude set five dinners and added nine lines." The owner adjusts a day, taps
"Order". Claude builds the cart; "Cart ready, 9 items. Open it" appears on the List. The
owner pays in Instacart. The bags arrive; the owner taps "Delivered", then "Put away" and
confirms the restock. All week Tonight knows what is for dinner and the cook's withdrawal
is confirmed as today. Nothing typed, nothing re-explained.

## User Stories

1. As the owner, I want one word on Tonight, Week and List that opens Claude with the right request written, so that I never describe my kitchen to Claude.
2. As the owner, I want Claude to plan the week and build the list on Sunday without my asking, so that I open the app to a plan rather than a blank week.
3. As the owner, I want Home to tell me what Claude changed since I last looked, so that nothing happens behind my back.
4. As the owner, I want the Instacart cart link on the List once Claude has built it, so that paying is one tap from the app.
5. As the owner, I want ordered lines kept visible and not re-added, so that the list does not double.
6. As the owner, I want to mark the order delivered with one word, in the app or by telling Claude.
7. As the owner, I want "Put away" to propose the restock, one line per item, which I confirm, so that the pantry matches the bags without my typing.
8. As the owner, I want level tracked items to return to full on put away.
9. As the owner's Claude, I want prompts for cook tonight, plan the week, order the list, and plan and shop for the week, served by the MCP server and identical to the app's handoff words.
10. As the owner's Claude, I want a tool to mark lines ordered with the cart link, and delivered, so that the loop closes from chat.
11. As the owner, I want the week and the list to refresh when I return to the app, so that Claude's changes show without a reload.
12. As the owner, I want Claude to stop before checkout, always, so that money moves only by my hand.
13. As the owner, I want the once-only Claude setup written down beside the connector step, so that a new phone or account is a five minute job.

## Implementation Decisions

**Prompts, once.** A core module holds four prompt texts: `cook_tonight`, `plan_week`,
`order_list` and `plan_and_shop_week`. The MCP server serves them as prompts; the UI builds
its handoff links from the same strings. `order_list` reads the list with `shopping_list_get`,
builds the Instacart cart with the owner's retailer using the line names as the product
query and the line quantity as the cart quantity (count lines as they are, mass and volume
lines as one of the package when a package is set, otherwise one, with the exact amount in
the note for Claude to read), asks before anything is bought, never checks out, then calls
`shopping_list_mark` with `ordered` and the checkout link for the lines that went in.
`plan_and_shop_week` runs `plan_week` then `order_list` and reports in one message. The
Instacart cart tool takes whole quantities per product and returns a checkout URL, which is
why the list is already in buyable amounts (BOWL-17).

**The three handoff words.** Each is a pressable word in the voice the UI already has, after
the app's own actions, never before, and opens Claude (the app when installed, claude.ai
otherwise) with the prompt text prefilled. Tonight: "Ask Claude what to make", shown when
nothing is set and the readiest dinner is short, quieter in the hints line otherwise. Week:
"Ask Claude to plan the week" under the seven days. List: "Order with Instacart" under the
open lines, hidden while a cart link is present. The exact link form that prefills a Claude
chat is verified during the build; if none exists, the word copies the prompt and opens
Claude, and the hint says so.

**Source and trace.** Dinners and shopping lines gain `source` (`ui`, `mcp`, `seed`) as
pantry adjustments already have, set by each transport, with a migration. Home shows one
quiet sentence under the head when there is something to say, listing what changed with
source `mcp` since the owner's last visit (a timestamp in local storage), capped at the three
most recent kinds, nothing when nothing changed. Recipe pages keep "from Claude", ledger
rows keep "by Claude".

**Ordered, delivered, put away.** Shopping lines gain a `status` of `open`, `ordered`,
`delivered` or `bought` (replacing the `done` boolean, migrated), an `orderUrl` and an
`orderedAt`. `shopping.mark(ids, status, { url?, source })` sets the status, stores the link
on each line for `ordered`, and is reached by REST and the MCP tool `shopping_list_mark`.
Both the owner (a word on the List) and Claude may mark `delivered`; the trace line says
which. Ordered lines stay visible under "Ordered: celery, chicken thighs and 4 more. Cart
ready, open it. Delivered?", cannot be re-added (an add that hits an ordered line is a
Conflict naming it), and are excluded from "Add missing" counts. The List section ends with
"Put away" once any line is delivered: it proposes a restock plan, one line per linked
pantry item, with the package when one is set and otherwise the line quantity, in the item's
own unit, through the same confirm layer as the cook's withdrawal. Confirming writes
`restocked` adjustments with `source ui` in one transaction and marks the lines `bought`.
Level tracked items restock to `full`. A line with no pantry item, or a cross family amount,
is shown unchecked with "check how much" and writes nothing unless the owner types a
quantity.

**Refetch on return.** Week and List refetch on the document's visibility change and on
focus, so a Sunday plan or a cart link shows without a reload.

**Runbook.** `docs/DEPLOY.md` gains an "In Claude" step after the connector: one Claude
Project named Golden Bowl with the Golden Bowl and Instacart connectors, the standing
instructions below, the four prompts as quick starts, and a scheduled task every Sunday at
08:00 local running `plan_and_shop_week`. Standing instructions: use the app's tools for
every fact about the pantry and never estimate a quantity the app can compute; confirm
before any write except those the scheduled task is for; when ordering, use the list's
names and quantities as written, one product per line, and stop before checkout; after a
cart is built, mark the lines ordered with the link; when told the bags came, mark them
delivered.

## Testing Decisions

- Core: the prompt texts exist and name the tools they rely on (a string test per prompt).
- Services (PGlite): `mark` to `ordered` stores the link and the time; `add` against an ordered line is a Conflict; `delivered` then put away writes one `restocked` row per linked line in the item's unit, level items to `full`, lines to `bought`, all in one transaction; `source` recorded on dinners and lines by each path.
- Transports: REST and MCP cases for `shopping_list_mark`; prompt list has four; tool count 18.
- UI by hand at 375 and 1200: the three words open Claude with the text; trace line after an MCP write; ordered state with the cart link; delivered then put away end to end; week and list refresh on return.

## Out of Scope

- Calling Claude or Instacart from the app. ADR 0001.
- Showing Instacart prices, availability or delivery state in the app.
- Any chat surface inside the app.
- Multi-store carts.
- Picking the retailer in the app; Claude's Instacart widget holds it.

## Further Notes

The scheduled task is the owner's, in their Claude, not in the repo. The app only ever sees
its results as MCP writes with `source mcp`. If the owner stops the schedule, the handoff
words are the same loop on demand.

The three earlier open questions are folded in as proposals the owner accepted with this
shape on 3 December 2026, to be confirmed once more before the build: "Ask Claude what to
make" shows when the readiest dinner is short and sits in the hints line otherwise; put away
restocks the package when one is set, since that is what arrived; both the owner and Claude
may mark delivered.
