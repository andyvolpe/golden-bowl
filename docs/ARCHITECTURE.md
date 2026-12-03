# Golden Bowl: architecture

A single-user recipe library, pantry inventory, and cooking app. One Netlify
deployment. Sits on top of the owner's existing Claude rather than carrying its
own AI or commerce integrations.

Owner: Andy. No other users, now or planned. Every decision below assumes that
and should be revisited if it ever stops being true.

---

## 1. The central idea

The app is not an AI app. It is a precise inventory and cooking tool that
**exposes an MCP server**, so the owner's Claude can read and write it.

| Concern | Owner |
| --- | --- |
| Recipe library, provenance, cook mode, timers | App |
| Pantry quantities, par levels, the withdrawal ledger | App |
| Unit conversion, serving scaling, gap analysis | App (one pure module) |
| "What can I make from what I have" | Claude |
| Writing and researching new recipes | Claude |
| Instacart ordering | Claude, via the connector already on the account |
| Recall of past cooking conversations | Claude |

Consequences, and the reason for the whole design:

- **No Anthropic API key, no Instacart developer key, no per-call cost.** The
  owner already pays for Claude. The app adds no recurring spend beyond Netlify.
- **The app never degrades when Claude is unavailable.** Cooking, timers,
  inventory, and the shopping list are fully deterministic and local to the app.
  Claude is additive, never load-bearing.
- **Claude never does arithmetic.** Scaling, conversion, and gap analysis are
  exposed as MCP tools backed by the same tested module the UI uses. Claude asks;
  it does not compute. This is the single most important invariant here.
- **The integration surface that changes most often lives in Claude**, where it
  is already maintained, not in a codebase that would rot.

### What this replaces

The earlier prototype was a Claude artifact calling the `sample` capability and
the Instacart connector from inside the page. That worked but bound the app to
the artifact runtime. Same division of labor, now with the seam at MCP instead.

---

## 2. Components

```
                        ┌──────────────────────────────┐
                        │   Owner's Claude             │
                        │   Claude Code / desktop /     │
                        │   phone                       │
                        │                               │
                        │   ┌─────────────────────┐    │
                        │   │ Instacart connector │    │
                        │   └─────────────────────┘    │
                        └───────────┬──────────────────┘
                                    │ MCP, Streamable HTTP
                                    │ Authorization: Bearer
                                    ▼
┌───────────────┐          ┌─────────────────────────────────┐
│  Browser      │  REST    │  Netlify site                   │
│  phone +      │ ───────► │                                 │
│  desktop      │  cookie  │  /            static SPA        │
│               │          │  /api/*       REST, cookie auth  │
│  cook mode,   │          │  /mcp         MCP, bearer auth   │
│  pantry,      │          │       │                          │
│  list         │          │       ▼                          │
└───────────────┘          │  services/   business logic      │
                           │       │                          │
                           │       ▼                          │
                           │  core/       pure domain, no I/O │
                           │  (shared with the SPA bundle)    │
                           └───────────────┬─────────────────┘
                                           │ Drizzle
                                           ▼
                                 ┌──────────────────────┐
                                 │  Netlify Database    │
                                 │  Neon Postgres       │
                                 └──────────────────────┘
```

Both transports are thin. Neither contains business logic. `/api/*` and `/mcp`
are two faces on one service layer, which is the only way Claude and the UI stay
in agreement about state.

---

## 3. Stack

| Layer | Choice | Why |
| --- | --- | --- |
| Build | Vite + React 19 + TypeScript | Least ceremony for a single-page app. Deepest agent familiarity, so fewest bugs. |
| Routing | React Router v7, declarative mode | Recipes need real URLs. A recipe link should open that recipe. |
| Styling | Plain CSS with custom properties, CSS Modules per component | The aesthetic is bespoke and token-driven. Utility classes fight an editorial design and make the token set unreadable, which matters because the owner works on design systems. |
| Server | Netlify Functions, TypeScript | Same deployment, no second host. |
| Database | Netlify Database (Neon Postgres) | Zero-config on Netlify, real SQL, branch-per-preview. Netlify's own guidance is explicitly not to use Blobs as a dynamic data store. |
| ORM + migrations | Drizzle | `netlify db init` offers it. Typed schema, SQL-shaped, migrations in the repo. |
| Validation | Zod | One schema set shared by the SPA, the REST layer, and the MCP tool definitions. Prevents Claude and the UI drifting on shape. |
| MCP | `@modelcontextprotocol/sdk`, Streamable HTTP | Runs as a Netlify Function at `/mcp`. |
| Tests | Vitest | For `core/` only. See section 6. |

Explicitly not used: Tailwind, an AI SDK, an Instacart SDK, any auth provider,
any state management library. The data is small enough that React state plus a
fetch wrapper is sufficient and clearer.

---

## 4. Data model

Postgres. Slugs as primary keys for recipes and pantry items, because they are
stable, human-readable, and make MCP calls legible in a Claude transcript
(`pantry_adjust("yellow-onion", ...)` reads better than a uuid).

```sql
recipes
  id            text primary key          -- slug, e.g. 'chicken-paprikash'
  title         text not null
  subtitle      text
  category      text not null             -- dinner|breakfast|kids-lunch|snack|dessert|baking|basics
  servings      integer not null
  time_active   text
  time_total    text
  time_label    text
  provenance    text                      -- where it came from, first class
  source        text
  tags          text[]      not null default '{}'
  notes         text
  origin        text        not null default 'manual'   -- manual|claude|imported
  created_at    timestamptz not null default now()
  updated_at    timestamptz not null default now()

recipe_ingredients
  id              bigserial primary key
  recipe_id       text    not null references recipes(id) on delete cascade
  position        integer not null
  name            text    not null
  amount          numeric                              -- null means "to taste"
  unit            text    not null default ''          -- '' means countable
  note            text
  optional        boolean not null default false
  group_name      text    not null default ''          -- e.g. 'To finish'
  pantry_item_id  text    references pantry_items(id) on delete set null
  unique (recipe_id, position)

recipe_steps
  id            bigserial primary key
  recipe_id     text    not null references recipes(id) on delete cascade
  position      integer not null
  title         text    not null
  body          text    not null
  timer_seconds integer                                -- null when not timed
  unique (recipe_id, position)

pantry_items
  id          text primary key            -- slug
  name        text    not null
  qty         numeric not null default 0
  unit        text    not null default ''
  par         numeric not null default 0  -- at or below this counts as low
  category    text    not null            -- produce|meat|dairy|pantry|baking|spice|
                                          -- kids-lunch|snack|breakfast|frozen|other
  location    text    not null default 'pantry'   -- pantry|fridge|freezer
  tags        text[]  not null default '{}'
  updated_at  timestamptz not null default now()

pantry_adjustments               -- append only, never updated or deleted
  id              bigserial primary key
  pantry_item_id  text    not null references pantry_items(id) on delete cascade
  delta           numeric not null         -- negative for a withdrawal
  unit            text    not null         -- the item's unit at the time
  reason          text    not null         -- cooked|restocked|correction|used|initial
  cook_log_id     bigint  references cook_log(id) on delete set null
  note            text
  at              timestamptz not null default now()

cook_log
  id          bigserial primary key
  recipe_id   text references recipes(id) on delete set null
  title       text    not null             -- denormalized, survives recipe deletion
  servings    integer not null
  at          timestamptz not null default now()

shopping_list
  id              text primary key         -- slug of the name
  name            text    not null
  qty             numeric not null default 1
  unit            text    not null default ''
  reason          text                     -- 'Running low' | 'For Chicken Paprikash'
  pantry_item_id  text    references pantry_items(id) on delete set null
  done            boolean not null default false
  added_at        timestamptz not null default now()

settings
  key    text primary key
  value  jsonb not null
```

### Why the adjustments ledger exists

`pantry_items.qty` is the materialized current value. `pantry_adjustments` is the
append-only history behind it. Every write to `qty` inserts a row, inside one
transaction.

This is not over-engineering at this scale, it is the thing that makes the
inventory trustworthy. The failure mode that kills a pantry app is the owner
losing confidence in the numbers and quietly abandoning it. The ledger means
"why is my flour at 300 g" is always answerable, a bad withdrawal is undoable,
and a Claude-initiated change is attributable. It costs one table and one
transaction.

Current quantity is kept materialized rather than summed on read, because cook
mode reads the pantry constantly and should never wait on an aggregate.

---

## 5. Units, and the one piece of real complexity

Unit reconciliation is the only genuinely hard logic in this app and the place a
naive implementation destroys trust fastest.

Three families, and conversion is allowed only within a family:

- **mass**: g, kg, oz, lb
- **volume**: ml, l, tsp, tbsp, cup, fl oz, pinch
- **count**: '' (bare), ct, clove, slice, can, jar, bag, box, head, bunch,
  stalk, sprig, loaf, pkg, bottle, dozen

Rules, all enforced in `core/units.ts`:

1. **Cross-family conversion is refused**, it does not guess a density. A recipe
   calling for 3 tbsp of flour against a pantry entry in grams returns `null`,
   and the UI asks the owner for the number instead of inventing one.
2. **Countable units are always whole.** Scaling a 10-serving recipe to 6 must
   not produce 3.6 cloves of garlic or 1.2 tomatoes. Round to nearest, floor of 1
   when the scaled value is above zero.
3. **Grams for anything baked**, in the ingredient list and in the step bodies.
   A standing preference, and the reason the seeded baking recipes are authored
   in grams rather than converted at display time.
4. **Volume measures render as fractions** (1/2, 2/3, 1 1/4) because that is how
   a cook reads a tablespoon. Mass and volume in metric render as decimals.

### Withdrawal is proposed, never silent

When a cook finishes, the app builds a **withdrawal plan** and shows it for
confirmation. It does not deduct automatically. The plan:

- scales each linked ingredient to the servings actually cooked
- converts into the pantry item's own unit, or flags the row as manual entry when
  the families do not match
- **merges duplicate lines** for one pantry item (a recipe that melts 340 g of
  marshmallow and folds in another 113 g withdraws 453 g once, not twice)
- **caps at what was actually in stock** and says so, rather than driving a
  quantity negative or silently clamping
- **leaves out-of-stock items unchecked** with "none in stock, if you bought some
  enter what you used", because a pre-checked row for something the owner does
  not own is a lie
- after confirmation, adds to the shopping list **only the items this cook drew
  down** that are now at or below par, not every item in the pantry that happens
  to be low

That last point was the difference between a 3-item and a 17-item list in
prototype testing. Automatic restocking of everything low is noise and trains the
owner to ignore the list.

---

## 6. The core module

`src/core/` is pure: no I/O, no React, no database, no network.

```
core/
  units.ts      conversion table, conv(), isCount(), roundUnit(), fmtAmt(), fmtQty()
  scaling.ts    scale a recipe to N servings
  pantry.ts     status(), fillRatio(), ingredientStatus(), missingFor()
  withdraw.ts   buildWithdrawalPlan()
  slug.ts
  types.ts      the domain types, derived from the Zod schemas
```

**This module carries the test suite and nothing else needs one.** It is the only
place a bug is expensive, and it is trivially testable because it is pure. The
prototype's equivalent logic has 45 passing cases covering conversion, fraction
formatting, countable rounding, par thresholds, shortfall math, duplicate-line
merging, and stock capping. Port them as the starting suite.

Both `/api/*` and `/mcp` import this module, and so does the SPA bundle. One
implementation, three consumers. If Claude and the UI ever disagree about whether
there is enough chicken, it is a bug in one place.

---

## 7. MCP surface

Served at `/mcp` as a Netlify Function, Streamable HTTP transport, bearer token
auth. This is the contract Claude works against.

### Tools

Read:

| Tool | Returns |
| --- | --- |
| `pantry_list({ category?, lowOnly?, query? })` | items with qty, unit, par, status |
| `pantry_history({ item, limit? })` | adjustment ledger for one item |
| `recipe_list({ category?, query? })` | id, title, subtitle, category, servings, time |
| `recipe_get({ id })` | the full recipe, ingredients and steps |
| `recipe_gaps({ id, servings? })` | **computed by core/**: what is missing or short, with shortfall amounts |
| `shopping_list_get()` | open items with reasons |
| `cook_log_list({ since?, limit? })` | what has actually been cooked, and when |

Write:

| Tool | Effect |
| --- | --- |
| `pantry_add({ name, qty, unit, par, category, location? })` | new item |
| `pantry_adjust({ item, delta \| qty, reason, note? })` | writes item and ledger row in one transaction |
| `recipe_save({ recipe })` | create or update, Zod-validated, returns id and URL |
| `shopping_list_add({ items: [{ name, qty?, unit?, reason? }] })` | upsert by slug |
| `shopping_list_clear({ ids? })` | mark bought, or clear all done |

Deliberately absent: anything that converts units, scales a recipe, or decides
what is missing. Those are `recipe_gaps` and the withdrawal plan. Claude is not
given a calculator and asked to be careful with it.

### Resources

- `recipe://{id}` the recipe as readable markdown, for pasting or reasoning over
- `pantry://current` a compact snapshot, cheap to drop into a prompt

### Prompts

- `plan_week` plan dinners from what is in stock
- `cook_tonight` one dish, tonight, from the pantry, honest about what to buy

### The flows this produces

**"What can I make tonight?"** asked in Claude, on any device. Claude calls
`pantry_list`, calls `recipe_list` to avoid proposing something already in the
library, reasons, proposes. On a yes it calls `recipe_save`, and the recipe is in
the app before the conversation ends.

**"Order what's on my list."** Claude calls `shopping_list_get`, then hands the
items to the Instacart connector already on the account. The app is not involved
in commerce at all.

**Cooking.** Entirely in the app. Open recipe, cook mode, timers, finish, confirm
the withdrawal. No network round trip to Claude, works on bad kitchen wifi.

---

## 8. Auth

One user, two credentials, both in Netlify environment variables.

**Web UI.** `POST /api/session` with a passphrase, compared with a timing-safe
equality check against `APP_PASSPHRASE`. On success set a signed, HTTP-only,
`Secure`, `SameSite=Lax` cookie with a long expiry, because re-entering a
passphrase on a phone in a kitchen is the kind of friction that gets an app
abandoned. Every `/api/*` handler verifies the cookie. No registration, no reset
flow, no user table.

**MCP.** Static token in `MCP_TOKEN`, timing-safe compared, accepted either as
`Authorization: Bearer <token>` or as the bare value of an `x-api-key` header (the
Claude connector dialog's request headers list offers `x-api-key` and reserves
`Authorization` for OAuth, so the custom connector uses `x-api-key`). Claude Code
adds it as a header:

```
claude mcp add --transport http golden-bowl https://<site>/mcp \
  --header "Authorization: Bearer $MCP_TOKEN"
```

### Known gap, worth deciding later

Claude Code takes a bearer header directly, so that path works immediately.
Custom remote connectors in the Claude desktop and mobile apps generally expect
OAuth rather than a static header, so MCP **from the phone** may need an OAuth
layer added before it works there. This is unverified and should be tested early,
because it is the one assumption that could move.

It does not block anything important. The **web UI works on the phone
regardless**, so cooking, the pantry, and the list are all available there on day
one. Only asking Claude on the phone to read the pantry depends on this. Test it
in milestone 4 and add OAuth only if it turns out to be needed.

---

## 9. Kitchen constraints

The app is used standing up, on a phone propped against a backsplash, with wet or
floury hands, read from two or three feet away. This drives real requirements,
not polish:

- **Screen Wake Lock API** in cook mode. A phone that sleeps mid-braise is the
  single worst failure this app can have.
- **One step per screen**, 18px minimum body, high contrast. No multi-column
  anything in cook mode.
- **Touch targets at 44px minimum**, generously spaced, because precision is not
  available.
- **Timers survive backgrounding.** Store the target timestamp, not a decrementing
  counter, so a timer stays correct when the screen locks or the tab is
  backgrounded. Fire an audible alert via Web Audio with no asset dependency.
- **PWA manifest and offline shell.** Add to home screen, and the app opens and
  shows the last-known recipe and pantry even with no connection.
- **Optimistic local writes** with a durable queue. A quantity change in the
  kitchen must feel instant and must not be lost when the connection drops.

---

## 10. Migration from the prototype

The existing artifact holds 4 verified recipes (chicken paprikash at the
oven-method version with the corrected salt, brown butter rice krispie treats,
ragù alla bolognese traced to the 1982 Accademia registration, and the bacon and
scrambled eggs technique) and 77 pantry items with par levels and categories.

Export as JSON from the artifact's database, then `scripts/seed.ts` validates it
through the same Zod schemas and inserts it. Keep the JSON in `fixtures/` as both
a seed and a test corpus: the paprikash alone exercises count units, cross-family
unit refusal, duplicate pantry lines, and stock capping.

Pantry items seed with an `initial` adjustment row so the ledger is complete from
the first day.

---

## 11. Build order

Each milestone ends somewhere usable. No milestone requires the next to be worth
having.

1. **Core and schema.** `core/` with the ported test suite, Drizzle schema,
   migrations, seed script, fixtures. No UI. Ends green on `vitest`.
2. **Read-only app.** Recipe library, recipe detail with scaling and pantry
   status, pantry list. Deployed, behind the passphrase. Already useful: the
   recipes are legible on a phone.
3. **Writes and cook mode.** Pantry editing, cook mode with wake lock and
   timers, the withdrawal flow, the shopping list. This is the whole app for the
   owner's own use.
4. **MCP server.** Read tools first, verify from Claude Code, then write tools.
   Test the desktop and phone connector question here.
5. **Refinement.** Offline shell, optimistic writes, keyboard shortcuts,
   adjustment history view, undo.

---

## 12. Trade-offs, stated plainly

| Decision | Cost |
| --- | --- |
| No AI in the app itself | "What can I make" requires switching to Claude instead of staying in the app. Accepted: it removes an API key, a bill, and a whole class of prompt maintenance, and Claude is one app away on every device the owner holds. |
| Hosted rather than local | Netlify credits, a passphrase, and a connection the kitchen depends on. Bought in exchange for the phone working at the grocery store and the Mac being allowed to sleep. |
| Materialized qty plus a ledger | Two writes per adjustment and a transaction. Bought in exchange for an auditable, undoable inventory, which is the difference between an app that gets trusted and one that gets abandoned. |
| Postgres for ~100 rows | Obvious overkill by volume. Chosen because it is zero-config on this platform, it is what Netlify directs dynamic data to, and real constraints and transactions cost nothing here. |
| Slugs as primary keys | A rename needs care. Bought for readable URLs and legible MCP transcripts. |
| Confirmed withdrawal, not automatic | One extra tap after every cook. Bought in exchange for an inventory the owner believes. |
| Hand-written CSS | More lines than utility classes. Bought for a token set that reads as a design system rather than markup noise. |

### Revisit when

- **A second user appears.** Everything about auth and the single-tenant
  assumption changes. Nothing else does, which is the point of the service layer.
- **The library passes a few hundred recipes.** Add full-text search in Postgres
  and paginate the library. The current design loads everything, which is correct
  at this size and wrong at that one.
- **Offline writes start conflicting.** The current last-write-wins is fine for
  one person on two devices. It is not fine if that ever stops being true.
- **The phone MCP connector needs OAuth.** Section 8. Decide after testing, not
  before.
