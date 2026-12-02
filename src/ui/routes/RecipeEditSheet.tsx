import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { RecipeCategory, slugify } from '@core/index'
import type { Recipe, RecipeInput } from '@core/index'
import { api } from '../api/client'
import { Button, Field, IconButton, Icon, MicroLabel, Sheet, Spacer, useToast } from '../components'
import { errorMessage, words } from '../lib/labels'
import {
  formatTimer,
  ingredientsToText,
  mergeEdited,
  parseIngredients,
  parseSteps,
  stepsToText,
} from '../lib/recipeForm'
import page from './page.module.css'
import styles from './RecipeEditSheet.module.css'

type Props = {
  open: boolean
  /** The recipe to edit, or null to write a new one. */
  recipe: Recipe | null
  onClose: () => void
  onSaved: (recipe: Recipe) => void
}

const BLANK: Recipe = {
  id: '',
  title: '',
  subtitle: null,
  category: 'dinner',
  servings: 4,
  timeActive: null,
  timeTotal: null,
  timeLabel: null,
  provenance: null,
  source: null,
  tags: [],
  notes: null,
  origin: 'manual',
  ingredients: [],
  steps: [],
}

export function RecipeEditSheet({ open, recipe, onClose, onSaved }: Props) {
  if (!open) return null
  return <EditSheet recipe={recipe} onClose={onClose} onSaved={onSaved} />
}

/** One editable line: an ingredient written as "amount unit name", or a group heading. */
type IngRow = { key: number; group: boolean; text: string }
/** One editable step. The timer is free text such as "25 min". */
type StepRow = { key: number; title: string; body: string; timer: string }

const FORM_ID = 'recipe-edit-form'

function EditSheet({ recipe: existing, onClose, onSaved }: Omit<Props, 'open'>) {
  const recipe = existing ?? BLANK
  const creating = existing === null
  const toast = useToast()
  const keys = useRef(0)
  const nextKey = () => (keys.current += 1)

  const [title, setTitle] = useState(recipe.title)
  const [subtitle, setSubtitle] = useState(recipe.subtitle ?? '')
  const [category, setCategory] = useState<RecipeCategory>(recipe.category)
  const [servings, setServings] = useState(String(recipe.servings))
  const [timeActive, setTimeActive] = useState(recipe.timeActive ?? '')
  const [timeTotal, setTimeTotal] = useState(recipe.timeTotal ?? '')
  const [tags, setTags] = useState(recipe.tags.join(', '))
  const [ingRows, setIngRows] = useState<IngRow[]>(() => {
    const text = ingredientsToText(recipe.ingredients)
    const lines = text ? text.split('\n') : []
    const rows = lines.map((l) =>
      l.startsWith('##') ? { key: nextKey(), group: true, text: l.replace(/^#+\s*/, '') } : { key: nextKey(), group: false, text: l },
    )
    return rows.length > 0 ? rows : [{ key: nextKey(), group: false, text: '' }]
  })
  const [stepRows, setStepRows] = useState<StepRow[]>(() => {
    const text = stepsToText(recipe.steps)
    const blocks = text ? text.split(/\n\s*\n/) : []
    const rows = blocks.map((b) => {
      const s = parseSteps(b)[0]
      return { key: nextKey(), title: s?.title ?? '', body: s?.body ?? '', timer: s?.timerSeconds ? formatTimer(s.timerSeconds) : '' }
    })
    return rows.length > 0 ? rows : [{ key: nextKey(), title: '', body: '', timer: '' }]
  })
  const [error, setError] = useState<string | null>(null)
  const [warnings, setWarnings] = useState<string[]>([])
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  const setIng = (key: number, patch: Partial<IngRow>) =>
    setIngRows((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  const setStep = (key: number, patch: Partial<StepRow>) =>
    setStepRows((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)))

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
    const ingredientText = ingRows.map((r) => (r.group ? `## ${r.text.trim()}` : r.text)).join('\n')
    const parsedIngredients = parseIngredients(ingredientText)
    if (parsedIngredients.length === 0) return setError('Add at least one ingredient.')
    const stepText = stepRows
      .map((r) => {
        const lines: string[] = []
        if (r.title.trim()) lines.push(`# ${r.title.trim()}`)
        lines.push(r.body.replace(/\n\s*\n/g, '\n').trim())
        if (r.timer.trim()) lines.push(`timer: ${r.timer.trim()}`)
        return lines.join('\n')
      })
      .join('\n\n')
    const parsedSteps = parseSteps(stepText)
    if (parsedSteps.length === 0) return setError('Add at least one step.')

    const id = existing ? existing.id : slugify(title)
    if (!id) return setError('The title needs at least one letter or number.')

    const merged = mergeEdited(recipe, parsedIngredients, parsedSteps)
    const active = timeActive.trim() || null
    const total = timeTotal.trim() || null
    const timeLabel =
      total === null ? active : active && active !== total ? `${total}, ${active} hands on` : total
    const { createdAt: _c, updatedAt: _u, ...rest } = recipe
    const input: RecipeInput = {
      ...rest,
      id,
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
    <Sheet
      open
      onClose={onClose}
      title={creating ? 'New recipe' : 'Edit recipe'}
      lede="One line per ingredient, one block per step. Nothing is saved until you press Save."
      foot={
        <>
          {saved ? null : (
            <Button variant="quiet" onClick={onClose}>
              Cancel
            </Button>
          )}
          <Spacer />
          <Button type="submit" form={FORM_ID} disabled={busy}>
            {saved ? 'Close' : 'Save'}
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={submit} className={styles.form}>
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

        <section className={styles.editor} aria-labelledby="edit-ingredients-l">
          <MicroLabel as="h3" id="edit-ingredients-l" className={styles.editorHead}>
            Ingredients
          </MicroLabel>
          <div id="edit-ingredients-h" className={`t-small ${page.meta}`}>
            Amount, unit, name. Add (optional) to mark one.
          </div>
          <ul className={styles.rows}>
            {ingRows.map((r, i) => (
              <li key={r.key} className={styles.editRow}>
                <input
                  className={`t-body ${styles.line} ${r.group ? styles.groupLine : ''}`}
                  aria-label={r.group ? `Group heading ${i + 1}` : `Ingredient ${i + 1}`}
                  aria-describedby="edit-ingredients-h"
                  placeholder={r.group ? 'Group name' : '2 cup flour'}
                  autoComplete="off"
                  spellCheck={false}
                  value={r.text}
                  onChange={(e) => setIng(r.key, { text: e.target.value })}
                />
                <IconButton
                  aria-label={`Remove ${r.group ? 'group' : 'ingredient'} ${i + 1}`}
                  onClick={() => setIngRows((rows) => (rows.length > 1 ? rows.filter((x) => x.key !== r.key) : rows))}
                >
                  <Icon name="trash" />
                </IconButton>
              </li>
            ))}
          </ul>
          <div className={styles.adders}>
            <Button
              variant="quiet"
              size="sm"
              onClick={() => setIngRows((rows) => [...rows, { key: nextKey(), group: false, text: '' }])}
            >
              <Icon name="plus" size={14} />
              Ingredient
            </Button>
            <Button
              variant="quiet"
              size="sm"
              bare
              onClick={() => setIngRows((rows) => [...rows, { key: nextKey(), group: true, text: '' }])}
            >
              <Icon name="plus" size={14} />
              Group
            </Button>
          </div>
        </section>

        <section className={styles.editor} aria-labelledby="edit-steps-l">
          <MicroLabel as="h3" id="edit-steps-l" className={styles.editorHead}>
            Steps
          </MicroLabel>
          <ol className={styles.rows}>
            {stepRows.map((r, i) => (
              <li key={r.key} className={styles.stepRow}>
                <span className={`t-quantity ${styles.num}`} aria-hidden="true">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <div className={styles.stepFields}>
                  <input
                    className={`t-body ${styles.line}`}
                    aria-label={`Step ${i + 1} title`}
                    placeholder="Title"
                    autoComplete="off"
                    value={r.title}
                    onChange={(e) => setStep(r.key, { title: e.target.value })}
                  />
                  <textarea
                    className={`t-body ${styles.textarea}`}
                    aria-label={`Step ${i + 1} instructions`}
                    placeholder="What to do"
                    rows={3}
                    value={r.body}
                    onChange={(e) => setStep(r.key, { body: e.target.value })}
                  />
                  <input
                    className={`t-small ${styles.line} ${styles.timer}`}
                    aria-label={`Step ${i + 1} timer`}
                    placeholder="Timer, such as 25 min"
                    autoComplete="off"
                    value={r.timer}
                    onChange={(e) => setStep(r.key, { timer: e.target.value })}
                  />
                </div>
                <IconButton
                  aria-label={`Remove step ${i + 1}`}
                  onClick={() => setStepRows((rows) => (rows.length > 1 ? rows.filter((x) => x.key !== r.key) : rows))}
                >
                  <Icon name="trash" />
                </IconButton>
              </li>
            ))}
          </ol>
          <div className={styles.adders}>
            <Button
              variant="quiet"
              size="sm"
              onClick={() => setStepRows((rows) => [...rows, { key: nextKey(), title: '', body: '', timer: '' }])}
            >
              <Icon name="plus" size={14} />
              Step
            </Button>
          </div>
        </section>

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
      </form>
    </Sheet>
  )
}
