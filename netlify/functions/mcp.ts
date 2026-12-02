import { neonConfig } from '@neondatabase/serverless'
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { createDb } from '../../src/server/db/client'
import { checkBearer, createServices, type Services } from '../../src/server/services/index'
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

/**
 * Netlify runs Node 22+, where WebSocket is global. Only fall back to `ws` if it
 * is somehow missing. The module name is held in a variable so the bundler does
 * not require it to be installed.
 */
async function ensureWebSocket(): Promise<void> {
  if (typeof globalThis.WebSocket !== 'undefined') return
  const name = 'ws'
  const mod = (await import(/* @vite-ignore */ name)) as { default: typeof WebSocket }
  neonConfig.webSocketConstructor = mod.default
}

export type HandlerDeps = {
  /** Injected in tests. Production builds services from the database per request. */
  services?: Services | (() => Services | Promise<Services>)
  token: string | (() => string)
}

export function createHandler(deps: HandlerDeps) {
  const token = () => (typeof deps.token === 'function' ? deps.token() : deps.token)
  const getServices = async (): Promise<Services> => {
    const s = deps.services
    if (typeof s === 'function') return s()
    if (s) return s
    await ensureWebSocket()
    const url = env().get('NETLIFY_DATABASE_URL')
    if (!url) throw new Error('NETLIFY_DATABASE_URL is not set')
    return createServices(createDb(url))
  }

  return async (req: Request): Promise<Response> => {
    if (!checkBearer(req.headers.get('authorization'), token())) {
      return json({ error: 'unauthorized' }, 401, { 'www-authenticate': 'Bearer' })
    }
    if (req.method !== 'POST') {
      return json({ error: 'method not allowed' }, 405, { allow: 'POST' })
    }

    const server = createMcpServer(await getServices())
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
}

export default async (req: Request): Promise<Response> =>
  createHandler({ token: () => env().get('MCP_TOKEN') ?? '' })(req)
