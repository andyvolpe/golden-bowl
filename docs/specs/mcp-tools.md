# MCP tools

The contract Claude works against, served at `/mcp` by `netlify/functions/mcp.ts`. The tool definitions live in `netlify/functions/mcp-server.ts` and call `src/server/services/*`; no tool converts units, scales a recipe, or decides what is missing. Inputs reuse the Zod schemas in `src/core/types.ts`.

Every tool returns a text block holding the JSON result (and the same object under `structuredContent.result`). A failure comes back as `isError: true` with a plain message, never as a transport error. Writes land directly and are recorded with source `mcp` (ADR 0006).

## Tools

| Tool | Input | Output |
| --- | --- | --- |
| `pantry_list` | `category?`, `lowOnly?`, `query?` | Array of items: `id, name, category, location, qty, unit, par, trackingMode, level (level items, else null), package ({unit, contains} or null), status` |
| `pantry_history` | `item` (id), `limit?` | Adjustment rows, newest first: `delta, unit, reason, source, note, clientId, at` |
| `recipe_list` | `category?`, `query?` | `id, title, subtitle, category, servings, timeTotal, timeLabel, tags, origin` |
| `recipe_get` | `id` | Full recipe with ingredients and steps |
| `recipe_gaps` | `id`, `servings?` (default the recipe servings) | `{ recipeId, servings, gaps[] }`, computed by core: per ingredient `status`, `shortfall` in the pantry unit, `unit`, `manual` |
| `shopping_list_get` | none | Open shopping lines with `id, name, qty, unit, note` |
| `cook_log_list` | `since?` (ISO), `limit?` | Cook log entries, newest first |
| `pantry_add` | `name, category, location?, trackingMode?, unit?, qty?, par?, level?, packagesOnHand?, packageUnit?, packageContains?` | `{ item, adjustment, assumption }`; `assumption` is the note when a typical package size was used |
| `pantry_adjust` | `item`, exactly one of `delta` / `qty` / `level`, `reason`, `note?`, `clientId?` | `{ item, adjustment, duplicate }`; a repeated `clientId` writes nothing |
| `pantry_archive` | `item` | The archived item; ledger kept |
| `recipe_save` | `recipe` (RecipeInput) | `{ id, url, warnings }`; `url` is `${PUBLIC_URL or URL}/recipes/${id}`, relative if neither is set. Origin defaults to `claude` |
| `shopping_list_add` | `items[]` of `{ name, qty?, unit?, note?, pantryItemId? }` | The resulting lines |
| `shopping_list_clear` | `ids?` | `{ cleared }`; with no ids, clears lines marked bought |

Writes generate a `mcp-<uuid>` client id unless one is given.

## Resources

- `recipe://{id}`: the recipe as markdown (`text/markdown`).
- `pantry://current`: plain text snapshot grouped by category, one line per non archived item: `name: qty unit (status)`, or `name: level` for level items.

## Prompts

- `cook_tonight({ mood? })`: one dish, tonight. Tells Claude to call `pantry_list`, `recipe_list` and `recipe_gaps`, never compute quantities, be honest about what to buy, and on a yes call `recipe_save` then `shopping_list_add`.
- `plan_week({ nights? })`: dinners for the week with one combined shopping list, same rules, plus `cook_log_list` to avoid repeats.

## Transport

Streamable HTTP, stateless: a fresh `McpServer` and `WebStandardStreamableHTTPServerTransport` per request (`sessionIdGenerator: undefined`, `enableJsonResponse: true`). Bearer token from `MCP_TOKEN`, compared timing safe; missing or wrong gives 401 with `WWW-Authenticate: Bearer`. `GET` and `DELETE` give 405. Tool calls must finish inside Netlify's 60 second limit.

## Connecting

Claude Code:

```
claude mcp add --transport http golden-bowl https://<your-site>.netlify.app/mcp --header "Authorization: Bearer <MCP_TOKEN>"
```

Claude apps (web or desktop, then available on mobile): Settings, Connectors, Add custom connector.

- URL: `https://<your-site>.netlify.app/mcp`
- Authentication: No sign in
- Request headers: `Authorization` with value `Bearer <MCP_TOKEN>`

Request headers is a beta section and may be absent on some accounts. If it is missing, the fallback is OAuth with one pre registered client (a separate ticket); see `docs/research/mcp-connector-auth.md`.
