import { useState } from 'react'
import type { FormEvent } from 'react'
import { RecipeCategory } from '@core/index'
import type { Recipe, RecipeInput } from '@core/index'
import { api } from '../api/client'
import { Button, Field, MicroLabel, Sheet, useToast } from '../components'
import { errorMessage, words } from '../lib/labels'
import { ingredientsToText, mergeEdited, parseIngredients, parseSteps, stepsToText } from '../lib/recipeForm'
import page from './page.module.css'
import styles from './RecipeEditSheet.module.css'

type Props = {
  open: boolean
  recipe: Recipe
  onClose: () => void
  onSaved: (recipe: Recipe) => void
}

export function RecipeEditSheet({ open, recipe, onClose, onSaved }: Props) {
  return (
    <Sheet open={open} onClose={onClose} title="Edit recipe">
      <EditForm recipe={recipe} onClose={onClose} onSaved={onSaved} />
    </Sheet>
  )
}

function EditForm({ recipe, onClose, onSaved }: Omit<Props, 'open'>) {
  const toast = useToast()
  const [title, setTitle] = useState(recipe.title)
  const [subtitle, setSubtitle] = useState(recipe.subtitle ?? '')
  const [category, setCategory] = useState<RecipeCategory>(recipe.category)
  const [servings, setServings] = useState(String(recipe.servings))
  const [timeActive, setTimeActive] = useState(recipe.timeActive ?? '')
  const [timeTotal, setTimeTotal] = useState(recipe.timeTotal ?? '')
  const [tags, setTags] = useState(recipe.tags.join(', '))
  const [ingredients, setIngredients] = useState(() => ingredientsToText(recipe.ingredients))
  const [steps, setSteps] = useState(() => stepsToText(recipe.steps))
  const [error, setError] = useState<string | null>(null)
  const [warnings, setWarnings] = useState<string[]>([])
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    if (saved) {
      onClose()
      return
    }
    const servingsN = Number(servings)
    if (!title.trim()) return setError('A recipe needs a title.')
    if (!Number.isInteger(servingsN) || servingsN < 1) return setError('Servings must be a whole number, 1 or more.')
    const parsedIngredients = parseIngredients(ingredients)
    if (parsedIngredients.length === 0) return setError('Add at least one ingredient.')
    const parsedSteps = parseSteps(steps)
    if (parsedSteps.length === 0) return setError('Add at least one step.')

    const merged = mergeEdited(recipe, parsedIngredients, parsedSteps)
    const active = timeActive.trim() || null
    const total = timeTotal.trim() || null
    const timeLabel =
      total === null ? active : active && active !== total ? `${total}, ${active} hands on` : total
    const { createdAt: _c, updatedAt: _u, ...rest } = recipe
    const input: RecipeInput = {
      ...rest,
      title: title.trim(),
      subtitle: subtitle.trim() || null,
      category,
      servings: servingsN,
      timeActive: active,
      timeTotal: total,
      timeLabel,
      tags: tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      ingredients: merged.ingredients,
      steps: merged.steps,
    }

    setBusy(true)
    setError(null)
    try {
      const result = await api.recipes.save(input)
      onSaved(result.recipe)
      toast('Saved')
      if (result.warnings.length > 0) {
        setWarnings(result.warnings)
        setSaved(true)
        setBusy(false)
      } else {
        onClose()
      }
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className={styles.form}>
      <Field label="Title" autoComplete="off" value={title} onChange={(e) => setTitle(e.target.value)} />
      <Field label="Subtitle" autoComplete="off" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} />
      <div className={styles.two}>
        <Field as="select" label="Category" value={category} onChange={(e) => setCategory(e.target.value as RecipeCategory)}>
          {RecipeCategory.options.map((c) => (
            <option key={c} value={c}>
              {words(c)}
            </option>
          ))}
        </Field>
        <Field label="Servings" inputMode="numeric" autoComplete="off" value={servings} onChange={(e) => setServings(e.target.value)} />
      </div>
      <div className={styles.two}>
        <Field label="Active time" autoComplete="off" value={timeActive} onChange={(e) => setTimeActive(e.target.value)} />
        <Field label="Total time" autoComplete="off" value={timeTotal} onChange={(e) => setTimeTotal(e.target.value)} />
      </div>
      <Field label="Tags" hint="Separated by commas" autoComplete="off" value={tags} onChange={(e) => setTags(e.target.value)} />

      <div className={styles.area}>
        <MicroLabel as="span" id="edit-ingredients-l">
          Ingredients
        </MicroLabel>
        <textarea
          aria-labelledby="edit-ingredients-l"
          aria-describedby="edit-ingredients-h"
          className={`t-body ${styles.textarea}`}
          rows={10}
          spellCheck={false}
          value={ingredients}
          onChange={(e) => setIngredients(e.target.value)}
        />
        <div id="edit-ingredients-h" className={`t-small ${page.meta}`}>
          One per line: amount, unit, name. Add (optional) to mark one. Start a line with ## for a group.
        </div>
      </div>

      <div className={styles.area}>
        <MicroLabel as="span" id="edit-steps-l">
          Steps
        </MicroLabel>
        <textarea
          aria-labelledby="edit-steps-l"
          aria-describedby="edit-steps-h"
          className={`t-body ${styles.textarea}`}
          rows={12}
          value={steps}
          onChange={(e) => setSteps(e.target.value)}
        />
        <div id="edit-steps-h" className={`t-small ${page.meta}`}>
          Separate steps with a blank line. Optional first line # Title, optional line timer: 25 min.
        </div>
      </div>

      {warnings.length > 0 ? (
        <ul className={`t-small ${styles.warnings}`} aria-label="Warnings">
          {warnings.map((w) => (
            <li key={w}>Warning: {w}</li>
          ))}
        </ul>
      ) : null}
      {error ? (
        <p role="alert" className={`t-small ${page.error}`}>
          {error}
        </p>
      ) : null}

      <div className={page.actions} style={{ justifyContent: 'flex-end' }}>
        {saved ? null : (
          <Button variant="quiet" onClick={onClose}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={busy}>
          {saved ? 'Close' : 'Save'}
        </Button>
      </div>
    </form>
  )
}
