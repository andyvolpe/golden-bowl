import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import * as schema from '../db/schema'
import type { Db } from '../db/client'
import { createServices } from '../services'

export async function makeTestServices() {
  const client = new PGlite()
  const db = drizzle(client, { schema }) as unknown as Db
  await migrate(db as never, { migrationsFolder: new URL('../db/migrations', import.meta.url).pathname })
  return { db, services: createServices(db), close: () => client.close() }
}

let n = 0
export const cid = () => `test-${++n}`

export const flour = {
  id: 'flour',
  name: 'Flour',
  qty: 1000,
  unit: 'g',
  par: 200,
  category: 'baking' as const,
  location: 'pantry' as const,
  tags: [],
  trackingMode: 'quantity' as const,
  packageUnit: 'bag',
  packageContains: 2270,
  archivedAt: null,
}
