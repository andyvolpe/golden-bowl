/**
 * Local API server with no Netlify account: REST at /api, MCP at /mcp, backed by an embedded
 * PGlite database persisted at .data/pglite and seeded from fixtures/.
 *
 *   npm run dev:api            API only, on PORT_API (default 8788)
 *   npm run dev:api -- --reset delete .data/pglite first
 *   npm run dev:local          API plus Vite on 5173
 */
import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { rmSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import * as schema from '../src/server/db/schema'
import type { Db } from '../src/server/db/client'
import { createServices } from '../src/server/services'
import { createHandler as createApi } from '../netlify/functions/api'
import { createHandler as createMcp } from '../netlify/functions/mcp'
import { loadFixtures } from './seed-lib'

try {
  process.loadEnvFile()
} catch {
  // no .env, defaults below
}

const PORT = Number(process.env.PORT_API ?? 8788)
const APP_PASSPHRASE = process.env.APP_PASSPHRASE ?? 'golden'
const SESSION_SECRET = process.env.SESSION_SECRET ?? 'dev-session-secret-not-for-production'
const MCP_TOKEN = process.env.MCP_TOKEN ?? 'dev-token'
const dataDir = fileURLToPath(new URL('../.data/pglite', import.meta.url))

async function main() {
  if (process.argv.includes('--reset')) {
    rmSync(dataDir, { recursive: true, force: true })
    console.log('Reset .data/pglite')
  }
  mkdirSync(dataDir, { recursive: true })
  const client = new PGlite(dataDir)
  const db = drizzle(client, { schema }) as unknown as Db
  await migrate(db as never, {
    migrationsFolder: fileURLToPath(new URL('../src/server/db/migrations', import.meta.url)),
  })
  const services = createServices(db)
  const seeded = await loadFixtures(services)
  console.log('Fixtures loaded', seeded)

  const api = createApi({ services, env: { APP_PASSPHRASE, SESSION_SECRET }, failDelayMs: 0 })
  const mcp = createMcp({ services, token: MCP_TOKEN })

  const toRequest = async (req: IncomingMessage): Promise<Request> => {
    const headers = new Headers()
    for (const [k, v] of Object.entries(req.headers)) {
      if (v === undefined) continue
      if (Array.isArray(v)) v.forEach((x) => headers.append(k, x))
      else headers.set(k, v)
    }
    const method = req.method ?? 'GET'
    const chunks: Buffer[] = []
    for await (const c of req) chunks.push(c as Buffer)
    const body = chunks.length && method !== 'GET' && method !== 'HEAD' ? Buffer.concat(chunks) : undefined
    return new Request(`http://localhost:${PORT}${req.url ?? '/'}`, { method, headers, body })
  }

  const send = async (res: ServerResponse, r: Response) => {
    const headers: Record<string, string | string[]> = {}
    r.headers.forEach((v, k) => {
      if (k !== 'set-cookie') headers[k] = v
    })
    // Plain http on localhost: Safari drops Secure cookies there, so strip the flag.
    const cookies = r.headers.getSetCookie().map((c) => c.replace(/;\s*Secure/i, ''))
    if (cookies.length) headers['set-cookie'] = cookies
    res.writeHead(r.status, headers)
    res.end(Buffer.from(await r.arrayBuffer()))
  }

  const server = createServer(async (req, res) => {
    try {
      const path = (req.url ?? '/').split('?')[0] ?? '/'
      const is = (p: string) => path === p || path.startsWith(p + '/')
      if (is('/api')) return await send(res, await api(await toRequest(req)))
      if (is('/mcp')) return await send(res, await mcp(await toRequest(req)))
      res.writeHead(404, { 'content-type': 'application/json' })
      res.end('{"error":"not found"}')
    } catch (e) {
      console.error(e)
      if (!res.headersSent) res.writeHead(500)
      res.end('{"error":"dev server error"}')
    }
  })

  server.listen(PORT, () => {
    console.log(`API ready on http://localhost:${PORT}`)
    console.log(`Passphrase: ${APP_PASSPHRASE}`)
    console.log(`MCP: http://localhost:${PORT}/mcp (Authorization: Bearer ${MCP_TOKEN})`)
  })

  const stop = async () => {
    server.close()
    await client.close().catch(() => {})
    process.exit(0)
  }
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
