/**
 * The grammar of what a cook says to the box: one sentence in, one structured intent out.
 * Pure: no I/O, no Date.now(). Names are returned as typed (not singularised); the caller matches them.
 */
import { unitOf } from './match'
import { isCount } from './units'

/** "one" to "twelve" as numbers, for sentences like "two bags of rice". */
export const AMOUNT_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
}

export type Portion = 'all' | 'most' | 'half' | 'some'
export type AddLevel = 'full' | 'half' | 'low'

export type Say =
  | { kind: 'cooked'; query: string }
  | { kind: 'low' }
  | { kind: 'dinner' }
  | { kind: 'used'; name: string; qty: number | null; unit: string; portion: Portion | null; error?: string }
  | { kind: 'out'; name: string }
  | { kind: 'have'; name: string; qty: number; unit: string; error?: string }
  | { kind: 'remove'; name: string }
  | { kind: 'howmuch'; name: string }
  | { kind: 'list'; name: string; qty: number | null; unit: string; error?: string }
  | { kind: 'add'; name: string; qty: number; unit: string; level: AddLevel | null; error?: string }
  | { kind: 'lookup'; query: string }

const NUM = String.raw`\d+(?:\.\d+)?|${Object.keys(AMOUNT_WORDS).join('|')}`
const ART = String.raw`${NUM}|an?`

/** A name with its leading the/some/my (and a stray "of") dropped and the edges trimmed. */
function cleanName(s: string, extra = ''): string {
  const lead = new RegExp(String.raw`^(?:(?:the|some|my${extra})\s+|of\s+)+`, 'i')
  return s.trim().replace(lead, '').replace(/\s*\?+$/, '').trim()
}

const qtyOf = (tok: string): number => {
  const w = AMOUNT_WORDS[tok.toLowerCase()]
  if (w !== undefined) return w
  return /^an?$/i.test(tok) ? 1 : Number(tok)
}

type Amount = { qty: number; unit: string; name: string }

/** "3 lemons", "500 g flour", "a bag of spinach", "two cans of tomatoes": the leading amount, or null when there is none. */
function amountAndName(rest: string, allowArticle = true): Amount | null {
  const m = new RegExp(String.raw`^(${allowArticle ? ART : NUM})\s+(.+)$`, 'i').exec(rest.trim())
  if (!m) return null
  const body = m[2]!.trim()
  const [first = '', ...others] = body.split(/\s+/)
  const tail = others.join(' ')
  const unit = tail ? unitOf(first) : null
  const name = cleanName(unit === null ? body : tail)
  if (!name) return null
  return { qty: qtyOf(m[1]!), unit: unit ?? '', name }
}

/** Countable things are whole: 3 lemons, never 2.5. */
function wholeError(qty: number | null, unit: string, name: string): { error?: string } {
  if (qty !== null && !Number.isInteger(qty) && isCount(unit)) return { error: `Whole numbers for ${unit || name}` }
  return {}
}

// One regex per line, each with a sentence it matches.
const COOKED = /^(?:cooked|made)\s+(?:the\s+)?(.+)$/i // made the paprikash
const LOW = /^(?:what(?:'?s|\s+is)\s+(?:running\s+)?low|low)$/i // what's running low
const DINNER = /^(?:what\s+can\s+i\s+(?:make|cook)(?:\s+tonight)?|what(?:'?s|\s+is)\s+for\s+dinner|what\s+should\s+i\s+cook(?:\s+tonight)?|dinner)$/i // what can I make tonight
const USED_PORTION = /^used\s+(all|most|half|some)\s+(?:of\s+)?(.+)$/i // used most of the butter
const USED_BIT = /^used\s+a\s+(?:little\s+bit|little|bit|touch|splash|dash)\s+(?:of\s+)?(.+)$/i // used a splash of cream
const USED_AMOUNT = /^(?:used|ate)\s+(.+)$/i // used 2 lemons, used the garlic, ate the leftovers
const FINISHED = /^finished\s+(?:off\s+)?(.+)$/i // finished the milk
const OUT_OF = /^out\s+of\s+(.+)$/i // out of lemons
const NO_MORE = /^no\s+more\s+(.+)$/i // no more eggs
const NO_LEFT = /^no\s+(.+?)\s+left$/i // no eggs left
const GONE = /^(.+?)\s+(?:(?:is|are)\s+)?(?:all\s+)?gone$/i // the milk is all gone
const REMOVE = /^(?:remove|delete|drop|don'?t\s+keep|do\s+not\s+keep|stop\s+tracking)\s+(.+?)(?:\s+from\s+(?:the\s+|my\s+)?pantry)?$/i // remove chicken nuggets from the pantry
const LIST_TO = /^(?:add|put)\s+(.+?)\s+(?:to|on)\s+(?:the\s+|my\s+)?(?:shopping\s+)?list$/i // add 2 lemons to the list
const LIST_VERB = /^(?:(?:i|we)\s+)?(?:need|buy|list)\s+(.+)$/i // need 2 lemons
const LIST_FOR = /^(.+?)\s+for\s+(?:the\s+|my\s+)?(?:shopping\s+)?list$/i // paprika for the list
const HAVE_VERB = /^(?:i\s+have|i\s+got|i've\s+got|have|there\s+(?:are|is))\s+(.+)$/i // I have 9 carrots, there are 3 eggs
const HAVE_LEFT = /^(.+?)\s+left$/i // 9 carrots left
const HAVE_SET = new RegExp(String.raw`^set\s+(.+?)\s+to\s+(${NUM})(?:\s+(\S+))?$`, 'i') // set paprika to 3 jars
const HAVE_IS = new RegExp(String.raw`^(.+?)\s+is\s+(${NUM})(?:\s+(\S+))?$`, 'i') // paprika is 3 jars
const HOW_MUCH = /^how\s+(?:much|many)\s+(.+)$/i // how many eggs do I have
const HOW_TAIL = /\s+(?:do\s+(?:i|we)\s+have|have\s+(?:i|we)\s+got|is\s+there|are\s+there|left)$/i // ... do I have
const HAVE_ANY = /^(?:do\s+(?:i|we)\s+have|have\s+(?:i|we)\s+got)\s+(?:any\s+)?(.+)$/i // do I have any lemons
const ANY = /^any\s+(.+)$/i // any lemons?
const HALF_A_DOZEN = /^half\s+a\s+dozen\s+(?:of\s+)?(.+)$/i // half a dozen eggs
const HALF_A = /^half\s+an?\s+(.+)$/i // half a bottle of white wine vinegar
const FULL = /^(?:a|an|one)\s+(?:full|new|fresh)\s+(.+)$/i // a full jar of paprika, a new jar of paprika
const A_BIT = /^a\s+(?:little\s+bit\s+of|little\s+bit|bit\s+of|little|touch\s+of)\s+(.+)$/i // a little paprika
const QUESTION_WORD = /^(?:what|how|why|when|where|who|which|can|could|should|would|is|are|do|does|did|will)\b/i // a question, not an item

const lookup = (text: string): Say => ({ kind: 'lookup', query: text.trim() })

/** Parse "N [unit] X" for the sentence kinds that carry an amount; the amount is optional when `optional`. */
function amountOr(rest: string, optional: true): Amount | { qty: null; unit: ''; name: string }
function amountOr(rest: string, optional: false): Amount | null
function amountOr(rest: string, optional: boolean): Amount | { qty: null; unit: ''; name: string } | null {
  const a = amountAndName(rest)
  if (a) return a
  const name = cleanName(rest)
  return optional && name ? { qty: null, unit: '', name } : null
}

function listSay(rest: string): Say | null {
  const a = amountOr(rest, true)
  if (!a.name) return null
  return { kind: 'list', ...a, ...wholeError(a.qty, a.unit, a.name) }
}

function haveSay(rest: string): Say | null {
  const a = amountAndName(rest)
  return a ? { kind: 'have', ...a, ...wholeError(a.qty, a.unit, a.name) } : null
}

/** What a cook said, as one structured intent. Anything unrecognised is a lookup of the raw text. */
export function parseSay(text: string): Say {
  const raw = text.trim()
  const t = raw.replace(/[‘’]/g, "'").replace(/\s+/g, ' ').replace(/\.+$/, '').trim()
  let m: RegExpExecArray | null
  if (!t) return lookup(raw)
  // "-2 lemons" is used 2 lemons; "+2 lemons" is 2 lemons. The sign is how the item page says it.
  if ((m = /^[-−–]\s*(\d.*)$/.exec(t))) return parseSay(`used ${m[1]}`)
  if ((m = /^\+\s*(\d.*)$/.exec(t))) return parseSay(m[1]!)
  const asked = t.endsWith('?')
  const b = t.replace(/\s*\?+$/, '').trim()

  if (LOW.test(b)) return { kind: 'low' }
  if (DINNER.test(b)) return { kind: 'dinner' }

  if ((m = HOW_MUCH.exec(b))) {
    const name = cleanName(m[1]!.replace(HOW_TAIL, ''))
    if (name) return { kind: 'howmuch', name }
  }
  if ((m = HAVE_ANY.exec(b))) {
    const name = cleanName(m[1]!.replace(/^any\s+/i, ''))
    if (name) return { kind: 'howmuch', name }
  }
  if (asked && (m = ANY.exec(b))) {
    const name = cleanName(m[1]!)
    if (name) return { kind: 'howmuch', name }
  }

  if (!asked) {
    if ((m = COOKED.exec(b))) return { kind: 'cooked', query: cleanName(m[1]!) }

    if ((m = USED_PORTION.exec(b))) {
      const name = cleanName(m[2]!, '|an?')
      if (name) return { kind: 'used', name, qty: null, unit: '', portion: m[1]!.toLowerCase() as Portion }
    }
    if ((m = USED_BIT.exec(b))) {
      const name = cleanName(m[1]!)
      if (name) return { kind: 'used', name, qty: null, unit: '', portion: 'some' }
    }
    if ((m = FINISHED.exec(b))) {
      const name = cleanName(m[1]!)
      if (name) return { kind: 'used', name, qty: null, unit: '', portion: 'all' }
    }
    if ((m = USED_AMOUNT.exec(b))) {
      const a = amountAndName(m[1]!)
      if (a) return { kind: 'used', ...a, portion: null, ...wholeError(a.qty, a.unit, a.name) }
      const name = cleanName(m[1]!)
      if (name) return { kind: 'used', name, qty: null, unit: '', portion: null }
    }

    for (const re of [OUT_OF, NO_MORE, NO_LEFT, GONE]) {
      if ((m = re.exec(b))) {
        const name = cleanName(m[1]!)
        if (name) return { kind: 'out', name }
      }
    }
    if ((m = REMOVE.exec(b))) {
      const name = cleanName(m[1]!)
      if (name) return { kind: 'remove', name }
    }

    for (const re of [LIST_TO, LIST_VERB, LIST_FOR]) {
      if ((m = re.exec(b))) {
        const s = listSay(m[1]!)
        if (s) return s
      }
    }

    if ((m = HAVE_VERB.exec(b))) {
      const s = haveSay(m[1]!)
      if (s) return s
    }
    if ((m = HAVE_LEFT.exec(b))) {
      const s = haveSay(m[1]!)
      if (s) return s
    }
    for (const re of [HAVE_SET, HAVE_IS]) {
      if ((m = re.exec(b))) {
        const name = cleanName(m[1]!)
        const unit = m[3] === undefined ? '' : unitOf(m[3])
        if (name && unit !== null) {
          const qty = qtyOf(m[2]!)
          return { kind: 'have', name, qty, unit, ...wholeError(qty, unit, name) }
        }
      }
    }

    const add = addSay(b)
    if (add) return add
  }

  if (asked && !QUESTION_WORD.test(b) && b.split(' ').length <= 5) {
    const name = cleanName(b)
    if (name) return { kind: 'howmuch', name }
  }
  return lookup(raw)
}

/** A plain amount and name with no verb. */
function addSay(b: string): Say | null {
  const withLevel = (a: Amount | null, level: AddLevel | null): Say | null =>
    a ? { kind: 'add', ...a, level, ...wholeError(a.qty, a.unit, a.name) } : null
  let m: RegExpExecArray | null
  if ((m = HALF_A_DOZEN.exec(b))) {
    const name = cleanName(m[1]!)
    return name ? { kind: 'add', name, qty: 6, unit: '', level: null } : null
  }
  if ((m = HALF_A.exec(b))) return withLevel(amountAndName(`a ${m[1]}`), 'half')
  if ((m = FULL.exec(b))) return withLevel(amountAndName(`a ${m[1]}`), 'full')
  if ((m = A_BIT.exec(b))) {
    const name = cleanName(m[1]!)
    return name ? { kind: 'add', name, qty: 1, unit: '', level: 'low' } : null
  }
  return withLevel(amountAndName(b), null)
}
