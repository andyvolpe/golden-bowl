# REST API

One Netlify function, `netlify/functions/api.ts`, reached at `/api/*`. All bodies and responses are
JSON except the recipe markdown route. Every route except `POST /api/session` requires the
`gb_session` cookie and answers `401 { "error": "Sign in" }` without it. Every response carries
`Cache-Control: no-store`. Errors are `{ "error": string }`; validation failures (400) add `issues`
(Zod issues). Errors map from typed service errors by class: `NotFound` 404, `Conflict` (duplicate pantry id, a write to a removed item) 409,
`BadRequest` (invalid date, fractional count, no package size, unit missing, plan mismatch) 400, each with the
message as the error text. Anything unexpected is 500 with no detail.
Shapes are the shared Zod schemas in `src/core/types.ts`. The typed client is `src/ui/api/client.ts`.

| Method and path | Body | Response |
| --- | --- | --- |
| `POST /session` | `{ passphrase }` | `{ ok: true }` and Set-Cookie; wrong passphrase is 401 after a 400 ms delay |
| `GET /session` | none | `{ ok: true }` when the cookie is valid, else 401 |
| `DELETE /session` | none | `{ ok: true }` and a clearing Set-Cookie |
| `GET /recipes?category=&query=&cuisine=&using=&includeCandidates=1&readiness=1` | none | `RecipeSummary[]` (with `cuisine`). Candidates (origin `candidate`) are left out unless `includeCandidates=1`; `cuisine` matches ignoring case; `using` is a pantry item id an ingredient links to; `readiness=1` adds each recipe's gaps |
| `POST /recipes/:id/keep` | none | `Recipe`. The owner's yes on a candidate: origin becomes `claude`, nothing else changes. A recipe that is not a candidate comes back as it is |
| `GET /recipes/:id` | none | `Recipe` |
| `PUT /recipes/:id` | `RecipeInput` (body id, if present, must equal the path id) | `{ recipe, warnings: string[] }`. An ingredient with no `pantryItemId` is linked to the live pantry item its name (the words before the first comma) matches, by the same matcher the tell line uses; an explicit link is kept |
| `DELETE /recipes/:id` | none | `{ ok: true }` |
| `GET /recipes/:id/gaps?servings=` | none | `Gap[]`; `servings` is optional and defaults to the recipe's own |
| `GET /recipes/:id/plan?servings=` | none | `WithdrawalPlan` (read only, over non-archived pantry items); `servings` is optional and defaults to the recipe's own |
| `GET /recipes/:id/markdown` | none | `text/markdown` |
| `GET /pantry?category=&lowOnly=&query=&includeArchived=` | none | `PantryItem[]`; removed items (`archivedAt` set) are left out unless `includeArchived` is true |
| `GET /pantry/:id` | none | `PantryItem` |
| `POST /pantry` | `PantryItemInput` plus `clientId` (source forced to `ui`). `trackingMode` may be omitted: a supplied `level` implies level mode, else the category default. An id that names a removed item brings it back with the given values in one transaction: one `correction` row, note `re-added, was removed at 450 g`, delta the difference when the unit is unchanged, else the new qty. A live id is 409 | 201 `{ item, adjustment, duplicate }` |
| `PATCH /pantry/:id` | name, par, category, location, tags, packageUnit, packageContains, trackingMode, unit (read only when switching a level item to quantity), and a required `clientId` | `PantryItem`. A tracking mode change writes one `correction` adjustment under `clientId` whose note records the package used; other edits write none |
| `POST /pantry/:id/archive` | none | `PantryItem`, removed from the pantry: it leaves the list and takes no writes until restored. The ledger is kept |
| `POST /pantry/:id/restore` | none | `PantryItem` with `archivedAt` null; undoes archive. Unknown id is 404 |
| `POST /pantry/:id/unit` | `PantryUnitChange`: `{ unit, qty, clientId }`, the new unit and what is on hand now in it (source forced to `ui`) | `PantryItem` in the new unit with `par` 0 and no package, since both were in the old unit. Writes one `correction` adjustment in the new unit, delta the new qty minus the old, note `unit changed from g to stalk (was 450 g)`. A fractional count is 400; a removed item is 409; a level item is 400 |
| `GET /pantry/:id/history?limit=` | none | `Adjustment[]`, newest first |
| `POST /pantry/:id/adjust` | `AdjustInput` without `pantryItemId` and `source` (exactly one of delta, qty, level) | `{ item, adjustment, duplicate }`; a repeated `clientId` returns `duplicate: true` and writes nothing. A removed item is 409 `Pantry item is removed: <name>. Restore it first (pantry_restore).` |
| `POST /cooks/finish` | `{ clientId, recipeId, servings, confirmed?: [{ pantryItemId, amount, clientId }], levelChanges?: [{ pantryItemId, level, clientId }] }`. Lines must match the plan: a confirmed id that is not a quantity line, or a level change that is not a level line, is 400; amounts are capped at stock. Empty lists record a cook with no withdrawals | 201 `{ cook, adjustments, restock }`. A repeated `clientId` returns the recorded cook and its adjustments (`duplicate: true`) with an empty `restock`, and writes nothing |
| `GET /cooks?since=&limit=` | none | `CookLogEntry[]`, newest first; an unparseable `since` is 400 |
| `GET /shopping?includeBought=` | none | `ShoppingLine[]`: every line not yet bought (`open`, `ordered`, `delivered`) by default, oldest first; `includeBought` adds bought lines. A line is `{ id, name, qty, unit, note, pantryItemId, status, orderUrl, orderedAt?, autoAdded, source, addedAt, updatedAt }` |
| `POST /shopping` | `{ lines: ShoppingLineInput[] }`, each `{ name, qty?, unit?, note?, pantryItemId?, replace? }`. `unit` is any word up to 24 characters, normalised and singularised when the app knows it (`bags` is `bag`, `package` stays `package`) | 201 `ShoppingLine[]`. One line per pantry item: a line with `pantryItemId` takes the item's name and merges into the line already linked to that item, else into the line with the same slug. Quantities in the same unit add; with `replace` true the larger wins (a computed need replaces itself); a different unit goes in the note as `+ 100 g`. Notes join with `; ` and never repeat. An unknown `pantryItemId` is 404. Source `ui`. A line that is `ordered` or `delivered` is 409 (`Line is ordered: <name>. Mark it delivered and put it away first.`); a `bought` line reopens as `open` |
| `POST /shopping/:id/bought` | `{ restock?: boolean, clientId?: string }`; `clientId` is required when `restock` is true | `{ line, adjustment: AdjustResult or null }`. A restock adds one package (note `restocked 1 bag = 2270 g`), or sets a level item to full; a quantity item with no package size is 400 "No package size known for ..." and nothing is written |
| `POST /shopping/mark` | `{ ids: string[], status: 'ordered' \| 'delivered', url?: string }` | The updated `ShoppingLine[]`, one transaction. `ordered` is allowed from `open` and stores `orderUrl` (`url` or null) and `orderedAt`; `delivered` from `open` or `ordered` and keeps the link. Empty `ids` is 400, an unknown id 404, any other transition 409 naming the line and its status |
| `GET /shopping/put-away` | none | `PutAwayPlan`: `{ lines: { lineId, pantryItemId, name, unit, suggested, packages, checked, note }[], levelLines: { lineId, pantryItemId, name, currentLevel }[], untracked: { lineId, name, qty, unit }[] }`, built from the `delivered` lines. With a package set the package is what arrived; with none, the line quantity in the item unit; otherwise `suggested` is null, `checked` false, note `check how much` |
| `POST /shopping/put-away` | `{ confirmed: { lineId, pantryItemId, amount, clientId }[], levels: { lineId, pantryItemId, level?, clientId }[] }` (`level` defaults to `full`) | `{ adjustments: AdjustResult[], lines: ShoppingLine[] }`. One transaction: a `restocked` adjustment (source `ui`, note `put away from the list`, plus the package arithmetic when there is one) per confirmed line in the item's unit and per level item, then every `delivered` line becomes `bought`. 400 for an item not on a delivered line, a negative amount, or a fractional count; any refusal writes nothing |
| `POST /shopping/clear` | `{ ids?: string[] }` (omitted clears bought lines) | `{ removed: number }` |
| `GET /dinners?from=&to=` | none; both dates required as YYYY-MM-DD, inclusive | `Dinner[]` in date order |
| `GET /dinners/:date` | none | `Dinner`, or 404 |
| `PUT /dinners/:date` | `{ recipeId?, servings?, note? }`; a recipe or a note is required | `Dinner` (with `source`, here `ui`); replaces the date. An unknown recipe is 404 |
| `DELETE /dinners/:date` | none | `{ ok: true, cleared: boolean }` |

Every route that writes a ledger row takes a client generated `clientId` (`POST /pantry`, `PATCH /pantry/:id`, `POST /pantry/:id/unit`, `POST /pantry/:id/adjust`, `POST /cooks/finish` and its lines, and a restocking `POST /shopping/:id/bought`); the server never invents one on this transport. Fractional quantities or deltas for quantity-tracked items in a count-family unit are 400.

Booleans in query strings are `true`, `false`, `1`, or `0`.
