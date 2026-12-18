# MCP tools

The contract Claude works against, served at `/mcp` by `netlify/functions/mcp.ts`. The tool definitions live in `netlify/functions/mcp-server.ts` and call `src/server/services/*`; no tool converts units, scales a recipe, or decides what is missing. Inputs reuse the Zod schemas in `src/core/types.ts`.

Every tool returns a text block holding the JSON result (and the same object under `structuredContent.result`). A failure comes back as `isError: true` with a plain message, never as a transport error. Writes land directly and are recorded with source `mcp` (ADR 0006).

## Tools

Twenty tools: seven that read, ten that write, three for the dinner calendar.

| Tool | Input | Output |
| --- | --- | --- |
| `pantry_list` | `category?`, `lowOnly?`, `query?`, `includeArchived?` | Array of items: `id, name, category, location, qty, unit, par, trackingMode, level (level items, else null), package ({unit, contains} or null), status, archivedAt`. Removed items are left out unless `includeArchived` is true |
| `pantry_history` | `item` (id), `limit?` | Adjustment rows, newest first: `delta, unit, reason, source, note, clientId, at` |
| `recipe_list` | `category?`, `query?`, `cuisine?`, `using?` (a pantry item id an ingredient links to), `includeCandidates?` | `id, title, subtitle, category, cuisine, servings, timeTotal, timeLabel, tags, origin`. Candidates (origin `candidate`, written for the Pick page and not yet kept) are left out unless `includeCandidates` is true; `cuisine` matches ignoring case |
| `recipe_get` | `id` | Full recipe with ingredients and steps |
| `recipe_gaps` | `id`, `servings?` (default the recipe servings) | `{ recipeId, servings, gaps[] }`, computed by core: per ingredient `status`, `shortfall` in the pantry unit, `unit`, `manual` |
| `shopping_list_get` | `includeBought?` | Every line not yet bought, with `id, name, qty, unit, note, status` (`open`, `ordered`, `delivered`), `orderUrl` and `source`; `includeBought` adds bought lines |
| `cook_log_list` | `since?` (ISO), `limit?` | Cook log entries, newest first |
| `pantry_add` | `name, category, location?, trackingMode?, unit?, qty?, par?, level?, packagesOnHand?, packageUnit?, packageContains?` | `{ item, adjustment, assumption }`; `assumption` is the note when a typical package size was used or a count was rounded. Giving `level` without `trackingMode` makes the item level tracked; a level item with no known package gets a default package name (`jar` for spice and condiment, else `package`) and no contents. Adding a name whose id is a removed item brings it back with the given values (one `correction` row noting `re-added`), so `pantry_restore` is only for keeping the old values |
| `pantry_adjust` | `item`, exactly one of `delta` / `qty` / `level`, `reason`, `note?`, `clientId?` | `{ item, adjustment, duplicate }`; a repeated `clientId` writes nothing |
| `pantry_archive` | `item` | The removed item (`archivedAt` set); ledger kept. It leaves `pantry_list` and takes no writes until restored |
| `pantry_restore` | `item` | The item with `archivedAt` null; undoes `pantry_archive` and keeps the history. An unknown id is an `isError` result |
| `pantry_change_unit` | `item, unit, qty, clientId?` | The item in the new unit with `par` 0 and no package. One `correction` row in the new unit, delta the new qty minus the old, note `unit changed from g to count (was 900 g)`. A fractional count, a level item or a removed item is an `isError` result. Claude asks the owner what is on hand; it never converts |
| `pantry_update` | `item, par?, name?, location?, category?, clientId?` | The item with the new facts. No ledger row: nothing on hand changes. `par` is in the item unit, 0 means never low. A removed item is an `isError` result. The quantity goes through `pantry_adjust`, the unit through `pantry_change_unit` |
| `recipe_save` | `recipe` (RecipeInput) | `{ id, url, warnings }`; `url` is `${PUBLIC_URL or URL}/recipes/${id}`, relative if neither is set. Origin defaults to `claude` when omitted (an explicit `manual`, `imported` or `candidate` is kept; `candidate` is a recipe written for the Pick page, hidden from the library until the owner says yes there, which sets origin `claude`). `cuisine` is free text the way a cook would say it (Thai, Hungarian). An ingredient with no `pantryItemId` is linked to the live pantry item its name matches (words before the first comma; `butter` finds Unsalted butter, `parmesan` finds Parmigiano Reggiano); an explicit link is kept |
| `shopping_list_add` | `items[]` of `{ name, qty?, unit?, note?, pantryItemId?, replace? }`; `unit` is any word, normalised when known | The resulting lines, one per pantry item. A line with `pantryItemId` takes the item's name and merges into the line already linked to that item, else into the line with the same name. Quantities in the same unit add; with `replace` true the larger wins, so a computed need (from `recipe_gaps`) replaces itself when asked again rather than adding. Notes join with `; ` and never repeat. Source `mcp`. A line already `ordered` or `delivered` is an `isError` result (`Line is ordered: <name>. Mark it delivered and put it away first.`) |
| `shopping_list_mark` | `ids[]`, `status` (`ordered` or `delivered`), `url?` | The updated lines. `ordered` carries the Instacart checkout link as `url` and is allowed from `open`; `delivered` from `open` or `ordered`. It only records the state: the owner confirms put away, the restock of the pantry, in the app. Source `mcp` |
| `shopping_list_clear` | `ids?` | `{ cleared }`; with no ids, clears lines marked bought |
| `dinner_list` | `from?`, `to?` (YYYY-MM-DD, inclusive; default the seven days behind and ahead of today by the UTC clock) | `Dinner[]` in date order: `date, recipeId, title, servings, note, source, updatedAt` |
| `dinner_set` | `date`, `recipeId?`, `servings?`, `note?` (a recipe or a note is required) | The `Dinner`, source `mcp`; replaces the date. An unknown recipe id is an `isError` result |
| `dinner_clear` | `date` | `{ cleared }` |

Writes mint a `mcp-<uuid>` client id when Claude does not pass one (`pantry_add` always mints; `pantry_adjust` accepts `clientId`). `pantry_add` for a name whose singular matches a removed item (`Carrots` after `carrot` was removed) brings that item back under its own id with the typed values, one correction row, never a twin. This is deliberate: the REST transport never mints ids, but a chat tool call is never queued or replayed. Quantities for quantity-tracked items in a count-family unit must be whole, so a fractional `delta` or `qty` comes back as an `isError` result. Typed service errors (not found, bad request, conflict) come back as `isError` results carrying the message. An adjustment to a removed item is refused with `Pantry item is removed: <name>. Restore it first (pantry_restore).` Any negative adjustment that lands an item at or below par adds its shopping line, whatever the reason.

## Resources

- `recipe://{id}`: the recipe as markdown (`text/markdown`).
- `pantry://current`: plain text snapshot grouped by category, one line per item not removed: `name: qty unit (status)`, or `name: level` for level items.

## Prompts

- `pick_more({ category?, cuisine?, using?, count? })`: the Pick page's refill. Write `count` (default 5) recipes for the meal, cuisine and pantry item named, mostly from the pantry, `recipe_save` each with origin `candidate` and the cuisine, set no dinner, add nothing to the list, say when they are ready (docs/specs/pick.md).
- `cook_tonight({ mood? })`: one dish, tonight. Tells Claude to call `pantry_list`, `recipe_list` and `recipe_gaps`, never compute quantities, be honest about what to buy, and on a yes call `recipe_save` then `shopping_list_add`.
- `plan_week({ nights? })`: dinners for the week with one combined shopping list, same rules, plus `dinner_list` for what is already set and `cook_log_list` to avoid repeats. On a yes, `dinner_set` once per date with the owner's own calendar dates, then `shopping_list_add` once.
- `order_list({ retailer? })`: order what is on the list through Instacart. `shopping_list_get`, then build the cart with the owner's retailer, line names as the product query and line quantities as the cart quantity (count lines as they are; mass and volume lines as the number of packages when the note says "about" a package, otherwise one), one product per line. Show the cart and ask before anything is bought, never check out, then `shopping_list_mark` with status `ordered`, the ids that went in and the checkout link.
- `plan_and_shop_week({ nights?, retailer? })`: `plan_week` then `order_list` in one go: `dinner_set` and `shopping_list_add` before the cart is built, then one short report of what was set, what was listed and the cart link.

The four texts live in `src/core/prompts.ts` (`PROMPTS`, `promptText`); the server registers them from there and the app's handoff links use the same strings.

## Transport

Streamable HTTP, stateless: a fresh `McpServer` and `WebStandardStreamableHTTPServerTransport` per request (`sessionIdGenerator: undefined`, `enableJsonResponse: true`). Token from `MCP_TOKEN`, presented either as `Authorization: Bearer <token>` or as the bare value in `x-api-key`, compared timing safe; missing or wrong gives 401 with `WWW-Authenticate: Bearer`. Any method other than `POST` (`GET`, `DELETE`) gives 405 with `Allow: POST`, checked before the bearer so it is the same with or without a token. Tool calls must finish inside Netlify's 60 second limit.

## Connecting

Claude Code:

```
claude mcp add --transport http golden-bowl https://<your-site>.netlify.app/mcp --header "Authorization: Bearer <MCP_TOKEN>"
```

Claude apps (web or desktop, then available on mobile): Settings, Connectors, Add custom connector.

- URL: `https://goldenbowlapp.netlify.app/mcp`
- Authentication: No sign in
- Request headers: one header, name `x-api-key`, value the bare `MCP_TOKEN`. The server also
  takes `Authorization` with value `Bearer <MCP_TOKEN>`, which is what Claude Code sends, but
  the connector dialog steers `Authorization` toward OAuth, so `x-api-key` is the easier one there.

Request headers is a beta section and may be absent on some accounts. If it is missing, the fallback is OAuth with one pre registered client (a separate ticket); see `docs/research/mcp-connector-auth.md`.
