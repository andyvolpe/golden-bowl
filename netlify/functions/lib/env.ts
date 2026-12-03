import type {} from '@netlify/functions'

export type Env = {
  APP_PASSPHRASE: string
  SESSION_SECRET: string
  MCP_TOKEN: string
  /** The pooled Neon connection string, as `neon env pull` writes it. */
  DATABASE_URL: string
}
export type EnvName = keyof Env

const ALL: EnvName[] = ['APP_PASSPHRASE', 'SESSION_SECRET', 'MCP_TOKEN', 'DATABASE_URL']

/** Older deployments set the database under Netlify's extension name; read it as a fallback. */
const ALIASES: Partial<Record<EnvName, string[]>> = { DATABASE_URL: ['NETLIFY_DATABASE_URL'] }

function lookupOne(name: string): string | undefined {
  const fromNetlify = typeof Netlify !== 'undefined' ? Netlify.env.get(name) : undefined
  return fromNetlify ?? process.env[name]
}

export function lookup(name: EnvName): string | undefined {
  for (const n of [name, ...(ALIASES[name] ?? [])]) {
    const v = lookupOne(n)
    if (v) return v
  }
  return undefined
}

/**
 * Read the named variables from `Netlify.env` when present, else `process.env`.
 * Throws naming the first missing variable. Pass only the names a function needs,
 * so the REST function does not demand the MCP token.
 */
export function readEnv<K extends EnvName>(names: readonly K[] = ALL as unknown as K[]): Pick<Env, K> {
  const out = {} as Pick<Env, K>
  for (const name of names) {
    const v = lookup(name)
    if (!v) throw new Error(`Missing environment variable: ${name}`)
    out[name] = v
  }
  return out
}
