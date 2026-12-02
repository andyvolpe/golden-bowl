import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { api } from '../api/client'

/**
 * Checks the session cookie once on load. On false, redirects to /sign-in and remembers the
 * intended route in location state. Renders nothing until the check answers.
 */
export function RequireSession({ children }: { children: ReactNode }) {
  const [state, setState] = useState<'checking' | 'ok' | 'error'>('checking')
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    let live = true
    api.session
      .check()
      .then((ok) => {
        if (!live) return
        if (ok) setState('ok')
        else navigate('/sign-in', { replace: true, state: { from: location.pathname + location.search } })
      })
      .catch(() => live && setState('error'))
    return () => {
      live = false
    }
    // One check per page load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (state === 'ok') return <>{children}</>
  if (state === 'error') return <p className="t-small" style={{ padding: 'var(--s-5)' }}>Could not reach the server. Reload to try again.</p>
  return null
}
