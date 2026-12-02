/** Relative dates. `now` is always a parameter so the output is reproducible. */

const DAY = 24 * 60 * 60 * 1000

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'} ago`
}

/** "today", "yesterday", "3 days ago", "2 weeks ago", "4 months ago". */
export function relativeDay(iso: string, now: Date): string {
  const then = new Date(iso)
  const days = Math.round((startOfDay(now) - startOfDay(then)) / DAY)
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  if (days < 14) return `${days} days ago`
  if (days < 60) return plural(Math.floor(days / 7), 'week')
  return plural(Math.floor(days / 30), 'month')
}

/** "just now", "5 minutes ago", "2 hours ago", then the day wording. */
export function relativeTime(iso: string, now: Date): string {
  const then = new Date(iso)
  const ms = now.getTime() - then.getTime()
  const minutes = Math.floor(ms / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return plural(minutes, 'minute')
  const sameDay = startOfDay(now) === startOfDay(then)
  if (sameDay) return plural(Math.floor(minutes / 60), 'hour')
  return relativeDay(iso, now)
}
