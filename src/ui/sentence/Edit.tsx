/**
 * Writing a recipe. The title is the sentence; the ingredients are one line each; the steps
 * are blocks with a blank line between. Plain text, parsed by lib/recipeForm, validated by the
 * server. Nothing is saved until you say keep.
 */
import { useState } from 'react'
import type { ReactNode } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { RecipeCategory, slugify } from '@core/index'
import type { Recipe, RecipeInput } from '@core/index'
import { api } from '../api/client'
import { useResource } from '../data'
import { cx } from '../lib/cx'
import { errorMessage, words } from '../lib/labels'
import { ingredientsToText, mergeEdited, parseIngredients, parseSteps, stepsToText } from '../lib/recipeForm'
import { Editable, Head, Layer, Word, useHour } from './shared'
import styles from './sentence.module.css'

const BLANK: Recipe = {
  id: '',
  title: '',
  subtitle: null,
  category: 'dinner',
  cuisine: null,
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

export function Edit() {
  const { id } = useParams()
  const { now, field } = useHour()
  const existing = useResource(() => (id ? api.recipes.get(id) : Promise.resolve(null)), [id])
  if (id && existing.error) {
    return (
      <Layer field={field}>
        <Head now={now} right={<Word to="/">Home</Word>} />
        <p className={styles.sentence}>Recipe not found.</p>
      </Layer>
    )
  }
  if (id && !existing.data) {
    return (
      <Layer field={field}>
        <Head now={now} right={<Word to="/">Home</Word>} />
      </Layer>
    )
  }
  return <Editor key={id ?? 'new'} recipe={existing.data ?? null} />
}

function Editor({ recipe: original }: { recipe: Recipe | null }) {
  const { now, field } = useHour()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const recipe = original ?? { ...BLANK, title: params.get('title') ?? '' }
  const creating = original === null

  const [title, setTitle] = useState(recipe.title)
  const [subtitle, setSubtitle] = useState(recipe.subtitle ?? '')
  const [category, setCategory] = useState<RecipeCategory>(recipe.category)
  const [cuisine, setCuisine] = useState(recipe.cuisine ?? '')
  const [servings, setServings] = useState(recipe.servings)
  const [timeActive, setTimeActive] = useState(recipe.timeActive ?? '')
  const [timeTotal, setTimeTotal] = useState(recipe.timeTotal ?? '')
  const [tags, setTags] = useState(recipe.tags.join(', '))
  const [notes, setNotes] = useState(recipe.notes ?? '')
  const [ingredients, setIngredients] = useState(() => ingredientsToText(recipe.ingredients))
  const [steps, setSteps] = useState(() => stepsToText(recipe.steps))
  const [reply, setReply] = useState<ReactNode>(null)
  const [busy, setBusy] = useState(false)

  const back = creating ? '/' : `/recipes/${encodeURIComponent(recipe.id)}`

  async function keep() {
    if (busy) return
    if (!title.trim()) return setReply(<>Add a title.</>)
    const parsedIngredients = parseIngredients(ingredients)
    if (parsedIngredients.length === 0) return setReply(<>Write at least one ingredient.</>)
    const parsedSteps = parseSteps(steps)
    if (parsedSteps.length === 0) return setReply(<>Write at least one step.</>)
    const rid = creating ? slugify(title) : recipe.id
    if (!rid) return setReply(<>The title needs a letter or a number in it.</>)
    const merged = mergeEdited(recipe, parsedIngredients, parsedSteps)
    const active = timeActive.trim() || null
    const total = timeTotal.trim() || null
    const { createdAt: _c, updatedAt: _u, ...rest } = recipe
    const input: RecipeInput = {
      ...rest,
      id: rid,
      title: title.trim(),
      subtitle: subtitle.trim() || null,
      category,
      cuisine: cuisine.trim() || null,
      servings,
      timeActive: active,
      timeTotal: total,
      timeLabel: total === null ? active : active && active !== total ? `${total}, ${active} hands on` : total,
      tags: tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      notes: notes.trim() || null,
      ingredients: merged.ingredients,
      steps: merged.steps,
    }
    setBusy(true)
    setReply(null)
    try {
      const result = await api.recipes.save(input)
      if (result.warnings.length) {
        setReply(
          <>
            Saved, with a note: {result.warnings.join('. ')}. <Word to={`/recipes/${encodeURIComponent(result.recipe.id)}`}>Open recipe</Word>.
          </>,
        )
        setBusy(false)
      } else navigate(`/recipes/${encodeURIComponent(result.recipe.id)}`, { replace: true })
    } catch (e) {
      setReply(<>{errorMessage(e)}</>)
      setBusy(false)
    }
  }

  return (
    <Layer field={field}>
      <Head now={now} right={<Word to={back}>Cancel</Word>} />

      <section className={styles.lead}>
        <p className={styles.eyebrow}>{creating ? 'New recipe' : 'Edit recipe'}</p>
        <input
          className={styles.titleInput}
          aria-label="Title"
          placeholder="Title"
          value={title}
          autoFocus={creating}
          autoComplete="off"
          onChange={(e) => setTitle(e.target.value)}
        />
        <p className={styles.facts}>
          <Editable label="Cuisine" value={cuisine} placeholder="any cuisine" onSave={(v) => setCuisine(v)} />
          {' '}
          <Editable label="Category" value={category} options={RecipeCategory.options.map((c) => ({ value: c, text: words(c).toLowerCase() }))} onSave={(v) => setCategory(v as RecipeCategory)} />
          {' for '}
          <Editable label="Servings" value={String(servings)} inputMode="numeric" onSave={(v) => setServings(Math.max(1, Math.round(Number(v)) || servings))} />
          {', '}
          <Editable label="Total time" value={timeTotal} placeholder="total time" onSave={(v) => setTimeTotal(v)} />
          {', '}
          <Editable label="Active time" value={timeActive} placeholder="active time" onSave={(v) => setTimeActive(v)} />
          {tags.trim() ? ' hands on. Tagged ' : ' hands on. '}
          <Editable label="Tags" value={tags} placeholder="Add tags" onSave={(v) => setTags(v)} />
          {'. '}
          <Editable label="Subtitle" value={subtitle} placeholder="Add a subtitle" onSave={(v) => setSubtitle(v)} />
        </p>
        <p className={styles.actions}>
          <Word onClick={() => void keep()} disabled={busy} className={styles.primary}>
            Save
          </Word>
          <span className={styles.sep}> · </span>
          <Word to={back}>Cancel</Word>
        </p>
        {reply ? (
          <p className={cx(styles.reply, styles.replyInline)} role="alert">
            {reply}
          </p>
        ) : null}
      </section>

      <section className={styles.part}>
        <h2 className={styles.caps}>Ingredients</h2>
        <p className={styles.runQuiet}>One a line, amount first: 500 g flour, 3 lemons, 2 cloves garlic (minced). A line starting ## names a group. Add (optional) to mark one.</p>
        <textarea className={styles.area} aria-label="Ingredients" value={ingredients} spellCheck={false} onChange={(e) => setIngredients(e.target.value)} placeholder={'500 g flour\n3 lemons'} />
      </section>

      <section className={styles.part}>
        <h2 className={styles.caps}>Method</h2>
        <p className={styles.runQuiet}>A blank line between steps. A first line starting # is the step's title. A line timer: 25 min puts a clock on it.</p>
        <textarea className={styles.area} aria-label="Method" value={steps} spellCheck onChange={(e) => setSteps(e.target.value)} style={{ minHeight: '14em' }} placeholder={'# Brown the onions\nCook slowly until soft.\ntimer: 25 min'} />
      </section>

      <section className={styles.part}>
        <h2 className={styles.caps}>Notes</h2>
        <textarea className={styles.area} aria-label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} style={{ minHeight: '5em' }} placeholder="Anything worth remembering" />
      </section>
    </Layer>
  )
}
