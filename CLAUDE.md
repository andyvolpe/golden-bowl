# Golden Bowl

A single-user recipe library, pantry inventory, and cooking app for Andy.
One Netlify deployment. Read `docs/ARCHITECTURE.md` before changing anything
structural, and `docs/DESIGN-SYSTEM.md` before writing any CSS.

## What this app is

A precise inventory and cooking tool that **exposes an MCP server** so the
owner's Claude can read and write it. The app owns determinism; Claude owns
judgment and external integrations.

The app ships **no AI and no commerce integration.** There is no Anthropic API
key and no Instacart key in this repo, and none should be added. "What can I
make", recipe authoring, and Instacart ordering all happen in the owner's Claude,
which reaches this app over MCP at `/mcp`.

## Invariants

Do not break these without changing the architecture doc first.

1. **`src/core/` is pure.** No I/O, no React, no database, no network, no `Date.now()`
   in a function whose output is asserted. It carries the arithmetic test suite and
   is imported by the SPA, the REST layer, and the MCP server alike. `services/`
   carries the transaction suite (PGlite). Nothing else needs tests.
2. **One implementation of the arithmetic.** Unit conversion, serving scaling,
   and gap analysis exist once, in `core/`. The MCP server exposes them as tools
   rather than letting Claude compute. If the UI and Claude ever disagree about
   whether there is enough chicken, that is a bug in one place.
3. **Recipe amounts never convert across families, and the app never guesses a
   density.** Mass, volume, and count do not interconvert. Return null and ask the
   owner. A typical package size used for stock entry is a labelled default the
   owner can see and correct, recorded in the adjustment's note, never a silent
   conversion.
4. **Countable units are whole.** Never 3.6 cloves of garlic. Never 1.2 tomatoes.
5. **Grams for anything baked**, in the ingredient list and in the step bodies.
6. **A cook's withdrawal is confirmed in the app, never silent.** Cooking proposes
   a plan; the owner confirms it. Caps at actual stock, merges duplicate lines for
   one item, leaves out-of-stock rows unchecked, never deducts a level-tracked
   item. Writes arriving over MCP land directly, confirmed in chat (ADR 0006).
7. **Every pantry quantity change writes a ledger row**, in the same transaction,
   with a `source` (ui, mcp, seed) and a client-generated id that is unique.
   `pantry_adjustments` is append-only.
8. **Status is never colour alone.** Dot plus text marker, always.
9. **Transports are thin.** `/api/*` and `/mcp` both call `src/server/services/*`.
   No business logic in a route handler.
10. **No dashes in user-facing copy.** Commas, colons, periods. Owner preference.

## Layout

```
src/
  core/              pure domain. units, scaling, pantry status, withdrawal plan
  core/__tests__/    vitest. the only test suite that matters
  server/
    db/              drizzle schema, migrations
    services/        business logic, the single source for both transports
  ui/
    sentence/        the interface: a sentence on a field that follows the hour (DESIGN-SYSTEM.md)
    classic/         the previous ledger UI, kept as a backup at /classic, nothing links to it
    components/      the classic component kit plus the shared bits (toast, session gate, timers)
    tokens.css       classic tokens
netlify/functions/
  api.ts             REST, session cookie auth
  mcp.ts             MCP over Streamable HTTP, bearer auth
fixtures/            seed data, also the test corpus
scripts/seed.ts
```

## Commands

```
npm run dev         netlify dev, local functions plus a database branch
npm test            vitest, core only
npm run db:push     drizzle migrations
npm run seed        load fixtures/
```

## Working notes

- Validation schemas are Zod and are shared. Changing a shape means changing it
  once, in `core/types.ts`, and both transports follow.
- The seeded paprikash is the best test fixture in the repo: it exercises count
  units, cross-family refusal, duplicate pantry lines, and stock capping in one
  recipe. Reach for it before inventing test data.
- Timers store a target timestamp, never a decrementing counter, so they survive
  backgrounding.
- Cook mode holds a Screen Wake Lock. A phone that sleeps mid-braise is the worst
  failure this app has.
- `CONTEXT.md` is the glossary. Use its terms in code, tests, tickets, and copy.
  `docs/adr/` records the decisions behind the invariants above.
- Spices and condiments are tracked by level (full, half, low, out), not grams.
  Precision where it pays, a glance where it does not.

## Agent skills

### Issue tracker

Plane, workspace `deskmate`, project Golden Bowl (`BOWL`), via the Plane connector. See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical roles, each a Plane label of the same name. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `CONTEXT.md` at the root, ADRs in `docs/adr/`. See `docs/agents/domain.md`.
