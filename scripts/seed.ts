/**
 * Seed the Neon database from fixtures/. This is what `npm run seed` runs.
 *
 *   node --env-file=.env --import tsx scripts/seed.ts
 *   NETLIFY_DATABASE_URL=postgres://... npx tsx scripts/seed.ts
 *
 * Runs the Drizzle migrations, then loads the fixtures through the services. Safe to re-run:
 * each pantry item carries the client id `seed:<id>`, and recipes upsert by id.
 * Exits non-zero on any failure, including validation.
 */
import { migrate } from 'drizzle-orm/neon-serverless/migrator'
import { fileURLToPath } from 'node:url'
import { createDb } from '../src/server/db/client'
import { createServices } from '../src/server/services'
import { loadFixtures } from './seed-lib'

async function main() {
  const url = process.env.NETLIFY_DATABASE_URL
  if (!url) {
    throw new Error('NETLIFY_DATABASE_URL is not set. Use: node --env-file=.env --import tsx scripts/seed.ts')
  }
  const db = createDb(url)
  await migrate(db as never, { migrationsFolder: fileURLToPath(new URL('../src/server/db/migrations', import.meta.url)) })
  console.log('Migrations applied')
  await loadFixtures(createServices(db))
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err)
    process.exit(1)
  },
)
