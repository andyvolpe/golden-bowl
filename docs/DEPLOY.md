# Deploying Golden Bowl

One Netlify site built from GitHub `main`, one Neon Postgres database, four environment
variables. Decided in BOWL-11 on 2 December 2026; see ADR 0002's amendment for why Neon is
created directly rather than through Netlify. The site is `goldenbowlapp` on Netlify, at
https://goldenbowlapp.netlify.app, first deployed 3 December 2026.

## Once

1. **Database.** The repo is linked to the owner's Neon project through `.neon` (gitignored)
   and `neon.ts`. On a fresh machine: `npm i -g neon@latest`, `neon login`, then
   `neon env pull`, which writes `DATABASE_URL` (pooled, for the app) and
   `DATABASE_URL_UNPOOLED` (direct, for migrations) into `.env`. `.env` is gitignored and
   holds the production values for your machine only.
2. **Passphrase.** Choose the passphrase you will type on the phone and put it on the
   `APP_PASSPHRASE` line of `.env`. `SESSION_SECRET` and `MCP_TOKEN` are already filled with
   random values; the MCP token is what the Claude connector sends (step 7).
3. **Schema and seed.** From the repo root:

   ```bash
   npm run seed
   ```

   This reads `.env`, applies the migrations in `src/server/db/migrations` and loads
   `fixtures/`. It is safe to run again; recipes upsert by id and pantry items carry a
   `seed:` client id.
4. **Site.** In Netlify, Add new project, Import from an existing project, GitHub, and
   choose this repository. Build settings are read from `netlify.toml`. Deploy.
5. **Environment.** In the site's Environment variables, add `APP_PASSPHRASE`,
   `SESSION_SECRET`, `MCP_TOKEN` and `DATABASE_URL` from `.env` (or run `npx netlify login`,
   `npx netlify link`, then `npx netlify env:import .env`, which also carries the harmless
   `NEON_*` lines). Mark them secret. Trigger a redeploy so the functions pick them up.
6. **Main only.** Project configuration, Build and deploy, Branches and deploy contexts:
   production branch `main`, deploy previews none, branch deploys none.
7. **Connector.** In Claude (web or desktop; the phone then has it too): Settings, Connectors,
   Add custom connector. Name Golden Bowl, URL `https://goldenbowlapp.netlify.app/mcp`,
   Authentication "No sign in", one request header named `x-api-key` whose value is the
   `MCP_TOKEN` from `.env`, nothing else. The dialog will not take "Bearer" as a header name
   and reserves `Authorization` for OAuth, which is why the server accepts both forms. Claude
   Code instead takes `claude mcp add --transport http golden-bowl <url> --header
   "Authorization: Bearer <token>"`. Done on 3 December 2026 (BOWL-12).
8. **In Claude.** One Claude Project named Golden Bowl with the Golden Bowl connector and
   the Instacart connector enabled. Its instructions, pasted as written:

   > Use the Golden Bowl tools for every fact about the pantry, the recipes, the week and the
   > list, and never estimate a quantity the app can compute. Confirm with me before any
   > write, except inside the Sunday plan. When ordering, read the list with
   > shopping_list_get, use each line's name and quantity as written, one product per line,
   > show me the cart, and stop before checkout: I pay. After the cart is built, call
   > shopping_list_mark with status ordered, the line ids and the checkout link. When I say
   > the bags came, call shopping_list_mark with status delivered. I put the bags away in the
   > app.

   The four MCP prompts (Cook tonight, Plan the week, Order the list, Plan and shop for the
   week) are the project's quick starts, the same text the app's handoff words send. Then a
   scheduled task, every Sunday at 08:00, in that project, whose prompt is the "Plan and shop
   for the week" prompt from `/mcp` (prompts/get `plan_and_shop_week`). The app shows what
   the task did on Home when you next open it. Set up by the owner; nothing here is in the
   repo.

## Every change

Commit to `main` and push. Netlify builds and publishes. A schema change also needs
`npm run seed` (which migrates, reading `.env`) run from your machine, since the deploy does
not run migrations. Run it right after the push, while Netlify builds: the old build may
read a column the migration drops, and the new build needs the columns it adds, so the
window is the build time either way.

## Smoke test

- Open the site on the phone, sign in, open a recipe, adjust a pantry item, see the ledger
  row under History.
- `curl -s -X POST https://goldenbowlapp.netlify.app/mcp -H "Authorization: Bearer $MCP_TOKEN" -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`
  lists eighteen tools. The Accept header must name both types or the transport answers
  "Not Acceptable".
