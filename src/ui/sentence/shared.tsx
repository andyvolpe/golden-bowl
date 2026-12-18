/**
 * The sentence UI's shared parts. The interface is a sentence on a field that follows the
 * hour; navigation is words; every pressable word has a 44px target even when the type is small.
 * See docs/DESIGN-SYSTEM.md.
 */
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, FormEvent, ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { promptText } from '@core/index'
import type { Gap, PromptName, Readiness } from '@core/index'
import { claudeLink } from '../lib/claude'
import { useOnline, usePantry, useSessionUnverified, useWaitingCount } from '../data'
import { cx } from '../lib/cx'
import { errorMessage } from '../lib/labels'
import { Icon } from './Icon'
import styles from './sentence.module.css'

/* ---- the field follows the hour ---- */

export type Field = { bg: string; ink: string; ink2: string; ink3: string; accent: string; rule: string }
export const FIELDS: Record<'dawn' | 'day' | 'dusk' | 'night', Field> = {
  dawn: { bg: '#F5F1EA', ink: '#2A2926', ink2: '#6B6861', ink3: '#9A968D', accent: '#7A6A3F', rule: '#DED9CF' },
  day: { bg: '#F2F0E9', ink: '#2B2D2F', ink2: '#5F6264', ink3: '#86898B', accent: '#556647', rule: '#DCD8CD' },
  dusk: { bg: '#EFDFD2', ink: '#3A2C26', ink2: '#7A6259', ink3: '#A58E84', accent: '#B4533A', rule: '#E2CDBE' },
  night: { bg: '#151412', ink: '#ECE5D8', ink2: '#A39B8E', ink3: '#78716A', accent: '#D98C70', rule: '#2B2925' },
}
export const fieldFor = (h: number): Field =>
  h < 5 ? FIELDS.night : h < 10 ? FIELDS.dawn : h < 17 ? FIELDS.day : h < 21 ? FIELDS.dusk : FIELDS.night
export const whenWord = (h: number) => (h < 5 ? 'Tonight' : h < 12 ? 'This morning' : h < 17 ? 'This afternoon' : 'Tonight')

/** The current time, ticking every ten seconds, and the field for it. `?hour=` overrides for a look. */
export function useHour() {
  const [params] = useSearchParams()
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 10_000)
    return () => window.clearInterval(t)
  }, [])
  const hour = params.get('hour') !== null ? Number(params.get('hour')) : now.getHours()
  return { now, hour, field: fieldFor(hour) }
}

export const timeLine = (now: Date) =>
  `${new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(now)}, ${new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(now)}`

/* ---- words for things ---- */

/** What a day or a recipe is short, counted in ingredients so it never reads as servings. */
export const shortFlag = (n: number) => (n === 1 ? '1 ingredient short' : `${n} ingredients short`)

export const gapName = (g: Gap) => (g.itemName ?? g.ingredientName.split(',')[0] ?? g.ingredientName).toLowerCase()
export const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)
export const rlink = (r: { id: string }) => `/recipes/${encodeURIComponent(r.id)}`
export const ilink = (i: { id: string }) => `/pantry/${encodeURIComponent(i.id)}`

/* ---- the page ---- */

/** The whole viewport, tinted for the hour, with a centred reading column. */
export function Layer({ field, children, wide }: { field: Field; children: ReactNode; wide?: boolean }) {
  const style = {
    '--f-bg': field.bg,
    '--f-ink': field.ink,
    '--f-ink2': field.ink2,
    '--f-ink3': field.ink3,
    '--f-accent': field.accent,
    '--f-rule': field.rule,
  } as CSSProperties
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]:not([media])')
    const el = meta ?? Object.assign(document.createElement('meta'), { name: 'theme-color' })
    if (!meta) document.head.appendChild(el)
    el.content = field.bg
    // The toast lives outside the layer, so the field's colours are set on the root too.
    const root = document.documentElement.style
    root.setProperty('--f-bg', field.bg)
    root.setProperty('--f-ink', field.ink)
    root.setProperty('--f-ink3', field.ink3)
    root.setProperty('--f-rule', field.rule)
    root.setProperty('--f-accent', field.accent)
  }, [field])
  // The head draws a rule under itself once the page has scrolled.
  const [scrolled, setScrolled] = useState(false)
  return (
    <div className={styles.layer} style={style} data-scrolled={scrolled || undefined} onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 8)}>
      <div className={cx(styles.column, wide && styles.columnWide)}>{children}</div>
    </div>
  )
}

/** The first line: the time on the left, one quiet word or link on the right. */
export function Head({ now, right }: { now: Date; right?: ReactNode }) {
  return (
    <header className={styles.head}>
      <span className={styles.time}>
        <Icon name="bowl" size={15} />
        {timeLine(now)}
      </span>
      <span className={styles.headRight}>
        <SyncWord />
        {right}
      </span>
    </header>
  )
}

/** Says something only when a change is not saved yet. Silent when everything is. */
function SyncWord() {
  const online = useOnline()
  const waiting = useWaitingCount()
  const { stale } = usePantry()
  const unverified = useSessionUnverified()
  const text =
    waiting > 0 ? `${waiting} ${waiting === 1 ? 'change' : 'changes'} waiting` : !online ? 'Offline' : stale || unverified ? 'Saved copy' : null
  if (!text) return null
  return (
    <span className={styles.sync} role="status">
      {text}
    </span>
  )
}

/** A pressable word. Underlined in the accent, with a 44px target the eye never sees. */
/**
 * A handoff: a real link to the owner's Claude with the request written (ADR 0001: a link,
 * never a call). A link, not a script, so a popup blocker lets it through and a long press on
 * the phone offers the usual choices. The text is also copied, for a client that ignores `q`.
 */
export function Handoff({
  prompt,
  args,
  children,
  className,
}: {
  prompt: PromptName
  args?: Record<string, string | undefined>
  children: ReactNode
  className?: string
}) {
  return (
    <a
      href={claudeLink(prompt, args)}
      target="_blank"
      rel="noopener"
      className={cx(styles.word, className)}
      onClick={() => void navigator.clipboard?.writeText(promptText(prompt, args)).catch(() => {})}
    >
      {children}
    </a>
  )
}

export function Word({
  onClick,
  to,
  children,
  className,
  disabled,
  replace,
}: {
  onClick?: () => void
  to?: string
  children: ReactNode
  className?: string
  disabled?: boolean
  replace?: boolean
}) {
  if (to) {
    return (
      <Link to={to} replace={replace} className={cx(styles.word, className)}>
        {children}
      </Link>
    )
  }
  // A span, not a button: a button is inline-block in every browser, so the punctuation after it
  // could break onto its own line. A span wraps like any other word in the sentence.
  const press = () => {
    if (!disabled) onClick?.()
  }
  return (
    <span
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled || undefined}
      onClick={press}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          press()
        }
      }}
      className={cx(styles.word, disabled && styles.wordOff, className)}
    >
      {children}
    </span>
  )
}

/** A question asked in place: a sentence, then yes and no as words. */
export function Confirm({
  question,
  yes,
  no = 'Cancel',
  onYes,
  onNo,
  busy,
}: {
  question: string
  yes: string
  no?: string
  onYes: () => void
  onNo: () => void
  busy?: boolean
}) {
  return (
    <span className={styles.confirm} role="alertdialog" aria-label={question}>
      {question}{' '}
      <Word onClick={onYes} disabled={busy} className={styles.primary}>
        {yes}
      </Word>
      <span className={styles.dot}> · </span>
      <Word onClick={onNo} disabled={busy}>
        {no}
      </Word>
    </span>
  )
}

/** The text-only foot. A few words, fixed, the current part in ink. Counts only when they matter. */
export function Foot({ parts }: { parts: { id: string; label: string; count?: number }[] }) {
  const [current, setCurrent] = useState(parts[0]?.id ?? '')
  const ids = parts.map((p) => p.id).join(',')
  useEffect(() => {
    const els = ids
      .split(',')
      .map((id) => document.getElementById(id))
      .filter((e): e is HTMLElement => e !== null)
    // The current part is the one filling most of the screen. Read on every scroll, so a long
    // part stays current all the way through it.
    let raf = 0
    const read = () => {
      raf = 0
      const h = window.innerHeight
      let id = els[0]?.id ?? ''
      let best = -1
      for (const e of els) {
        const r = e.getBoundingClientRect()
        const visible = Math.min(r.bottom, h) - Math.max(r.top, 0)
        if (visible > best) {
          best = visible
          id = e.id
        }
      }
      // At the end of the page the last part is current even when a taller one still shows above it.
      const last = els[els.length - 1]
      if (last) {
        const r = last.getBoundingClientRect()
        if (r.top < h * 0.6 && r.bottom <= h + 2) id = last.id
      }
      setCurrent(id)
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read)
    }
    read()
    // The page scrolls inside the layer, not the window: capture catches whichever element it is.
    document.addEventListener('scroll', onScroll, { capture: true, passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      document.removeEventListener('scroll', onScroll, { capture: true })
      window.removeEventListener('resize', onScroll)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [ids])
  return (
    <nav className={styles.foot} aria-label="Parts of the page">
      {parts.map((p) => (
        <a
          key={p.id}
          href={`#${p.id}`}
          className={cx(styles.footWord, current === p.id && styles.footCurrent)}
          onClick={(e) => {
            e.preventDefault()
            document.getElementById(p.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          }}
        >
          {p.label}
          {p.count ? <span className={styles.footCount}> {p.count}</span> : null}
        </a>
      ))}
    </nav>
  )
}

/** Why a recipe is unsure: a line the app cannot check, or one with no pantry item behind it. */
export function unsureWords(s: Readiness): string {
  if (s.unknown[0]) return `Check the ${gapName(s.unknown[0])}.`
  const u = s.untracked.map(gapName)
  if (!u.length) return ''
  const names = list(u)
  return `${names.charAt(0).toUpperCase()}${names.slice(1)} ${u.length === 1 ? 'is' : 'are'} not in the pantry.`
}

/** Scrolls to the part named in the hash once the page has something to scroll to. */
export function useHashScroll(ready: boolean) {
  const done = useRef(false)
  useEffect(() => {
    if (!ready || done.current) return
    const id = window.location.hash.slice(1)
    if (!id) return
    done.current = true
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }))
  }, [ready])
}

export type Suggestion = { key: string; text: string; to: string }

/** One line. You tell it what happened; it answers in a sentence, and offers names as you type. */
export function Tell({
  onTell,
  reply,
  suggest,
  placeholder = 'Search or add',
  label = 'Search or add',
  examples = [],
  initial = '',
  inputRef,
}: {
  onTell: (t: string) => Promise<void>
  reply: ReactNode
  suggest?: (q: string) => Suggestion[]
  placeholder?: string
  label?: string
  examples?: string[]
  initial?: string
  inputRef?: React.RefObject<HTMLInputElement | null>
}) {
  const [text, setText] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const own = useRef<HTMLInputElement>(null)
  const input = inputRef ?? own
  const found = suggest ? suggest(text) : []

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy || !text.trim()) return
    setBusy(true)
    setError(null)
    try {
      await onTell(text)
      setText('')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
      input.current?.focus()
    }
  }

  return (
    <section className={styles.tell}>
      {reply ? (
        <p className={styles.reply} aria-live="polite">
          {reply}
        </p>
      ) : null}
      {error ? (
        <p className={cx(styles.reply, styles.flagWord)} role="alert">
          {error}
        </p>
      ) : null}
      <form onSubmit={submit} className={styles.tellForm}>
        <input
          ref={input}
          className={styles.tellInput}
          aria-label={label}
          placeholder={placeholder}
          value={text}
          onChange={(e) => setText(e.target.value)}
          autoComplete="off"
          enterKeyHint="send"
        />
      </form>
      {found.length || examples.length ? (
        <p className={styles.hints}>
          {found.length ? (
            found.map((f, i) => (
              <span key={f.key}>
                {i > 0 ? <span className={styles.dot}> · </span> : null}
                <Word to={f.to}>{f.text}</Word>
              </span>
            ))
          ) : (
            <>
              <span className={styles.muted}>Try </span>
              {examples.map((h, i) => (
                <span key={h}>
                  {i > 0 ? <span className={styles.dot}> · </span> : null}
                  <Word
                    onClick={() => {
                      setText(h)
                      input.current?.focus()
                    }}
                  >
                    {h}
                  </Word>
                </span>
              ))}
            </>
          )}
        </p>
      ) : null}
    </section>
  )
}

/**
 * A value shown as a word. Press it and it becomes a line to type into; Enter keeps it, Escape
 * lets it go. For the settings of a thing, where a form would be too much.
 */
export function Editable({
  value,
  label,
  onSave,
  inputMode,
  options,
  placeholder,
  startOpen,
  onDraft,
  onClose,
}: {
  value: string
  label: string
  onSave: (next: string) => Promise<void> | void
  inputMode?: 'decimal' | 'numeric' | 'text'
  /** When given, the line is a choice between these words instead of free text. */
  options?: { value: string; text: string }[]
  placeholder?: string
  /** Begin as a line to type into, for a word that was asked for by another word. */
  startOpen?: boolean
  /** Told of every change to the typed text, for suggestions that follow the typing. */
  onDraft?: (text: string) => void
  /** Told when the line closes, kept or not. */
  onClose?: () => void
}) {
  const [open, setOpenState] = useState(!!startOpen)
  const [draft, setDraft] = useState(value)
  const setOpen = (next: boolean) => {
    setOpenState(next)
    if (!next) {
      onClose?.()
      onDraft?.('')
    }
  }
  const [busy, setBusy] = useState(false)
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (open) ref.current?.focus()
  }, [open])

  async function keep(next: string) {
    setBusy(true)
    try {
      await onSave(next)
      setOpen(false)
    } finally {
      setBusy(false)
    }
  }

  if (!open) {
    return (
      <Word
        onClick={() => {
          setDraft(value)
          setOpen(true)
        }}
        className={styles.editWord}
      >
        <span className="sr-only">{label}: </span>
        {value || placeholder || 'not set'}
      </Word>
    )
  }
  if (options) {
    return (
      <span className={styles.choices} role="group" aria-label={label}>
        {options.map((o, i) => (
          <span key={o.value}>
            {i > 0 ? <span className={styles.dot}> · </span> : null}
            <Word onClick={() => void keep(o.value)} disabled={busy} className={cx(o.value === value && styles.chosen)}>
              {o.text}
            </Word>
          </span>
        ))}
        <span className={styles.dot}> · </span>
        <Word onClick={() => setOpen(false)}>cancel</Word>
      </span>
    )
  }
  return (
    <form
      className={styles.editForm}
      onSubmit={(e) => {
        e.preventDefault()
        void keep(draft)
      }}
    >
      <input
        ref={ref}
        className={styles.editInput}
        aria-label={label}
        value={draft}
        inputMode={inputMode}
        placeholder={placeholder}
        autoComplete="off"
        disabled={busy}
        onChange={(e) => {
          setDraft(e.target.value)
          onDraft?.(e.target.value)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault()
            setOpen(false)
          }
        }}
      />
      <Word onClick={() => void keep(draft)} disabled={busy} className={styles.primary}>
        save
      </Word>
      <span className={styles.dot}> · </span>
      <Word onClick={() => setOpen(false)} disabled={busy}>
        cancel
      </Word>
    </form>
  )
}
