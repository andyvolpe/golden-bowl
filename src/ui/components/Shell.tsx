import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router'
import { cx } from '../lib/cx'
import { Icon, type IconName } from './Icon'
import styles from './Shell.module.css'

const NAV: { to: string; label: string; icon: IconName }[] = [
  { to: '/recipes', label: 'Recipes', icon: 'book' },
  { to: '/pantry', label: 'Pantry', icon: 'jar' },
  { to: '/list', label: 'List', icon: 'list' },
]

/** Top bar with wordmark and nav, a bottom bar on narrow screens, and the page measure. */
export function Shell({ children }: { children: ReactNode }) {
  return (
    <div className={styles.shell}>
      <header className={styles.bar}>
        <div className={styles.barInner}>
          <Link to="/" className={cx('t-display-3', styles.wordmark)}>
            Golden Bowl
          </Link>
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
    </div>
  )
}
