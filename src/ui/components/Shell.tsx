import type { ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { useOnline, usePantry, useSessionUnverified, useShoppingCount, useWaitingCount } from '../data'
import { cx } from '../lib/cx'
import { Icon, type IconName } from './Icon'
import { TimerWatcher } from './TimerWatcher'
import styles from './Shell.module.css'

const NAV: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: '/', label: 'Home', icon: 'home', end: true },
  { to: '/recipes', label: 'Recipes', icon: 'book' },
  { to: '/pantry', label: 'Pantry', icon: 'jar' },
  { to: '/list', label: 'List', icon: 'cart' },
]

/** A 6px dot and a word. Says what the app is doing with the owner's changes. Never colour alone. */
function SyncMarker() {
  const online = useOnline()
  const waiting = useWaitingCount()
  const { stale } = usePantry()
  const unverified = useSessionUnverified()
  let text = 'Saved'
  let tone = styles.syncOk
  if (waiting > 0) {
    text = `${waiting} waiting`
    tone = styles.syncWait
  } else if (!online) {
    text = 'Offline'
    tone = styles.syncOff
  } else if (stale || unverified) {
    text = 'Saved copy'
    tone = styles.syncWait
  }
  return (
    <span className={cx(styles.sync, tone)} role="status">
      <i aria-hidden="true" />
      {text}
    </span>
  )
}

/**
 * The chrome. A sticky bar with the wordmark, and the nav: words with 16px icons at the
 * right on desktop, a four-tab bar fixed to the bottom on the phone. Section 8.1.
 */
export function Shell({ children }: { children: ReactNode }) {
  const location = useLocation()
  const listCount = useShoppingCount(location.pathname)
  return (
    <div className={styles.shell}>
      <header className={styles.bar}>
        <div className={styles.barInner}>
          <Link to="/" className={styles.brand}>
            <b>Golden Bowl</b>
            <span className={styles.dotmark} aria-hidden="true" />
          </Link>
          <nav className={styles.nav} aria-label="Sections">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) => cx(styles.link, isActive && styles.active)}
              >
                <Icon name={n.icon} size={16} className={styles.linkIcon} />
                <span className={styles.linkLabel}>{n.label}</span>
                {n.to === '/list' && listCount > 0 ? (
                  <span className={styles.badge} aria-label={`${listCount} to buy`}>
                    {listCount}
                  </span>
                ) : null}
              </NavLink>
            ))}
          </nav>
          <SyncMarker />
        </div>
      </header>
      <main className={cx(styles.main, styles.view)} key={location.pathname}>
        {children}
      </main>
      <TimerWatcher />
    </div>
  )
}
