import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { checkBearer, createServices, type Services } from '../../src/server/services/index'
import { withDb } from './lib/db'
import { lookup } from './lib/env'
import { createMcpServer } from './mcp-server'

type Env = { get(key: string): string | undefined }
const env = (): Env => {
  const n = (globalThis as { Netlify?: { env?: Env } }).Netlify?.env
  return { get: (k) => n?.get(k) ?? process.env[k] }
}

const json = (body: unknown, status: number, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  })

export type HandlerDeps = {
  /** Injected in tests. Production builds services from the database per request. */
  services?: Services | (() => Services | Promise<Services>)
  /** Production: build services for one request and end the pool afterwards. */
  withServices?: <T>(run: (services: Services) => Promise<T>) => Promise<T>
  token: string | (() => string)
}

export function createHandler(deps: HandlerDeps) {
  const token = () => (typeof deps.token === 'function' ? deps.token() : deps.token)
  return async (req: Request): Promise<Response> => {
    // Method first: a GET or DELETE is 405 whether or not it carries a bearer.
    if (req.method !== 'POST') {
      return json({ error: 'method not allowed' }, 405, { allow: 'POST' })
    }
    if (!checkBearer(req.headers.get('authorization'), token())) {
      return json({ error: 'unauthorized' }, 401, { 'www-authenticate': 'Bearer' })
    }

    const run = async (services: Services): Promise<Response> => {
      const server = createMcpServer(services)
      const transport = new WebStandardStreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
        enableJsonResponse: true,
      })
      try {
        await server.connect(transport)
        return await transport.handleRequest(req)
      } finally {
        // Responses are plain JSON and already built, so closing here is safe.
        await server.close().catch(() => {})
      }
    }
    const s = deps.services
    if (typeof s === 'function') return run(await s())
    if (s) return run(s)
    if (deps.withServices) return deps.withServices(run)
    const url = lookup('DATABASE_URL')
    if (!url) throw new Error('DATABASE_URL is not set')
    return withDb(url, (db) => run(createServices(db)))
  }
}

export default async (req: Request): Promise<Response> =>
  createHandler({ token: () => env().get('MCP_TOKEN') ?? '' })(req)
