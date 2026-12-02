import { useState } from 'react'
import { api } from '../api/client'
import { clearCookSession, useCookSession, useResource } from '../data'
import { Button } from './Button'
import { MicroLabel } from './MicroLabel'
import { Row, RowControl, RowLink } from './Row'
import { Sheet } from './Sheet'
import styles from './ResumeCookSlot.module.css'

/** The resume banner for a cook in progress on this device. Renders nothing without one. */
export function ResumeCookSlot() {
  const session = useCookSession()
  if (!session) return null
  return <Resume key={session.recipeId} recipeId={session.recipeId} stepIndex={session.stepIndex} />
}

function Resume({ recipeId, stepIndex }: { recipeId: string; stepIndex: number }) {
  const recipe = useResource(() => api.recipes.get(recipeId), [recipeId])
  const [confirming, setConfirming] = useState(false)
  const title = recipe.data?.title ?? recipeId
  const total = recipe.data?.steps.length
  const step = total ? Math.min(stepIndex + 1, total) : stepIndex + 1

  return (
    <section className={styles.slot} aria-labelledby="resume-h">
      <MicroLabel as="h2" id="resume-h" className={styles.head}>
        Cook in progress
      </MicroLabel>
      <Row className={styles.row}>
        <RowLink to={`/recipes/${encodeURIComponent(recipeId)}/cook`} className="t-body">
          Resume {title}, step {step}
          {total ? ` of ${total}` : ''}
        </RowLink>
        <RowControl>
          <Button variant="quiet" onClick={() => setConfirming(true)}>
            Abandon
          </Button>
        </RowControl>
      </Row>
      <Sheet open={confirming} onClose={() => setConfirming(false)} title="Abandon this cook?">
        <p className={styles.note}>Nothing is recorded and the timers are cleared.</p>
        <div className={styles.actions}>
          <Button variant="quiet" onClick={() => setConfirming(false)}>
            Keep
          </Button>
          <Button
            onClick={() => {
              clearCookSession()
              setConfirming(false)
            }}
          >
            Abandon
          </Button>
        </div>
      </Sheet>
    </section>
  )
}
