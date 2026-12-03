/**
 * What Claude did since the owner last looked. Pure: the sentence is built from dinners and
 * shopping lines whose source is mcp and whose change is after the last visit.
 */
import type { Dinner, ShoppingLine } from '@core/index'

const KEY = 'gb.lastVisit'

/** The previous visit's time, then records now as this visit. Null on the first visit. */
export function takeLastVisit(): string | null {
  const prev = localStorage.getItem(KEY)
  localStorage.setItem(KEY, new Date().toISOString())
  return prev
}

const after = (at: string | undefined, since: string) => !!at && at > since

const joinList = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)

export function traceSentence(
  dinners: Dinner[],
  lines: ShoppingLine[],
  since: string | null,
  dayWord: (date: string) => string,
): string | null {
  if (!since) return null
  const kinds: string[] = []
  const set = dinners.filter((d) => d.source === 'mcp' && after(d.updatedAt, since))
  // "Tonight" and "Tomorrow" read better mid sentence in lower case; a weekday keeps its capital.
  const day = (date: string) => dayWord(date).replace(/^(Tonight|Tomorrow)$/, (w) => w.toLowerCase())
  if (set.length) kinds.push(`set ${joinList(set.map((d) => day(d.date)))}`)
  const mcpLines = lines.filter((l) => l.source === 'mcp' && after(l.updatedAt, since))
  const added = mcpLines.filter((l) => l.status === 'open')
  if (added.length) kinds.push(`added ${added.length} ${added.length === 1 ? 'line' : 'lines'} to the list`)
  const ordered = mcpLines.filter((l) => l.status === 'ordered')
  if (ordered.length) kinds.push(`built a cart of ${ordered.length}`)
  const delivered = mcpLines.filter((l) => l.status === 'delivered')
  if (delivered.length) kinds.push('marked the order delivered')
  if (!kinds.length) return null
  return `Claude ${joinList(kinds.slice(0, 3))}.`
}
