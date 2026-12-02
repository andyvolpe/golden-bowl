import { Pool } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-serverless'
import type { PgDatabase } from 'drizzle-orm/pg-core'
import * as schema from './schema'

/**
 * Any drizzle Postgres database over our schema: neon-serverless in production,
 * PGlite in tests. Services only use this type, so both drivers fit.
 */
export type Db = PgDatabase<any, typeof schema>

/**
 * Production client. drizzle's neon-http driver refuses transactions, and every
 * quantity change needs one (invariant 7), so this uses the neon WebSocket Pool,
 * which supports interactive transactions. Create one per function invocation.
 */
export function createDb(url: string): Db {
  return drizzle(new Pool({ connectionString: url }), { schema }) as unknown as Db
}

export { schema }
