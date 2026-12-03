import type { ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router'
import { useOnline, usePantry, useSessionUnverified, useShoppingCount, useWaitingCount } from '../data'
import { cx } from '../lib/cx'
import { Icon, type IconName } from './Icon'
import { TimerWatcher } from './TimerWatcher'
import styles from './Shell.module.css'

const NAV: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: '/', label: 'Tonight', icon: 'bowl', end: true },
  { to: '/recipes', label: 'Recipes', icon: 'book' },
  { to: '/pantry', label: 'Pantry', icon: 'jar' },
  { to: '/list', label: 'List', icon: 'cart' },
]

function useSyncState(): { text: string; tone: 'ok' | 'wait' | 'off' } {
  const online = useOnline()
  const waiting = useWaitingCount()
  const { stale } = usePantry()
  const unverified = useSessionUnverified()
  if (waiting > 0) return { text: `${waiting} change${waiting === 1 ? '' : 's'} waiting`, tone: 'wait' }
  if (!online) return { text: 'Offline, changes will wait', tone: 'off' }
  if (stale || unverified) return { text: 'Showing the saved copy', tone: 'wait' }
  return { text: 'Saved', tone: 'ok' }
}

/** A dot and a word. In the rail always; on the phone only when something is not saved. */
function SyncMarker({ quietWhenOk }: { quietWhenOk: boolean }) {
  const { text, tone } = useSyncState()
  if (quietWhenOk && tone === 'ok') return null
  return (
    <span className={cx(styles.sync, styles[`sync_${tone}`])} role="status">
      <i aria-hidden="true" />
      {text}
    </span>
  )
}

/**
 * The chrome. A left rail with the wordmark and four labelled links on wide screens, a
 * four tab bar fixed to the bottom on the phone. Pages carry their own titles.
 */
export function Shell({ children }: { children: ReactNode }) {
  const location = useLocation()
  const listCount = useShoppingCount(location.pathname)

  const links = (variant: 'rail' | 'tab') =>
    NAV.map((n) => (
      <NavLink
        key={n.to}
        to={n.to}
        end={n.end}
        className={({ isActive }) => cx(styles.link, variant === 'tab' && styles.tab, isActive && styles.active)}
      >
        <span className={styles.iconWrap}>
          <Icon name={n.icon} size={variant === 'rail' ? 17 : 21} />
          {n.to === '/list' && listCount > 0 ? (
            <span className={cx('t-num', styles.badge)} aria-label={`${listCount} to buy`}>
              {listCount}
            </span>
          ) : null}
        </span>
        <span className={styles.label}>{n.label}</span>
      </NavLink>
    ))

  return (
    <div className={styles.shell}>
      <aside className={styles.rail}>
        <div className={cx('serif', styles.brand)}>
          Golden Bowl
          <span className={styles.dotmark} aria-hidden="true" />
        </div>
        <nav className={styles.railNav} aria-label="Sections">
          {links('rail')}
        </nav>
        <div className={styles.railFoot}>
          <SyncMarker quietWhenOk={false} />
        </div>
      </aside>

      <div className={styles.phoneStatus}>
        <SyncMarker quietWhenOk />
      </div>

      <main className={styles.main} key={location.pathname}>
        {children}
      </main>

      <nav className={styles.tabs} aria-label="Sections">
        {links('tab')}
      </nav>
      <TimerWatcher />
    </div>
  )
}
