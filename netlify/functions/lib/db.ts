import { neonConfig } from '@neondatabase/serverless'
import { type Db, createDb } from '@server/db/client'

let wsReady: Promise<void> | null = null

/** Netlify runs Node 22 or newer, which has a global WebSocket. Fall back to `ws` otherwise. */
function ensureWebSocket(): Promise<void> {
  wsReady ??= (async () => {
    if (typeof globalThis.WebSocket !== 'undefined') return
    // `ws` is not a dependency yet; it is only needed on a Node without global WebSocket.
    const specifier = 'ws'
    const mod = (await import(/* @vite-ignore */ specifier)) as { default: unknown }
    neonConfig.webSocketConstructor = mod.default as typeof WebSocket
  })()
  return wsReady
}

/**
 * Run `fn` with a database created for this invocation, then end its pool.
 * drizzle's neon-serverless driver exposes the Pool as `$client`.
 */
export async function withDb<T>(url: string, fn: (db: Db) => Promise<T>): Promise<T> {
  await ensureWebSocket()
  const db = createDb(url)
  try {
    return await fn(db)
  } finally {
    const pool = (db as unknown as { $client?: { end?: () => Promise<void> } }).$client
    await pool?.end?.().catch(() => {})
  }
}
