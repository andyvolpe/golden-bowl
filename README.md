# Golden Bowl

A recipe library, pantry ledger and cook mode for one household, built so the owner's
own Claude can read and write it. The app does the arithmetic and keeps the record.
Claude does the thinking, from the other side of an MCP server.

Live for one kitchen at [goldenbowlapp.netlify.app](https://goldenbowlapp.netlify.app),
behind a passphrase. Everything below is how it works and why.

## The problem it solves

Every pantry app dies the same way. You enter your groceries with good intentions,
cook a few dinners, forget to tell it about the onions you used, and within a month the
numbers are fiction. Once you stop trusting the numbers you stop opening the app.

Golden Bowl is an attempt to build the one you keep using. It is precise where precision
pays (is there enough chicken for eight) and forgiving where it does not (is there still
cumin). Every change to a quantity is explainable and undoable. Nothing is ever guessed on
your behalf. And the parts that need judgment, such as "what can I make tonight" or
"order what I am short", are handed to an assistant that already lives on the owner's
phone instead of being half-built into the app.

## What it does

**Home is a sentence.** The first line of the app says what matters now: tonight's
dinner if one is set, or what you could make from what is in the house, or the cook you
are halfway through. Under it is one text box that takes plain kitchen talk. "3 lemons"
adds them. "used half the butter" takes it off. "out of eggs" sets them to nothing.
"what's low" answers. "cooked the ragu" opens the recipe to settle the pantry. The app
parses what you type and never guesses: "butter" finds Unsalted butter, "3 carrots" finds
Carrots and not Baby carrots, and an item it does not know is added in the aisle its
name suggests.

**Recipes scale honestly.** Change the servings and every amount rescales, but a count
stays a whole number (never 3.6 cloves of garlic), volumes read as a cook's fractions, and
anything baked stays in grams. Each ingredient line says whether it is in stock, short or
out, with a word and not just a colour. A line that offers a stand-in ("lard, or neutral
oil") counts as covered when the pantry holds either.

**Cook mode is built for a phone against the backsplash.** One step at a time, the
clock as large as the page allows, timers that store a target time so they survive the
screen going dark, a wake lock so it does not. Arrow keys and the space bar work on a
laptop. If the recipe is short, the first step says so before you begin.

**Finishing a cook proposes a withdrawal.** The app works out what the cook used, scaled
and converted into each pantry item's own unit, merges duplicate lines, caps at what is
actually in stock, and shows the plan for a tap of confirmation. Nothing leaves the
pantry silently.

**The pantry is a ledger.** Every quantity change is an append-only row with a reason
(cooked, restocked, used, correction), a source (the app, Claude, the seed) and a note.
"Why is my flour at 300 g" is always answerable. Any row can be undone with one more row.
Spices and condiments are tracked by level, full, half, low or out, because nobody weighs
cumin. Produce, eggs and garlic are counted. Meat and flour are in grams.

**The shopping list closes the loop.** Anything that drops to its low mark joins the
list. The list speaks in buyable amounts (whole packages, a whole count) and keeps the
exact shortfall in a note. When the bags come in, "Put away" proposes the restock the
same way cooking proposes the withdrawal, and the owner confirms.

**The week is planned once.** Seven days ahead on Home, one line each, with whether that
dinner is ready or short, and one action to add everything the week needs to the list.
The seven days behind are filled from the cook log.

**Claude is a collaborator, not a feature.** The app exposes an MCP server. The owner's
Claude, on any device, can read the pantry, check a recipe's gaps at a given servings
count, save a recipe it wrote, adjust stock, set the week, and hand the shopping list to
the Instacart connector already on the account. Three words in the app open Claude with
the request already written. A Sunday scheduled task plans the week before the owner
looks. When Claude changes something, Home says so on the next visit, and every change it
made is marked as Claude's in the ledger.

## Two ideas worth knowing

### The app owns determinism; Claude owns judgment

The app ships no AI and no commerce code. There is no language model API key and no
grocery API key in this repository, and the architecture says there never will be.

Unit conversion, serving scaling and gap analysis exist exactly once, in a pure module
with no I/O that is imported by the web app, the REST layer and the MCP server alike.
The MCP server exposes that arithmetic as tools. Claude asks the app whether there is
enough chicken; it never works it out itself. If the UI and Claude ever disagree about
the pantry, that is a bug in one place.

Three things follow. The app costs nothing to run beyond hosting, because the owner
already pays for Claude. The app never degrades when Claude is unavailable, because
cooking, timers, inventory and the list are deterministic and local. And the integration
surface that changes most often, the model and the grocery service, lives where it is
already maintained rather than in a codebase that would rot.

Decided in [ADR 0001](docs/adr/0001-no-ai-or-commerce-in-the-app.md) and laid out in
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

### The interface is a sentence

There is no chrome. No tab bars, no cards, no icons standing in for words, no buttons
with boxes around them. Each page is a sentence in a serif, and everything you can do is
an underlined word in that sentence. "Garlic, 2 cloves. Used 1 clove · Added 1 clove ·
All gone." The page has no theme; it has a time of day, and the colours follow the hour
from dawn through dusk to night.

The governing rule is to read the page aloud. It should sound like the person who runs
the kitchen telling you how things stand. A label that would not be spoken ("Status:
Low") is wrong; "running low" is right. Status is never colour alone, and there are no
dashes in the copy.

Documented in full in [docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md).

## How it is built

One Netlify deployment: a static single page app, two serverless functions, one Postgres
database on Neon.

| Layer | Choice |
| --- | --- |
| Front end | React 19, TypeScript, Vite, React Router 7, plain CSS with custom properties and CSS Modules |
| Type | Fraunces for anything spoken, Inter for anything read as a list |
| Server | Netlify Functions in TypeScript, Drizzle ORM, Zod schemas shared by every layer |
| Database | Neon Postgres in production, embedded PGlite for local development and the transaction tests |
| MCP | `@modelcontextprotocol/sdk` over Streamable HTTP at `/mcp`, bearer token auth |
| Offline | A PWA shell and a durable write queue that carries deltas with client ids, so a replay is a no-op |
| Tests | Vitest, 317 tests, almost all against the pure core and the service transactions |

```
src/
  core/        pure domain: units, scaling, matching, pantry status, withdrawal plan, the say grammar
  server/
    db/        Drizzle schema and migrations
    services/  business logic, the single source for both transports
  ui/
    sentence/  the interface: Home, Recipe, Cook, Item, Edit, Week, Put away
    classic/   the earlier ledger UI, kept at /classic, nothing links to it
netlify/functions/
  api.ts       REST, session cookie auth
  mcp.ts       MCP, bearer auth, twenty tools, two resources, four prompts
fixtures/      seed data, also the test corpus
docs/          architecture, design system, deploy runbook, specs, ADRs
```

Both transports are thin. `/api/*` and `/mcp` call the same service layer, which is the
only way the web app and Claude stay in agreement about state.

The invariants the codebase is held to live in [CLAUDE.md](CLAUDE.md), the glossary in
[CONTEXT.md](CONTEXT.md), and the reasons behind the invariants in eight short
[architecture decision records](docs/adr/). The seeded chicken paprikash is the best test
fixture in the repository: count units, a cross-family refusal, duplicate pantry lines and
stock that runs out, in one recipe.

### The MCP surface

Twenty tools, served at `/mcp` and specified in [docs/specs/mcp-tools.md](docs/specs/mcp-tools.md).

- **Read**: `pantry_list`, `pantry_history`, `recipe_list`, `recipe_get`, `recipe_gaps`, `shopping_list_get`, `cook_log_list`
- **Write**: `pantry_add`, `pantry_adjust`, `pantry_update`, `pantry_change_unit`, `pantry_archive`, `pantry_restore`, `recipe_save`, `shopping_list_add`, `shopping_list_mark`, `shopping_list_clear`
- **The week**: `dinner_list`, `dinner_set`, `dinner_clear`

No tool converts a unit, scales a recipe or decides what is missing. Those are computed
by the core and returned. A write lands as a fact, confirmed in the chat where it was
asked for, and is recorded with source `mcp`
([ADR 0006](docs/adr/0006-mcp-writes-land-as-facts.md)).

## Running it locally

No accounts needed. This starts Vite on 5173 and the REST API and MCP server on 8788,
backed by an embedded PGlite database in `.data/pglite`, seeded from `fixtures/`. Edits
persist across restarts.

```bash
npm install
npm run dev:local
```

Open http://localhost:5173 and sign in with the passphrase `golden`.

- Start over with fresh fixtures: `npm run dev:local -- --reset`
- API only: `npm run dev:api`
- MCP: `http://localhost:8788/mcp`, bearer token `dev-token`
- Tests: `npm test`. Types: `npm run typecheck`.
- Override `APP_PASSPHRASE`, `SESSION_SECRET`, `MCP_TOKEN` or `PORT_API` in `.env`.
- Add `?hour=22` to any page to preview the night field.

## Running your own

Golden Bowl is a single-user app by design: one passphrase, one MCP token, one
household. If you want one of your own, [docs/DEPLOY.md](docs/DEPLOY.md) is the runbook:
a Neon database, a Netlify site built from `main`, four environment variables (see
[.env.example](.env.example)), and a custom connector in Claude pointed at `/mcp`.

## Where to read next

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): the central idea, the components, the data model, the invariants
- [docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md): the field, the type, the tell line, every page
- [docs/adr/](docs/adr/): eight decisions and the trade-offs behind them
- [docs/specs/](docs/specs/): the v1 spec, the MCP and REST contracts, the dinner calendar, the Claude and Instacart loop, the "speak like a cook" grammar
- [CONTEXT.md](CONTEXT.md): the glossary every spec, test and line of copy uses

## Status

Built from a working prototype in December 2026, in tracked waves on a Plane board, with
Claude Code doing most of the typing and the owner directing. It is in daily use in one
kitchen. The things it does not do, such as a second user, recipe import from URLs or
photos, or any AI inside the app, are out of scope on purpose.
