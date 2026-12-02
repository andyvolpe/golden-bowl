# REST API

One Netlify function, `netlify/functions/api.ts`, reached at `/api/*`. All bodies and responses are
JSON except the recipe markdown route. Every route except `POST /api/session` requires the
`gb_session` cookie and answers `401 { "error": "Sign in" }` without it. Every response carries
`Cache-Control: no-store`. Errors are `{ "error": string }`; validation failures (400) add `issues`
(Zod issues). Missing records are 404, duplicate pantry ids 409, anything unexpected 500 with no detail.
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
| `GET /recipes/:id/gaps?servings=` | none | `Gap[]` |
| `GET /recipes/:id/plan?servings=` | none | `WithdrawalPlan` (read only, over non-archived pantry items) |
| `GET /recipes/:id/markdown` | none | `text/markdown` |
| `GET /pantry?category=&lowOnly=&query=&includeArchived=` | none | `PantryItem[]` |
| `GET /pantry/:id` | none | `PantryItem` |
| `POST /pantry` | `PantryItemInput` plus `clientId` (source forced to `ui`) | 201 `{ item, adjustment, duplicate }` |
| `PATCH /pantry/:id` | name, par, category, location, tags, packageUnit, packageContains, trackingMode | 501 until the pantry service has an update function |
| `POST /pantry/:id/archive` | none | `PantryItem` |
| `GET /pantry/:id/history?limit=` | none | `Adjustment[]`, newest first |
| `POST /pantry/:id/adjust` | `AdjustInput` without `pantryItemId` and `source` (exactly one of delta, qty, level) | `{ item, adjustment, duplicate }`; a repeated `clientId` returns `duplicate: true` and writes nothing |
| `POST /cooks/finish` | `{ recipeId, servings, confirmed?: [{ pantryItemId, amount, clientId }], levelChanges?: [{ pantryItemId, level, clientId }] }` | 201 `{ cook, adjustments, restock }` |
| `GET /cooks?since=&limit=` | none | `CookLogEntry[]`, newest first |
| `GET /shopping?includeDone=` | none | `ShoppingLine[]`, open lines by default |
| `POST /shopping` | `{ lines: ShoppingLineInput[] }` | 201 `ShoppingLine[]` |
| `POST /shopping/:id/bought` | `{ restock?: boolean, clientId?: string }` | `{ line, adjustment: AdjustResult or null }` |
| `POST /shopping/clear` | `{ ids?: string[] }` (omitted clears bought lines) | `{ removed: number }` |

Booleans in query strings are `true`, `false`, `1`, or `0`.
