import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router'
import { useOnline, usePantry, useSessionUnverified, useWaitingCount } from '../data'
import { cx } from '../lib/cx'
import { Icon, type IconName } from './Icon'
import { TimerWatcher } from './TimerWatcher'
import styles from './Shell.module.css'

const NAV: { to: string; label: string; icon: IconName }[] = [
  { to: '/recipes', label: 'Recipes', icon: 'book' },
  { to: '/pantry', label: 'Pantry', icon: 'jar' },
  { to: '/list', label: 'List', icon: 'list' },
]

/** Dot plus words, only when something is off: no connection, saved copy, or changes waiting. */
function OfflineIndicator() {
  const online = useOnline()
  const waiting = useWaitingCount()
  const { stale } = usePantry()
  const unverified = useSessionUnverified()
  let text = ''
  if (waiting > 0) {
    const n = `${waiting} ${waiting === 1 ? 'change' : 'changes'} waiting`
    text = online ? n : `Offline, ${n}`
  } else if (!online) text = 'Offline'
  else if (stale || unverified) text = 'Showing saved pantry'
  if (!text) return null
  return (
    <span className={cx('t-micro', styles.offline)} role="status">
      <span className={styles.offlineDot} aria-hidden="true" />
      {text}
    </span>
  )
}

/** Top bar with wordmark and nav, a bottom bar on narrow screens, and the page measure. */
export function Shell({ children }: { children: ReactNode }) {
  return (
    <div className={styles.shell}>
      <header className={styles.bar}>
        <div className={styles.barInner}>
          <Link to="/" className={cx('t-display-3', styles.wordmark)}>
            Golden Bowl
          </Link>
          <OfflineIndicator />
          <nav className={styles.nav} aria-label="Main">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                className={({ isActive }) => cx('t-micro', styles.link, isActive && styles.active)}
              >
                <Icon name={n.icon} size={18} className={styles.linkIcon} />
                <span>{n.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main className={styles.main}>{children}</main>
      <TimerWatcher />
    </div>
  )
}
