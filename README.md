# Golden Bowl

## Run locally without Netlify

```
npm run dev:local
```

Open http://localhost:5173 and sign in with the passphrase `golden`. This starts Vite on 5173
and the REST API and MCP server on 8788 (proxied by Vite), backed by an embedded PGlite
database in `.data/pglite`, seeded from `fixtures/`. Edits persist across restarts.

- Start over with fresh fixtures: `npm run dev:local -- --reset`
- API only: `npm run dev:api`
- MCP: `http://localhost:8788/mcp`, bearer token `dev-token`
- Override `APP_PASSPHRASE`, `SESSION_SECRET`, `MCP_TOKEN`, or `PORT_API` in `.env`.
