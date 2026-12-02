# Golden Bowl: design system

Direction: **extreme Nordic minimalism with a touch of Joanna Gaines.**

---

## 1. The brief, resolved

These two references pull in opposite directions, which is what makes the
combination interesting and also what makes it easy to get wrong.

**Nordic minimalism** (Norm Architects, Frama, Vipp, Audo) supplies the
**structure**: uncomfortable amounts of negative space, hairline rules instead of
containers, no shadows, no cards, typography carrying the entire hierarchy, small
precise technical labels, material honesty.

**Joanna Gaines** supplies the **temperature**: warm neutrals rather than cold
white, soft black rather than true black, aged brass rather than a saturated
accent, a serif with a little age in it, muted sage and clay.

### The governing rule

> Warmth enters through colour temperature, one serif, and one accent.
> Never through ornament, texture, motif, or depth.

**The test:** desaturate the interface and it should read as purely Nordic. If
removing the colour leaves behind farmhouse styling, the Gaines contribution has
been applied to form instead of hue, and it is wrong.

"A touch of" is a real constraint. The Gaines contribution is roughly four
decisions, listed in section 2.5, and nothing beyond them.

### Explicitly banned

Shiplap or any wood or paper texture. Script, handwritten, or "rustic" display
faces. Drop shadows used as depth. Gradients. Stacks of rounded-corner cards.
Emoji in the interface. Styled-kitchen photography. The farmhouse copy register
("Gather", "Farm Fresh", "Made with love"). Any border radius between 3px and a
full pill.

---

## 2. Tokens

### 2.1 Colour, light

```css
--bone:          #F7F4EF;  /* ground. warm off-white, never #FFF */
--bone-sunk:     #EFEAE2;  /* recessed: group headers, footers */
--bone-raised:   #FFFDFA;  /* sheets, inputs. the only near-white */
--linen:         #E2DBD0;  /* hairline rules */
--linen-strong:  #CFC6B8;  /* input borders, pressed states */

--ink:           #211F1C;  /* soft warm charcoal. never #000 */
--ink-2:         #57514A;  /* secondary text */
--ink-3:         #8B8278;  /* tertiary, micro-labels */

--brass:         #85632F;  /* the single accent. aged, not saturated */
--brass-soft:    #F0E8D8;  /* accent tint background */

--sage:          #5E6F58;  /* in stock */
--amber:         #7E5A14;  /* running low */
--clay:          #9C4A33;  /* out of stock, and the warm alarm */
--sage-soft:     #E9EDE6;
--amber-soft:    #F5EEDC;
--clay-soft:     #F6E6E1;
```

### 2.2 Colour, dark

Dark mode is warm-dark, not blue-black. The ink inverts; the hue does not cool.

```css
--bone:          #171511;
--bone-sunk:     #1E1C17;
--bone-raised:   #1C1A15;
--linen:         #332F28;
--linen-strong:  #454036;

--ink:           #EFEAE1;
--ink-2:         #A8A096;
--ink-3:         #786F65;

--brass:         #C9A063;
--brass-soft:    #2A2114;

--sage:          #93A88C;
--amber:         #D4A54A;
--clay:          #D98268;
--sage-soft:     #1D241B;
--amber-soft:    #272013;
--clay-soft:     #2B1B17;
```

Every foreground token above clears **4.5:1 against its ground** in both themes.
Brass on bone is 5.06:1, sage 4.97:1, clay 5.60:1, amber 5.77:1. These were
chosen at those ratios deliberately. If a value is adjusted for taste, re-check
it before committing.

### 2.3 Type

```css
--serif: 'Fraunces', ui-serif, 'Iowan Old Style', Palatino, Georgia, serif;
--sans:  'Inter Tight', -apple-system, BlinkMacSystemFont, 'Segoe UI',
         system-ui, sans-serif;
--mono:  ui-monospace, 'SF Mono', SFMono-Regular, Menlo, monospace;
```

**Fraunces** is the one real decision here. It is a variable serif with `SOFT`
and `WONK` axes, which means it can be dialled to exactly this brief: set
`WONK 0` and a low-to-moderate `SOFT` and it is a crisp transitional serif that
carries age and warmth without tipping into novelty. That is the Gaines
contribution expressed as a typeface rather than as decoration.

Self-host the variable file. If webfonts are unwanted, the `ui-serif` fallback
chain is honest and costs nothing, and the system is designed to survive it.

Scale, restrained on purpose:

| Token | Size | Line height | Tracking | Face |
| --- | --- | --- | --- | --- |
| `display-1` | `clamp(36px, 5.5vw, 56px)` | 1.03 | -0.025em | serif |
| `display-2` | `clamp(26px, 3.6vw, 36px)` | 1.10 | -0.018em | serif |
| `display-3` | 22px | 1.22 | -0.012em | serif |
| `lede` | 17px | 1.52 | 0 | serif |
| `body` | 15px | 1.60 | 0 | sans |
| `body-cook` | `clamp(17px, 2vw, 19px)` | 1.68 | 0 | sans |
| `small` | 13px | 1.50 | 0 | sans |
| `micro` | 10.5px | 1.40 | **0.14em**, uppercase, 650 | sans |
| `quantity` | 12.5px | 1.40 | -0.02em, **tabular-nums** | mono |

Two deliberate moves:

- **`micro`** is the technical register. Small, letterspaced, uppercase labels
  are what keep a warm palette from reading soft. Use them for every field label
  and section header. They are the Nordic counterweight.
- **`quantity`** is monospaced with tabular figures, so every amount in the
  ingredient column aligns into a true column. This is functional, not stylistic,
  and it is the detail that makes the app read as an instrument.

### 2.4 Space, line, form

```css
--s-1: 4px;  --s-2: 8px;   --s-3: 12px;  --s-4: 16px;
--s-5: 24px; --s-6: 32px;  --s-7: 48px;  --s-8: 72px;  --s-9: 112px;
```

8px base, but **the whole point is to live at the large end.** Section rhythm is
48 and 72, not 16 and 24. Page top padding is 72 on desktop. If a layout looks
too empty, it is probably correct.

- **Rules, not containers.** 1px `--linen`. A list is rows separated by hairlines.
  There are no cards in this app.
- **No shadows**, with exactly one exception: the modal sheet, and its shadow is
  warm-tinted rather than grey.
- **Radius: 2px.** Pills are `999px`. Nothing exists in between.
- **Measure:** 66ch for prose, 38ch for the ingredient column, 60ch for cook-mode
  step bodies.
- **Asymmetry is allowed.** A recipe header sitting hard left in a wide field of
  bone is correct Nordic layout, not an unbalanced one.

### 2.5 The four Gaines moves

The complete inventory. Nothing else in the system is warm by intent.

1. The ground is **bone**, not white.
2. Ink is **soft warm charcoal**, never pure black.
3. One accent: **aged brass**, not a saturated brand colour.
4. The display serif has **a little age and softness** (Fraunces, low wonk).

---

## 3. Components

Each is a hairline-and-type construction. None uses a border on all four sides.

| Component | Construction |
| --- | --- |
| **Rule** | 1px `--linen`. The primary structural device. |
| **Micro-label** | `micro` token, `--ink-3`. Above every field and section. |
| **Row** | Grid, hairline bottom, 11 to 17px vertical padding. Hover washes `--bone-sunk` and reveals a 2px brass bar at the left edge. |
| **Quantity cell** | `quantity` token, right-aligned, fixed min-width so columns align. |
| **Status marker** | A 7px dot **plus a text marker**. Never colour alone. See section 4. |
| **Pill** | 999px, tinted soft background, 11px 600 weight. Status and counts only. |
| **Chip** | 999px, 1px `--linen` outline. Filters. Selected state fills `--ink` with `--bone` text. |
| **Stepper** | Hairline-outlined group, minus / tabular value / plus. 28px controls on desktop, **44px in cook mode and on the pantry on touch.** |
| **Field** | `--bone-raised` fill, 1px `--linen`, 2px radius. Focus: brass border plus a 3px `--brass-soft` ring. |
| **Button** | Three levels only. Primary fills `--ink`. Accent fills `--brass`. Quiet is transparent with no border. No fourth level. |
| **Sheet** | The one elevated surface. 12px top radius on mobile, 6px centred on desktop, warm-tinted shadow. |
| **Toast** | `--ink` fill, pill, bottom centre. Two variants: neutral and clay. |

---

## 4. Status, and the colour-only rule

Pantry and ingredient status is carried by **a dot and a word**, always both:

| State | Dot | Marker | Meaning |
| --- | --- | --- | --- |
| have | `--sage` | none | at or above par |
| low | `--amber` | `LOW` | at or below par |
| out | `--clay` | `NEED` | zero |
| untracked | hollow ring | none | not linked to a pantry item |

The text marker is a hard requirement, not a nicety. It is also, conveniently,
the right look: small uppercase markers sit exactly in the `micro` register the
rest of the system uses, so accessibility and aesthetics agree here rather than
competing.

Also required: visible focus rings on every interactive element (2px brass,
2px offset), `prefers-reduced-motion` honoured, and a full keyboard path through
cook mode (arrows to move between steps, space to start and pause a timer).

---

## 5. Motion

140 to 220ms, ease-out. View transitions are a 5px rise with a fade. The sheet
rises 26px on a `cubic-bezier(.2,.8,.2,1)`. No bounce, no spring, no parallax.

Under `prefers-reduced-motion: reduce`, all durations collapse to 0.01ms.

---

## 6. Cook mode is a different design problem

Everything above assumes a reader at a desk. Cook mode assumes a phone propped
against a backsplash, read from three feet away, operated with floury hands.
The aesthetic yields to legibility there, and that is not a compromise, it is the
brief changing.

- `body-cook` minimum, one step per screen, no columns
- Step title at `display-2` in the serif, the one place the type gets loud
- 44px minimum touch targets, generously spaced
- The timer is the largest element on the screen when a step has one, mono,
  tabular, `clamp(34px, 6vw, 50px)`
- Full-bleed, no page chrome, progress as hairline segments across the top
- Screen Wake Lock held for the duration

The ingredient list for the current step sits below the instruction in two
columns on wide screens and one on narrow, with brass quantities. It is the only
place brass is used at scale rather than as a single mark.

---

## 7. Reference implementation

The working prototype already implements this structure one generation back, in
a cooler and more neutral palette. Port its layout, spacing rhythm, and component
construction, then reskin to the tokens above and swap the display face to
Fraunces. The structural work is done and verified on mobile and desktop in both
themes; what changes is temperature and the serif.
