# Netlify Database (Neon Postgres) with Drizzle, for roughly a hundred rows

The data is small enough for a JSON file or Netlify Blobs. We chose Postgres anyway because it
is zero-config on the deployment platform, Netlify's own guidance is not to use Blobs as a
dynamic store, and the ledger (ADR 0003) wants real transactions and foreign keys. Hosting at
all, rather than a local app, was chosen so the phone works at the grocery store and the Mac
can sleep. See docs/ARCHITECTURE.md, sections 3 and 12.

## Amendment, 2 December 2026: Neon directly, not through Netlify

When the first deploy came (BOWL-11), Netlify had discontinued the Neon extension this ADR
leaned on (`netlify db init` no longer creates databases), and its replacement, Netlify
Database, runs on credit-based plans only, bills compute, reads a different variable
(`NETLIFY_DB_URL`) and applies migrations from its own folder on deploy.

The decision stands on the thing that mattered: Postgres with real transactions, hosted, for
a hundred rows. What changes is who hands us the connection string. The owner's own
Neon project is linked to the repo with the Neon CLI (`neon init`, `.neon`, `neon.ts`),
which writes the pooled `DATABASE_URL` for the app and `DATABASE_URL_UNPOOLED` for
migrations; the same two go into Netlify by hand. The driver
(`@neondatabase/serverless` Pool over WebSocket), the Drizzle migrations in
`src/server/db/migrations`, and the seed script are unchanged. Migrations are applied from
the owner's machine with `npm run seed`, not by the deploy, which is acceptable for one user
and one deployment. Revisit if Netlify Database becomes free on this plan, or if a second
environment ever appears.
