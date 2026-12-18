/**
 * Typed fetch wrapper for the REST function. Dependency free; shapes come from
 * `@core/types`. Every call sends the session cookie.
 */
import type {
  AdjustInput,
  Adjustment,
  CookLogEntry,
  Dinner,
  Gap,
  PantryCategory,
  PantryItem,
  PantryItemInput,
  PutAwayBody,
  PutAwayPlan,
  Recipe,
  RecipeCategory,
  RecipeInput,
  RestockLine,
  ShoppingLine,
  ShoppingLineInput,
  WithdrawalPlan,
} from '@core/types'

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly issues?: unknown,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export const newClientId = (): string => crypto.randomUUID()

export type RecipeSummary = Pick<
  Recipe,
  'id' | 'title' | 'subtitle' | 'category' | 'cuisine' | 'servings' | 'timeTotal' | 'timeLabel' | 'tags' | 'origin'
> & {
  /** Gaps at the recipe's own servings, present when the list was asked for readiness. */
  gaps?: Gap[]
}
export type AdjustResult = { item: PantryItem; adjustment: Adjustment; duplicate: boolean }
export type FinishCookInput = {
  recipeId: string
  servings: number
  /** The cook's own id; the server is idempotent on it, so a retry never records twice. */
  clientId: string
  confirmed?: { pantryItemId: string; amount: number; clientId: string }[]
  levelChanges?: { pantryItemId: string; level: 'full' | 'half' | 'low' | 'out'; clientId: string }[]
}
export type FinishCookResult = { cook: CookLogEntry; adjustments: AdjustResult[]; restock: RestockLine[] }
export type PantryAddBody = Omit<PantryItemInput, 'trackingMode' | 'id' | 'archivedAt'> &
  Partial<Pick<PantryItemInput, 'trackingMode' | 'id' | 'archivedAt'>> & { clientId: string }
export type AdjustBody = Omit<AdjustInput, 'pantryItemId' | 'source'>
export type PantryListOptions = {
  category?: PantryCategory
  lowOnly?: boolean
  query?: string
  includeArchived?: boolean
}
export type PantryPatch = Partial<
  Pick<
    PantryItem,
    'name' | 'par' | 'category' | 'location' | 'tags' | 'packageUnit' | 'packageContains' | 'trackingMode'
  >
> & {
  /** The unit to adopt when switching a level item to quantity tracking. */
  unit?: string
  clientId: string
}

function qs(params: Record<string, string | number | boolean | undefined>): string {
  const u = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') u.set(k, String(v))
  const s = u.toString()
  return s ? `?${s}` : ''
}

/** Fired once per page when any call after sign-in comes back 401. RequireSession listens. */
export const UNAUTHORIZED_EVENT = 'gb:unauthorized'

async function raw(method: string, path: string, body?: unknown): Promise<Response> {
  const res = await fetch(`/api/${path}`, {
    method,
    credentials: 'include',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!res.ok) {
    // The session endpoint answers 401 on purpose (a wrong passphrase, a missing cookie).
    if (res.status === 401 && path !== 'session') window.dispatchEvent(new Event(UNAUTHORIZED_EVENT))
    let message = res.statusText || `Request failed (${res.status})`
    let issues: unknown
    try {
      const data = (await res.json()) as { error?: string; issues?: unknown }
      if (data.error) message = data.error
      issues = data.issues
    } catch {
      // Non JSON error body; keep the status text.
    }
    throw new ApiError(res.status, message, issues)
  }
  return res
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  return (await raw(method, path, body)).json() as Promise<T>
}

const id = encodeURIComponent

export const api = {
  session: {
    signIn: (passphrase: string) => call<{ ok: true }>('POST', 'session', { passphrase }),
    signOut: () => call<{ ok: true }>('DELETE', 'session'),
    /**
     * 'ok' when the cookie is valid, 'unauthorized' on a real 401, 'unreachable' for anything
     * else (no network, a server error). Only 'unauthorized' sends the owner to sign-in.
     */
    async check(): Promise<'ok' | 'unauthorized' | 'unreachable'> {
      try {
        await raw('GET', 'session')
        return 'ok'
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return 'unauthorized'
        return 'unreachable'
      }
    },
  },
  recipes: {
    list: (opts: { category?: RecipeCategory; query?: string; readiness?: boolean; cuisine?: string; using?: string; includeCandidates?: boolean } = {}) =>
      call<RecipeSummary[]>(
        'GET',
        `recipes${qs({ ...opts, readiness: opts.readiness ? 1 : undefined, includeCandidates: opts.includeCandidates ? 1 : undefined })}`,
      ),
    get: (recipeId: string) => call<Recipe>('GET', `recipes/${id(recipeId)}`),
    /** The owner's yes on a candidate: it joins the library. */
    keep: (recipeId: string) => call<Recipe>('POST', `recipes/${id(recipeId)}/keep`),
    save: (recipe: RecipeInput) =>
      call<{ recipe: Recipe; warnings: string[] }>('PUT', `recipes/${id(recipe.id)}`, recipe),
    delete: (recipeId: string) => call<{ ok: true }>('DELETE', `recipes/${id(recipeId)}`),
    gaps: (recipeId: string, servings: number) =>
      call<Gap[]>('GET', `recipes/${id(recipeId)}/gaps${qs({ servings })}`),
    plan: (recipeId: string, servings: number) =>
      call<WithdrawalPlan>('GET', `recipes/${id(recipeId)}/plan${qs({ servings })}`),
    async markdown(recipeId: string): Promise<string> {
      return (await raw('GET', `recipes/${id(recipeId)}/markdown`)).text()
    },
  },
  pantry: {
    list: (opts: PantryListOptions = {}) => call<PantryItem[]>('GET', `pantry${qs(opts)}`),
    get: (itemId: string) => call<PantryItem>('GET', `pantry/${id(itemId)}`),
    add: (item: PantryAddBody) => call<AdjustResult>('POST', 'pantry', item),
    update: (itemId: string, patch: PantryPatch) => call<PantryItem>('PATCH', `pantry/${id(itemId)}`, patch),
    archive: (itemId: string) => call<PantryItem>('POST', `pantry/${id(itemId)}/archive`),
    restore: (itemId: string) => call<PantryItem>('POST', `pantry/${id(itemId)}/restore`),
    /** Count or measure the item in another unit from now on; one correction row, par and package cleared. */
    changeUnit: (itemId: string, body: { unit: string; qty: number; clientId: string }) =>
      call<PantryItem>('POST', `pantry/${id(itemId)}/unit`, body),
    history: (itemId: string, limit?: number) =>
      call<Adjustment[]>('GET', `pantry/${id(itemId)}/history${qs({ limit })}`),
    adjust: (itemId: string, body: AdjustBody) =>
      call<AdjustResult>('POST', `pantry/${id(itemId)}/adjust`, body),
  },
  cooks: {
    finish: (input: FinishCookInput) => call<FinishCookResult>('POST', 'cooks/finish', input),
    list: (opts: { since?: string; limit?: number } = {}) => call<CookLogEntry[]>('GET', `cooks${qs(opts)}`),
  },
  shopping: {
    list: (opts: { includeBought?: boolean } = {}) => call<ShoppingLine[]>('GET', `shopping${qs(opts)}`),
    mark: (ids: string[], status: 'ordered' | 'delivered', url?: string) =>
      call<ShoppingLine[]>('POST', 'shopping/mark', { ids, status, ...(url ? { url } : {}) }),
    putAwayPlan: () => call<PutAwayPlan>('GET', 'shopping/put-away'),
    putAway: (body: PutAwayBody) => call<{ adjustments: AdjustResult[]; lines: ShoppingLine[] }>('POST', 'shopping/put-away', body),
    add: (lines: ShoppingLineInput[]) => call<ShoppingLine[]>('POST', 'shopping', { lines }),
    bought: (lineId: string, opts: { restock?: boolean; clientId?: string } = {}) =>
      call<{ line: ShoppingLine; adjustment: AdjustResult | null }>(
        'POST',
        `shopping/${id(lineId)}/bought`,
        opts,
      ),
    clear: (ids?: string[]) => call<{ removed: number }>('POST', 'shopping/clear', { ids }),
  },
  dinners: {
    list: (range: { from: string; to: string }) => call<Dinner[]>('GET', `dinners${qs(range)}`),
    get: (date: string) => call<Dinner>('GET', `dinners/${id(date)}`),
    set: (date: string, body: { recipeId?: string | null; servings?: number | null; note?: string | null }) =>
      call<Dinner>('PUT', `dinners/${id(date)}`, body),
    clear: (date: string) => call<{ ok: true; cleared: boolean }>('DELETE', `dinners/${id(date)}`),
  },
}
