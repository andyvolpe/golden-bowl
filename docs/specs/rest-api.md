# REST API

One Netlify function, `netlify/functions/api.ts`, reached at `/api/*`. All bodies and responses are
JSON except the recipe markdown route. Every route except `POST /api/session` requires the
`gb_session` cookie and answers `401 { "error": "Sign in" }` without it. Every response carries
`Cache-Control: no-store`. Errors are `{ "error": string }`; validation failures (400) add `issues`
(Zod issues). Errors map from typed service errors by class: `NotFound` 404, `Conflict` (duplicate pantry id, archived item) 409,
`BadRequest` (invalid date, fractional count, no package size, unit missing, plan mismatch) 400, each with the
message as the error text. Anything unexpected is 500 with no detail.
Shapes are the shared Zod schemas in `src/core/types.ts`. The typed client is `src/ui/api/client.ts`.

| Method and path | Body | Response |
| --- | --- | --- |
| `POST /session` | `{ passphrase }` | `{ ok: true }` and Set-Cookie; wrong passphrase is 401 after a 400 ms delay |
| `GET /session` | none | `{ ok: true }` when the cookie is valid, else 401 |
| `DELETE /session` | none | `{ ok: true }` and a clearing Set-Cookie |
| `GET /recipes?category=&query=` | none | `RecipeSummary[]` |
| `GET /recipes/:id` | none | `Recipe` |
| `PUT /recipes/:id` | `RecipeInput` (body id, if present, must equal the path id) | `{ recipe, warnings: string[] }` |
| `DELETE /recipes/:id` | none | `{ ok: true }` |
| `GET /recipes/:id/gaps?servings=` | none | `Gap[]`; `servings` is optional and defaults to the recipe's own |
| `GET /recipes/:id/plan?servings=` | none | `WithdrawalPlan` (read only, over non-archived pantry items); `servings` is optional and defaults to the recipe's own |
| `GET /recipes/:id/markdown` | none | `text/markdown` |
| `GET /pantry?category=&lowOnly=&query=&includeArchived=` | none | `PantryItem[]` |
| `GET /pantry/:id` | none | `PantryItem` |
| `POST /pantry` | `PantryItemInput` plus `clientId` (source forced to `ui`). `trackingMode` may be omitted: a supplied `level` implies level mode, else the category default | 201 `{ item, adjustment, duplicate }` |
| `PATCH /pantry/:id` | name, par, category, location, tags, packageUnit, packageContains, trackingMode, unit (read only when switching a level item to quantity), and a required `clientId` | `PantryItem`. A tracking mode change writes one `correction` adjustment under `clientId` whose note records the package used; other edits write none |
| `POST /pantry/:id/archive` | none | `PantryItem` |
| `GET /pantry/:id/history?limit=` | none | `Adjustment[]`, newest first |
| `POST /pantry/:id/adjust` | `AdjustInput` without `pantryItemId` and `source` (exactly one of delta, qty, level) | `{ item, adjustment, duplicate }`; a repeated `clientId` returns `duplicate: true` and writes nothing |
| `POST /cooks/finish` | `{ clientId, recipeId, servings, confirmed?: [{ pantryItemId, amount, clientId }], levelChanges?: [{ pantryItemId, level, clientId }] }`. Lines must match the plan: a confirmed id that is not a quantity line, or a level change that is not a level line, is 400; amounts are capped at stock. Empty lists record a cook with no withdrawals | 201 `{ cook, adjustments, restock }`. A repeated `clientId` returns the recorded cook and its adjustments (`duplicate: true`) with an empty `restock`, and writes nothing |
| `GET /cooks?since=&limit=` | none | `CookLogEntry[]`, newest first; an unparseable `since` is 400 |
| `GET /shopping?includeDone=` | none | `ShoppingLine[]`, open lines by default |
| `POST /shopping` | `{ lines: ShoppingLineInput[] }` | 201 `ShoppingLine[]` |
| `POST /shopping/:id/bought` | `{ restock?: boolean, clientId?: string }`; `clientId` is required when `restock` is true | `{ line, adjustment: AdjustResult or null }`. A restock adds one package (note `restocked 1 bag = 2270 g`), or sets a level item to full; a quantity item with no package size is 400 "No package size known for ..." and nothing is written |
| `POST /shopping/clear` | `{ ids?: string[] }` (omitted clears bought lines) | `{ removed: number }` |
| `GET /dinners?from=&to=` | none; both dates required as YYYY-MM-DD, inclusive | `Dinner[]` in date order |
| `GET /dinners/:date` | none | `Dinner`, or 404 |
| `PUT /dinners/:date` | `{ recipeId?, servings?, note? }`; a recipe or a note is required | `Dinner`; replaces the date. An unknown recipe is 404 |
| `DELETE /dinners/:date` | none | `{ ok: true, cleared: boolean }` |

Every route that writes a ledger row takes a client generated `clientId` (`POST /pantry`, `PATCH /pantry/:id`, `POST /pantry/:id/adjust`, `POST /cooks/finish` and its lines, and a restocking `POST /shopping/:id/bought`); the server never invents one on this transport. Fractional quantities or deltas for quantity-tracked items in a count-family unit are 400.

Booleans in query strings are `true`, `false`, `1`, or `0`.
