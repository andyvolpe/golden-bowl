# Golden Bowl: design system

Direction: **a kitchen ledger on warm paper.** Nordic restraint in the structure,
Magnolia warmth in the temperature, and the whole thing built around one
question: *what can I cook tonight?*

Research behind this: `reports/Nordic Magnolia app UI direction.md`. Read it
once. This document is the part of it that became rules.

---

## 1. What the interface is for

The owner opens the app in three situations, in this order of frequency:

1. **Early evening, deciding.** Is there a dinner I can make without a trip?
2. **Mid-cook, hands dirty.** What is the next step, and what goes in it?
3. **After shopping or cooking, settling up.** Correct the pantry, clear the list.

Every screen serves one of these. The first tab answers the first question
before the owner scrolls. Cook mode answers the second at arm's length. The
pantry and the list are the ledger, and they look like one.

### The governing rule

> The data is the design. Type carries the hierarchy, rules carry the structure,
> colour says one thing at a time.

**The test:** take away every colour and the app still works and still looks
finished. Take away every rule and the type alone still groups correctly. If a
box, a shadow or a tint is doing a job that a rule or a weight could do, use the
rule or the weight.

### Banned

Photographs of food. Cards as a default container. Drop shadows for depth
(the sheet has one, nothing else does). Gradients. Textures. Emoji in the
interface. More than one accent. Script or "rustic" display faces. Dashes in copy.
Any radius between 4px and a full pill. Status by colour alone.

---

## 2. Tokens

The source of truth is `src/ui/tokens.css`. The values are repeated here so a
reviewer can check a screen against the doc without opening the file.

### 2.1 Paper and ink, light

| Token | Value | Use |
| --- | --- | --- |
| `--paper` | `#F2F0E9` | the page |
| `--paper-sunk` | `#E9E6DD` | a recessed panel: the Tonight panel, a hover, a selected row |
| `--paper-raised` | `#F9F8F4` | inputs, the sheet, menus |
| `--rule` | `#DCD8CD` | every hairline |
| `--rule-strong` | `#C6C1B3` | input borders, section heads, the chip border |
| `--ink` | `#2B2D2F` | titles, names, primary text |
| `--ink-2` | `#5F6264` | secondary text, meta lines |
| `--ink-3` | `#8E9193` | captions, placeholders, disabled |

Warm off whites from the Magnolia Home paint ramp, soft near black for ink.
Never `#FFF`, never `#000`.

### 2.2 The one accent, and the status colours

| Token | Value | Use |
| --- | --- | --- |
| `--moss` | `#556647` | the primary button, the active rail icon, the cook progress, the list badge |
| `--moss-ink` | `#3F4D34` | the primary button pressed |
| `--moss-soft` | `#E2E6D8` | the resume panel, a selected check |
| `--fine` | `#556647` | status: in stock, all here |
| `--low` | `#8F6A1E` | status: low, short |
| `--out` | `#9A4A36` | status: out, error, destructive |
| `--*-soft` | | the pill background for each |

Moss is spent on the primary action and the live thing only. If a screen has
two moss elements that are not the same action, one of them is wrong.

### 2.3 Dark

The dark theme is the same ledger at night, not an inversion. Paper goes to
`#1A1A18`, ink to `#EBE9E2`, and every status colour lifts so the dot reads on
dark paper. Values are in the `prefers-color-scheme: dark` block in
`tokens.css`. No component may set a colour outside the token set, so dark
mode never needs a per-component override.

### 2.4 Type

Two faces. **Fraunces** (variable, `SOFT 20`, `WONK 0`) for anything that
names a thing or sets the scene. **Inter** (variable, tabular figures on) for
everything that is read for information.

| Class | Face | Size | Use |
| --- | --- | --- | --- |
| `.t-date` | Fraunces 450 | clamp 30 to 40px | the date on Tonight |
| `.t-h1` | Fraunces 450 | clamp 30 to 40px | page titles, recipe titles |
| `.t-h2` | Fraunces 450 | clamp 22 to 26px | the sheet title, empty state titles, the suggested dish |
| `.t-name` | Fraunces 500 | 19px | a recipe name in a row |
| `.t-lede` | Fraunces 400 | 17px | the line under a title, the subtitle |
| `.t-body` | Inter | 16px | step bodies, notes |
| `.t-small` | Inter | 13.5px | meta lines, captions, the status word |
| `.t-caps` | Inter 600 | 11px, +0.08em, uppercase | section heads, field labels, eyebrows |
| `.t-num` | Inter tnum | inherits | every quantity, count, timer |

Pantry item names and ingredient lines are Inter at 15 to 16px, weight 500.
They are ledger entries, not titles. Recipe names are Fraunces because they are
the thing you choose.

Cook mode sets its own sizes (section 6).

### 2.5 Space, line, form

Spacing scale `--s-1` to `--s-9`: 4, 8, 12, 16, 24, 32, 48, 72, 112.
Gutter 20px on the phone, 40px from 900px. Content column 720px, reading column
640px. Radius 4px on buttons, inputs and panels. Pill radius on chips and the
list badge. Rules are 1px `--rule`, and a rule is the only separator.

Motion: 140ms for state, 220ms for a view or a sheet, one ease
(`cubic-bezier(.2,.8,.2,1)`). Honour `prefers-reduced-motion`.

---

## 3. Chrome

**Wide (900px and up).** A 220px left rail: the wordmark with its moss dot, four
links (Tonight, Recipes, Pantry, List) with a 17px icon and a word, the sync
marker at the foot. The active link is ink with a moss icon. Content sits in a
720px column with 40px gutters.

**Phone.** A fixed bottom tab bar, four tabs, 21px icon over a 10.5px word. The
list tab carries a moss badge with the open count. A one line status strip
above the content appears only when something is not saved.

Pages carry their own titles. There is no top bar.

---

## 4. Tonight

The first tab and the reason the app exists. Top to bottom:

1. **Eyebrow and date.** `TONIGHT` in caps, then the weekday and date in
   `.t-date`. Not a greeting.
2. **The panel**, on `--paper-sunk`. If a cook is in progress it is the
   **resume panel** on `--moss-soft`: recipe, step n of m, the soonest timer,
   Resume, and Abandon behind a confirm. Otherwise it is the **tonight panel**:
   the planned dish, or the best suggestion if none is planned, with its meta
   line, a sufficiency line and Start cooking.
3. **Ready to cook**, or **Closest to ready** when nothing is fully ready. Recipe
   rows ranked by readiness then by how short they are. A link to all recipes.
4. **Running low.** The low and out pantry rows, each with a cart button.

The sufficiency line is the whole product in one sentence and is computed by
`readiness()` in core, never in the UI:

- all here: `Everything on hand`
- short: `Short 3, chicken, sour cream and more`
- unknown: `Can't tell, paprika needs a look`

Planning a dish for tonight is a local choice (`gb.tonight`), not a server
write. It is a note to self, not a ledger entry.

---

## 5. Rows and the status marker

A row is the unit of every list. It is a grid on a hairline, never a card.

**Recipe row.** Name in `.t-name`, meta line under it in `.t-small` `--ink-2`
(`Dinner · 3 hr 45 min · Serves 10`), the readiness marker right aligned. The
whole row is a link.

**Pantry row.** Name, status marker, tabular quantity, stepper. On the phone the
status drops under the name and only shows when the item is low or out.

**List row.** A 20px custom checkbox, name with an optional note, tabular
quantity, remove. A pantry linked line shows a three second **restock choice**
after it is checked: Add 1 package to pantry.

**Ingredient row.** A 64px amount column, name and note, status marker.

**The status marker** is a 6px dot and a word, always both, never one.

| Status | Dot | Word |
| --- | --- | --- |
| have, all here | `--fine` | `In stock`, `All here` |
| low, short | `--low` | `Low`, `Short 3` |
| out | `--out` | `Out` |
| unknown | `--ink-3` | `Can't tell` |

A `Pill` is a filled version for history rows and reasons. It too carries its
word.

---

## 6. Cook mode

A different design problem: one hand, bad light, a metre away. It takes the
whole screen over the chrome.

- A 36px top strip: recipe name, servings, close.
- A segmented moss progress line, one segment per step.
- `STEP 3 OF 10` in caps, the step title in Fraunces at clamp 28 to 38px, the
  body in Inter at clamp 19 to 23px with 1.5 line height.
- A timer block when the step has one: the clock in tabular figures at clamp 40
  to 56px, Start, Pause, Reset. Timers store a target timestamp.
- **For this step**: the ingredients used in this step, on hairlines.
- A foot with Back, `3 / 10`, and Next step as the only large primary button.

Cook mode holds a Screen Wake Lock. The last step's Next becomes **Finish**,
which opens the withdrawal sheet.

---

## 7. Sheets, menus, forms

One sheet component. On the phone it rises from the bottom with the only shadow
in the system. From 720px it is a 600px panel centred on a scrim. Title in
`.t-h2`, a lede, the form, a foot with Cancel on the left and the one primary
action on the right.

The recipe's overflow menu is a sheet of plain rows with an icon and a word, a
hint line where the action has a consequence, and the destructive row in
`--out` at the bottom.

Fields: a caps label above a 42px input on `--paper-raised` with a
`--rule-strong` border. Focus is an ink border, no glow. 16px text on touch
screens so the phone does not zoom.

The **withdrawal sheet** is the one place the app asks for confirmation. Every
line is checked by default when in stock, unchecked when out, with the amount
editable, capped at stock, and level tracked items left alone.

---

## 8. Buttons, chips, controls

| Variant | Look | Use |
| --- | --- | --- |
| primary | moss fill, paper text | the one thing to do on this screen |
| quiet | paper raised, rule border | secondary actions |
| bare | no border, underlined on hover | tertiary, inline, in a row |

Sizes sm 32px, md 40px, lg 48px. `block` fills the width. The `IconButton` is a
36px square quiet button. Touch targets are 44px on coarse pointers even when
the visual is smaller.

Chips are pills: rule border, ink fill when selected, an optional count in
`--ink-3`. The stepper is two 32px quiet buttons joined, with the quantity
between them in `.t-num`.

---

## 9. Copy

Short, declarative, in the owner's voice. The app says what it knows:
`77 items, 22 running low.` It never cheers and never apologises. Sentence case
everywhere except `.t-caps`. Commas, colons and periods, never a dash. Numbers
are figures. Units follow core: grams for anything baked, whole counts for
anything countable.

Empty states are a `.t-h2` sentence, one line of help, and at most one button.

---

## 10. Checklist for a new screen

- [ ] Which of the three situations in section 1 does it serve?
- [ ] One moss element, and it is the primary action.
- [ ] Every status has a dot and a word.
- [ ] Every number is `.t-num`.
- [ ] No colour outside `tokens.css`. Check it in dark.
- [ ] Rows on rules, no cards.
- [ ] Phone at 375px and wide at 1200px both checked.
- [ ] Copy has no dashes.
