/**
 * Typed fetch wrapper for the REST function. Dependency free; shapes come from
 * `@core/types`. Every call sends the session cookie.
 */
import type {
  AdjustInput,
  Adjustment,
  CookLogEntry,
  Gap,
  PantryCategory,
  PantryItem,
  PantryItemInput,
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
  'id' | 'title' | 'subtitle' | 'category' | 'servings' | 'timeTotal' | 'timeLabel' | 'tags' | 'origin'
>
export type AdjustResult = { item: PantryItem; adjustment: Adjustment; duplicate: boolean }
export type FinishCookInput = {
  recipeId: string
  servings: number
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
>

function qs(params: Record<string, string | number | boolean | undefined>): string {
  const u = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') u.set(k, String(v))
  const s = u.toString()
  return s ? `?${s}` : ''
}

async function raw(method: string, path: string, body?: unknown): Promise<Response> {
  const res = await fetch(`/api/${path}`, {
    method,
    credentials: 'include',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!res.ok) {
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
    /** True when the cookie is valid; false on 401. Other failures throw. */
    async check(): Promise<boolean> {
      try {
        await raw('GET', 'session')
        return true
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return false
        throw e
      }
    },
  },
  recipes: {
    list: (opts: { category?: RecipeCategory; query?: string } = {}) =>
      call<RecipeSummary[]>('GET', `recipes${qs(opts)}`),
    get: (recipeId: string) => call<Recipe>('GET', `recipes/${id(recipeId)}`),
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
    /** The server answers 501 until the pantry service gains an update function. */
    update: (itemId: string, patch: PantryPatch) => call<PantryItem>('PATCH', `pantry/${id(itemId)}`, patch),
    archive: (itemId: string) => call<PantryItem>('POST', `pantry/${id(itemId)}/archive`),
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
    list: (opts: { includeDone?: boolean } = {}) => call<ShoppingLine[]>('GET', `shopping${qs(opts)}`),
    add: (lines: ShoppingLineInput[]) => call<ShoppingLine[]>('POST', 'shopping', { lines }),
    bought: (lineId: string, opts: { restock?: boolean; clientId?: string } = {}) =>
      call<{ line: ShoppingLine; adjustment: AdjustResult | null }>(
        'POST',
        `shopping/${id(lineId)}/bought`,
        opts,
      ),
    clear: (ids?: string[]) => call<{ removed: number }>('POST', 'shopping/clear', { ids }),
  },
}
