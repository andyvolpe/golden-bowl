import { useState } from 'react'
import { useNavigate } from 'react-router'
import { api } from '../api/client'
import { clearCookSession, useCookSession, useResource } from '../data'
import { Button } from './Button'
import { Icon } from './Icon'
import { Sheet, Spacer } from './Sheet'
import styles from './ResumeCookSlot.module.css'

/** The resume row for a cook in progress on this device. Renders nothing without one. */
export function ResumeCookSlot() {
  const session = useCookSession()
  if (!session) return null
  return <Resume key={session.recipeId} recipeId={session.recipeId} stepIndex={session.stepIndex} />
}

function Resume({ recipeId, stepIndex }: { recipeId: string; stepIndex: number }) {
  const navigate = useNavigate()
  const recipe = useResource(() => api.recipes.get(recipeId), [recipeId])
  const [confirming, setConfirming] = useState(false)
  const title = recipe.data?.title ?? recipeId
  const total = recipe.data?.steps.length
  const step = total ? Math.min(stepIndex + 1, total) : stepIndex + 1

  return (
    <section className={styles.slot} aria-label="Cook in progress">
      <Icon name="flame" size={18} className={styles.icon} />
      <p className={styles.text}>
        Cooking {title}, step {step}
        {total ? ` of ${total}` : ''}
      </p>
      <div className={styles.actions}>
        <Button size="sm" onClick={() => navigate(`/classic/recipes/${encodeURIComponent(recipeId)}/cook`)}>
          Resume
        </Button>
        <Button size="sm" variant="quiet" onClick={() => setConfirming(true)}>
          Abandon
        </Button>
      </div>
      <Sheet
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Abandon this cook?"
        lede="Nothing is recorded and the timers are cleared."
        foot={
          <>
            <Button variant="quiet" onClick={() => setConfirming(false)}>
              Keep
            </Button>
            <Spacer />
            <Button
              onClick={() => {
                clearCookSession()
                setConfirming(false)
              }}
            >
              Abandon
            </Button>
          </>
        }
      >
        <span />
      </Sheet>
    </section>
  )
}
