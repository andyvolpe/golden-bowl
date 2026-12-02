/**
 * Seed an in-memory PGlite database from fixtures/, so the seed can be exercised without a
 * real database.
 *
 *   npx tsx scripts/seed-pglite.ts
 *
 * Runs the migrations, loads the fixtures twice to prove the seed is idempotent, and exits
 * non-zero on any failure.
 */
import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { fileURLToPath } from 'node:url'
import * as schema from '../src/server/db/schema'
import type { Db } from '../src/server/db/client'
import { createServices } from '../src/server/services'
import { loadFixtures } from './seed-lib'

async function main() {
  const client = new PGlite()
  const db = drizzle(client, { schema }) as unknown as Db
  await migrate(db as never, { migrationsFolder: fileURLToPath(new URL('../src/server/db/migrations', import.meta.url)) })
  const services = createServices(db)
  console.log('First run')
  const first = await loadFixtures(services)
  console.log('Second run (idempotency)')
  const second = await loadFixtures(services)
  if (first.items !== second.items || first.recipes !== second.recipes) {
    throw new Error('Seed is not idempotent')
  }
  await client.close()
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err)
    process.exit(1)
  },
)
