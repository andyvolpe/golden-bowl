import { useEffect, useRef } from 'react'
import type { Step } from '@core/index'
import { api } from '../api/client'
import { updateCookSession, useCookSession, useResource } from '../data'
import { chime, useNow } from '../lib/timers'
import { useToast } from './Toast'

/**
 * Mounted once inside the Shell. Watches the stored cook session so a timer that ends while
 * the owner is on another page still chimes and says which step finished.
 */
export function TimerWatcher() {
  const session = useCookSession()
  const toast = useToast()
  const recipeId = session?.recipeId
  const recipe = useResource(() => (recipeId ? api.recipes.get(recipeId) : Promise.resolve(null)), [recipeId])
  const stepsRef = useRef<Step[]>([])
  stepsRef.current = [...(recipe.data?.steps ?? [])].sort((a, b) => a.position - b.position)

  const targets = session?.timerTargets
  const anyRunning = targets ? Object.values(targets).some((t) => t !== null) : false
  const now = useNow(anyRunning)

  // A timer that has reached its target becomes finished: no target, nothing remaining.
  useEffect(() => {
    if (!targets) return
    const due = Object.entries(targets).filter(([, t]) => t !== null && t <= now)
    if (due.length === 0) return
    updateCookSession((s) => {
      const timerTargets = { ...s.timerTargets }
      const timerRemaining = { ...s.timerRemaining }
      for (const [k] of due) {
        timerTargets[k] = null
        timerRemaining[k] = 0
      }
      return { ...s, timerTargets, timerRemaining }
    })
    chime()
    for (const [k] of due) {
      const n = Number(k)
      toast(`Timer done, ${stepsRef.current[n]?.title || `step ${n + 1}`}`, 'clay')
    }
  }, [now, targets, toast])

  return null
}
