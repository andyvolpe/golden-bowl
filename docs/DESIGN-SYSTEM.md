# Golden Bowl: design system

Direction: **the interface is a sentence.** The app knows the time, knows the house, and
says what it knows in one line. Everything you can do is a word in that line. There is no
chrome: no bars, no tabs, no glyphs, no cards, no buttons with boxes around them. The one
picture the page allows is a small line drawing of a kitchen thing beside a heading
(section 7a), and it is never something you press.

The earlier system, a kitchen ledger on warm paper, is kept as a backup at `/classic`
and documented at the end of this file. Nothing links to it.

---

## 1. What the interface is for

The owner opens the app in three situations:

1. **Early evening, deciding.** Is there a dinner I can make without a trip?
2. **Mid-cook, hands dirty.** What is the next step, and how long is left?
3. **Settling up.** I bought things, I used things, the house should know.

The first page answers the first with its first sentence. Cook mode answers the second
with one step at a time and a clock as large as the page allows. The tell line and the
pressable words answer the third without a form.

### The governing rule

> If it can be said, say it. If it can be a word, make it a word. Use the plain word.

**The test:** read the page aloud. It should sound like a person who runs the kitchen
telling you how things stand. A label that would not be spoken ("Status: Low") is wrong;
"Running low" is right. A control that would not be spoken (a stepper, a toggle, a chip
row) is wrong; "used 1 clove · added 1 clove · all gone" is right.

**Action words are the ordinary ones.** Home, Pantry, Recipes, List, Resume, Save, Cancel,
Add to list, Delete, Archive, Finish, Confirm, Skip. Never a coined phrase ("tell the
house", "pick it up", "the book") where a plain word exists. The sentence can have a
voice; the controls cannot.

### Banned

Interface glyphs (hamburgers, gears, chevrons, plus signs, magnifiers, anything that stands
in for a word or marks a control). Boxes around buttons. Cards. Tab bars and rails. Shadows.
Photographs. Badges. Filled pills. Emoji. Any colour that is not the field's own ink or
accent. Status by colour alone (a flagged word always carries its reason: "garlic 0 cloves,
out"). Dashes in copy. The line drawings of 7a are not glyphs: they sit beside a word and
never replace one.

---

## 2. The field

The page has no theme; it has a time of day. Four fields, picked by the hour, applied as
CSS variables on the page layer. The transition between them is 600ms.

| Field | Hours | Background | Ink | Accent |
| --- | --- | --- | --- | --- |
| dawn | 5 to 9 | `#F5F1EA` | `#2A2926` | `#7A6A3F` ochre |
| day | 10 to 16 | `#F2F0E9` | `#2B2D2F` | `#556647` moss |
| dusk | 17 to 20 | `#EFDFD2` | `#3A2C26` | `#B4533A` clay |
| night | 21 to 4 | `#151412` | `#ECE5D8` | `#D98C70` ember |

Each field also carries `ink2` (secondary), `ink3` (quiet) and `rule` (the one hairline).
Source: `FIELDS` in `src/ui/sentence/shared.tsx`. Components use only the six variables
`--f-bg`, `--f-ink`, `--f-ink2`, `--f-ink3`, `--f-accent`, `--f-rule`. There is no dark
mode; night is a field like the others. `?hour=22` on any page previews a field.

The accent is spent on one thing: words you can press. Nothing else is coloured.

---

## 3. Type

Two faces, as before. **Fraunces** (variable, `SOFT 60`, `opsz 72`, weight 300 to 500)
for the sentence and anything spoken. **Inter** for anything read as a list.

| Role | Face | Size | Where |
| --- | --- | --- | --- |
| the sentence | Fraunces 300, `em` at 400 | clamp 34 to 64px, line 1.08 | the first line of every page, a step's heading, a thing's name |
| actions | Fraunces 400 | clamp 20 to 28px | the line of words under the sentence |
| aside, facts | Fraunces 400 | clamp 17 to 21px | the second sentence, the settings of a thing |
| the clock | Fraunces 300 tabular | clamp 56 to 112px | cook mode |
| the tell line | Fraunces 300 | clamp 20 to 26px | the input |
| prose | Inter 400 | 15.5px, line 2.1 | the list, the house, the book, ingredients |
| caps | Inter 500 | 12px, +0.14em, uppercase | the time, part headings, eyebrows |
| hints | Inter | 14px | suggestions and examples under the tell line |

The sentence names the thing in `em` (ink, weight 400) and says the rest in `ink2`
(weight 300). That contrast is the whole hierarchy.

---

## 4. Words you can press

`Word` in `shared.tsx`. A span (or a link) underlined in the accent, with a 44px hit
target drawn by an invisible `::before`. It wraps like any other word in a sentence, so
punctuation after it stays attached. The primary action on a page is the same word at
weight 500, first in its line. Words in a line are separated by ` · `.

A word that is a question in place is `Confirm`: the question, then yes and no as words.
There are no modal dialogs.

A value you can change is `Editable`: shown as a word in ink; pressed, it becomes a short
underlined input with `save · cancel`, or a run of choices when the value is one of a
few.

---

## 5. The tell line

One input per page, `Tell` in `shared.tsx`, placeholder "Search or add". A hairline under
it, nothing else. The app parses what you type; it never guesses. The grammar is `parseSay`
in `core/say.ts`, pure and tested; Home acts on what it returns:

- `3 lemons`, `500 g flour`, `a bag of spinach`, `a dozen eggs`, `two jars of honey`: adds to
  the matching pantry item, or makes a new one. `5 onions` finds Yellow onions, `3 carrots`
  finds Carrots and not Baby carrots, `parmesan` finds Parmigiano Reggiano, `chicken thighs`
  finds the bone-in thighs (`matchItem` in `core/match.ts`: exact name, the other number,
  the one item whose name ends with the words, the one item holding the words in a row, with
  an alias table and a tie rule: the plain one wins, so `butter` is Unsalted butter). `1 kg`
  typed against grams adds 1000 g; a new item typed in kg or lb is kept in grams.
- A new item lands in its aisle from its name (`aisleFor` in `core/aisle.ts`: chicken is
  meat in the fridge, spinach is produce, oil and vinegar are condiments, paprika is a spice)
  and is tracked the way that aisle is: `half a bottle of white wine vinegar` makes a
  level tracked bottle at half. The reply names the aisle and offers the item's page.
- `5 onions` for an item still held in grams answers "Yellow onions, held in grams. Count one
  by one instead, 5 on hand." The word is one correction row, par and package cleared.
- `6 carrots` when Carrots was removed brings it back with that count: "Back in the pantry:
  6 carrots." Removed items are matched only after the live ones.
- `used 2 lemons`, `used all the garlic`, `used half the butter`, `used most of the rice`,
  `finished the milk`, `-2 lemons`: takes it off. `out of lemons`, `no more eggs`, `the milk
  is gone`: sets it to nothing. A level item goes to out, half or low.
- `I have 9 carrots`, `9 carrots left`, `set paprika to 2 jars`: sets the count.
- `how much paprika`, `how many eggs do I have`, `any lemons?`, `paprika?`: the amount.
- `remove chicken nuggets`: takes it out of the pantry, with Undo.
- `add paprika to the list`, `need lemons`, `buy 2 lemons`: on the list.
- `what can I make`, `what's for dinner`: tonight's answer, with Start cooking.
- `cooked the ragu`, `made paprikash`: opens the recipe to settle the pantry.
- `what is low`: a sentence listing what is low.
- anything else: finds recipes and pantry items by name, or offers to add a recipe.

Every reply that changed a quantity says the new total and ends in Undo, one correction row
the other way. A sentence about something not in the pantry says so and offers the nearest
names as words ("No butter in the pantry. Did you mean Peanut butter, Unsalted butter?").
Replies clear when the owner moves to another part of the page.

On a pantry item's page the line takes a number (`6`), a delta (`+2`, `−1`) or a level
word. The reply is a sentence above the line. Suggestions appear under it as you type, as
words. When the line is empty, three or four examples sit there instead.

---

## 6. The pages

Every page is one `Layer` with a `Head` (the time on the left, one quiet link on the
right: Home, Pantry, Cancel or Back, and a sync word that appears only when a change is
not saved), then a `lead` (the sentence, the actions, an aside), then parts with caps
headings, then a `Foot`. The head sticks to the top of the layer in the field colour, with
a hairline rule under it once the page has scrolled, so the hour and the way home never
leave. It carries nothing else and never hides on scroll.

**Home** (`/`). The sentence: tonight's dinner if one is set, else what you can make, or
what you are mid-way through cooking (Resume · Abandon). Only dinner recipes are ever
proposed: a breakfast or a dessert can be set on purpose but Tonight, "or cook" and the
week never suggest one, and with no dinner recipe in the book the sentence says so. Then
the input. Then Week: one
line a day for today and the six days after, the day's word in quiet ink, then the dinner as
a pressable item with its flag (ready, 3 ingredients short, unsure) or "nothing yet". Pressing a day opens
the acts line under it: the three readiest dinners as words, "leftovers of X" (X being the
night before's dinner or the latest cook), a short input for a recipe or a note such as "out",
and Clear. A leftovers day offers "open X" so the recipe is a press away. Under the week, one sentence on what the week is short with
"Add missing for the week to list", and a quiet "Earlier" that unfolds the seven days behind
from the cook log, then the quiet handoff "Ask Claude to plan the week". Then List, Pantry,
Recipes as prose. A list line reads amount first when it links to a pantry item ("2 tomatoes",
"3 packs chicken thighs, about 3.5 kg"), one line per item. Under the open lines the handoff
"Order with Instacart", hidden once a cart link exists. Ordered lines gather in "Ordered:
celery, chicken thighs and 4 more. Cart ready, open it. Delivered?", delivered lines in
"Delivered: … Put away". The lead section ends with "Ask Claude what to make" on every
visit, and opens with the trace line when Claude changed something since the last visit:
"Claude set Thursday and Friday and added six lines to the list."

**Put away** (`/list/put-away`). The mirror of the withdrawal. The sentence is "The bags are
in." Under it the proposal: Into the pantry, one line per delivered item with a tick and an
amount in the item's unit (the package when there is one, "check how much" when the app
cannot say); Back to full for level tracked items; Not tracked for lines with no item. "Put
away n" confirms, "Not yet" goes back. Nothing changes until the owner confirms. The pantry ends with "Show removed", which lists removed items with
"● removed" and a Restore word each. The foot reads Tonight · Week ·
List n · Pantry n · Recipes and underlines the part on screen.

**A recipe** (`/recipes/:id`). The sentence is the title. Under it: Start cooking ·
Serves 10 · fewer · more, then a sentence on what is short with "Add missing to list",
which reads "On the list." once every short item has an open line.
Then a quiet line of days, "Dinner: tonight · tomorrow · Thursday …", each a word that sets
this recipe for that day at the servings shown; a day already set reads as text with
"clear". Then edit · delete. Ingredients run in as prose, short
ones flagged in the accent with ", out" or ", short". The method is a numbered list with
the step title in the serif.

**Cook mode** (`/recipes/:id/cook`). The step heading is the sentence, the body is Inter
at 19 to 24px, the clock is the largest thing on the page, with Start timer · Pause ·
Reset as words. "For this step" lists the ingredients it uses. The foot is Back · 3 / 10 ·
Next step, the last step's Next reading "Finish". Arrow keys move, space toggles the
timer, Escape leaves with the place kept. A wake lock is held. The tab title carries the
soonest timer.

**Settling the pantry** replaces the step inside the same layer. "You cooked X for 10."
A list of lines: a circle to tick, the name, what is in stock and what the recipe used, a
flag when it is capped or needs typing, the amount in a short underlined input. Level items
get full · half · low · out. Untracked ingredients are named with a way to track one
through the input on Home. The actions: Confirm n · Skip, just log the cook · Back.

**A pantry item** (`/pantry/:id`). The sentence: "Garlic, 2 cloves." The aside: whether it
is low and at what. Actions: Used 1 clove · Added 1 clove · Added a package · All gone,
or the four level words, and under them a quiet "remove from pantry". The input for a
number. "Details" is one line of labelled facts (Name, Location, Category, Low at, Package,
Unit) with every value an `Editable` word. An item held in g or ml offers "Count it
instead: by the stalk · one by one · by the head · by the bunch · another unit", words
chosen by category; pressing one asks "How many stalks do you have now?" and the answer
is one correction row. The number input takes the same shortcut: `2 packs` or `5 onions`
typed on a gram item switches it in one line, so the placeholder on a g or ml item reads
"Set amount in g, or say how many". Then "Add to list · Remove from pantry, its history stays and
recipes still name it." Removal has no dialog: the toast says "Removed Celery. Its history
stays. Undo" for six seconds. History is lines with "undo" on the right.

**Writing a recipe** (`/recipes/new`, `/recipes/:id/edit`). The title is a large input
styled as the sentence. Under it one sentence of facts with `Editable` words for category,
servings, times, tags and subtitle. Then three plain text areas: ingredients one a line,
method in blocks, notes. Save · Cancel.

**A pick** (`/pick`). The narrowing sentence first: "Pick a **dinner**, from **anywhere**,
using **anything**", each bold word an `Editable` with choices (the categories the library
has plus anything; the cuisines the library has plus a short input; in-stock items as a
short input with suggestions and three or four use-it-up examples under it). Then one
candidate, centered: the category drawing at 72px, the title as the sentence, one line in
the house's voice (what is short first, then the time, then "Last cooked in November"),
then `Yes · No · More`, then a quiet "4 more". Swipe right for yes and left for no on the
phone, the block following the finger and snapping back when let go early; right and left
arrows on a laptop. "More" unfolds the ingredients as prose with flags, serves and times,
and the first sentence of the provenance, under the line; "Less" folds it. The end of the
deck: "That is everything from the book. **Ask Claude for five more** · **Start over**."
A typed cuisine with nothing in the book: "Nothing Thai in the book yet. **Ask Claude for
five Thai dinners**." Opened from Home ("or pick one"), from a day of the week ("pick",
which fixes the category and sets the day on yes) and from a pantry item ("Cook with
this"). Spec: docs/specs/pick.md.

**Sign in**. The time, "Golden Bowl. The kitchen ledger.", one line for the passphrase.

---

## 7. Prose that acts

The list, the house and the book are paragraphs. Each item is `.item`, a pressable run of
text with its quantity in `ink3` after the name. Items are separated by ` · `. Under 600px
the paragraph becomes one item a line and the dots disappear, so nothing wraps mid name
and every line is a full width target.

A pantry item pressed in the pantry opens `.acts` under it: a line of words bordered on
the left by the accent (used 1 · added 1 · all gone · add to list · details · close). A
list line pressed is bought; bought lines gather in "Bought: …" with Clear.

**Handoff words** are the only place the interface names Claude or Instacart. They are
`.hints` words after the app's own actions, never before them, and each opens Claude in a new
tab with the request already written (and copied to the clipboard, in case the client ignores
the link's text). The app never calls Claude or Instacart.

Flags are words: "0 cloves, out", "1 bunch, low", "3 ingredients short", "unsure". The
accent colours the flagged item, and the word says why. A count of what is short always
names ingredients, so it never reads as servings.

---

## 7a. The drawings

One picture is allowed: a small line drawing of a kitchen thing, beside a heading or a
category word, the way a cookbook puts a spot illustration at the head of a chapter. They
are decoration with a wink (steam curling off the bowl, a cherry on the cupcake), never
controls, never a stand-in for a word, and hidden from assistive tech.

**How they are drawn.** One ink, no fill, a 1.5 stroke on a 24 grid, round caps and joins,
every long line bowed a little so it reads as a hand and not a glyph. They take
`currentColor`, so they are the quiet ink beside a caps heading and never the accent: the
accent still means "you can press this", and a drawing cannot be pressed. Sizes: 18px beside
a part heading, 16px beside a category word, 15px beside the time in the head, 36px in an
empty state. Source: `ICONS` in `src/ui/sentence/icons.ts`, rendered by `Icon`.

**Where they go.** The head: the bowl before the time, on every page. Home: calendar by
Week, basket by List, jar by Pantry, book by Recipes, and one mark per pantry category
(apple, drumstick, milk bottle, snowflake, tin, whisk, bottle, shaker, egg cup, lunchbox,
cookie, paper bag) and per recipe category (pot, egg cup, lunchbox, cookie, cupcake, loaf,
mortar). A recipe: basket by Ingredients, pot by Method, book by Notes. Cook mode: basket
by For this step. Settling and put away: jar, shaker, paper bag by their three parts. An
item: tin by Details, calendar by History. An empty List shows the basket at 36px before
"Nothing to buy." Nowhere else: not in the foot, not on a word, not in a sentence, not on a
row. A new drawing is added to the set only when a new heading needs one.

**The one exception: a candidate.** On the pick (section 6), each dealt recipe carries its
category's drawing at 72px, centered above the title, and the candidate block as a whole is
centered. It is the one centered thing in the app and the one large drawing, so a dealt
recipe reads as a single object the way a card would, without the box. Still one ink, still
decoration, still never pressed; the words under it are what you press. Amended 18
December 2026 for the pick.

---

## 8. Layout and motion

One column, 820px at most, 96px side padding on wide screens and 24px on the phone.
No grid. The head is sticky inside the layer, solid field colour, padded for the top safe
area, no blur. The foot is fixed, blurred over the field, 14px of padding plus the safe
area. Scrolling is smooth; the layer has a scroll padding the height of the head so a foot
jump lands under it. The toast is one serif line above the foot in the field's colours,
with an Undo word when the thing can be undone, six seconds then, three and a half
otherwise, one at a time. The only motion is the field's 600ms colour transition, the
160ms underline on hover, the toast's 220ms rise, the clock's slow pulse when time is
up, and on the pick a candidate following the finger and snapping back in 160ms.
`prefers-reduced-motion` turns all of it off.

---

## 9. Copy

The sentence is in the owner's voice, as if said aloud. The app says what it knows:
"Running low on 24." It asks only in place: "Abandon this cook? Nothing is recorded." The
action words are the plain ones everyone knows (section 1). Sentence
case; the parts' headings are the only caps. Commas, colons and periods, never a dash.
Numbers are figures, units follow core: grams for anything baked, whole counts for
anything countable, count units pluralised.

---

## 10. Checklist for a new page

- [ ] Read it aloud. Is every line something a person would say?
- [ ] Every action word is the ordinary word, not a coined one.
- [ ] One sentence first, in the serif, naming the thing in `em`.
- [ ] Every action a `Word`, the primary one first at weight 500.
- [ ] Every flag a word, never a colour alone.
- [ ] Nothing drawn: no icon, no box, no card, no badge. (The one drawing per 7a, if a heading needs it.)
- [ ] Colours only from the six field variables. Check it at `?hour=22`.
- [ ] 375px and 1200px both checked. Prose lists become lines on the phone.
- [ ] Copy has no dashes.

---

## Appendix: the classic system

The Nordic Magnolia ledger from the previous iteration is intact under `/classic`, built
on `src/ui/tokens.css`, `src/ui/components/` and `src/ui/classic/`. Its rules were: warm
paper tokens, one moss accent, type-first rows on hairlines, a dot plus a word for every
status, a left rail or a bottom tab bar, sheets for forms. It still works against the same
data layer and is kept as a fallback, with nothing in the app pointing at it.
