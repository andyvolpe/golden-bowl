# Netlify Database (Neon Postgres) with Drizzle, for roughly a hundred rows

The data is small enough for a JSON file or Netlify Blobs. We chose Postgres anyway because it
is zero-config on the deployment platform, Netlify's own guidance is not to use Blobs as a
dynamic store, and the ledger (ADR 0003) wants real transactions and foreign keys. Hosting at
all, rather than a local app, was chosen so the phone works at the grocery store and the Mac
can sleep. See docs/ARCHITECTURE.md, sections 3 and 12.
