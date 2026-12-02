import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { UNAUTHORIZED_EVENT, api } from '../api/client'
import { setSessionUnverified } from '../data/session'

/**
 * Checks the session cookie once on load. Only a real 401 goes to /sign-in, remembering the
 * intended route. A network failure lets the app render from its saved copy and marks the
 * session unverified. Any later 401 from an API call also lands on /sign-in, once.
 */
export function RequireSession({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const redirected = useRef(false)
  const where = useRef(location.pathname + location.search)
  where.current = location.pathname + location.search

  useEffect(() => {
    const toSignIn = () => {
      if (redirected.current) return
      redirected.current = true
      navigate('/sign-in', { replace: true, state: { from: where.current } })
    }
    let live = true
    window.addEventListener(UNAUTHORIZED_EVENT, toSignIn)
    api.session.check().then((result) => {
      if (!live) return
      if (result === 'unauthorized') toSignIn()
      else {
        setSessionUnverified(result === 'unreachable')
        setReady(true)
      }
    })
    return () => {
      live = false
      window.removeEventListener(UNAUTHORIZED_EVENT, toSignIn)
    }
    // One check per page load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return ready ? <>{children}</> : null
}
