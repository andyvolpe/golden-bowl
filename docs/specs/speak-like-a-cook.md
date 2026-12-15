# Speak like a cook: the box understands everyday kitchen talk, and the core loop stops failing

Plane: BOWL-18. Written 14 December 2026 after a cold walk-through by a fresh reviewer on a
phone (nine real jobs: tonight, groceries in, things used up, counts, the week, the list,
a cook, lookups and removal, a new recipe).

## Problem Statement

The owner: "I feel like the app isn't working the way I want it to." Cooking works and
feels good. Keeping the pantry up to date does not. The one text box is the whole interface
and it understood only "a number plus a name". Everything else the reviewer naturally typed
("used all the garlic", "I have 9 carrots", "how much paprika", "a bag of spinach", "half a
bottle of white wine vinegar", "remove chicken nuggets", "add paprika to the list") got the
same canned reply. Two buttons in the core loop failed, one with a raw error. A recipe with
an unmatched ingredient said "Everything is here" while the butter was short. Groceries
landed as lowercase twins in the wrong aisle. After a cook, Tonight still proposed the dish.

## Solution

The app keeps its rules (grams, whole counts, one ledger row per change, no guessed
conversions) and learns the owner's language on top of them. Every sentence a cook says in
a week works first time, and when the app does not understand, the item's page is one tap
away instead of a template. The core loop (plan, list, buy, put away, cook, settle) has no
dead ends.

## User Stories

1. As the owner, I want "Add missing for the week to list" to add the week's shortfalls, so that planning turns into a list.
2. As the owner, I want "Add missing to list" on any recipe to add the lines or tell me why not, never fail silently.
3. As the owner, I want a recipe with an ingredient the pantry does not know to say so, so that "Everything is here" is only said when it is true.
4. As the owner, I want an ingredient I write in a recipe to link to my pantry item when the name matches, so that butter means my butter.
5. As the owner, I want Tonight to know I already cooked tonight's dinner, and to say "Tonight", not "This morning", about a dinner.
6. As the owner, I want things I tick as bought to go into the pantry through Put away, so that buying updates stock.
7. As the owner, I want to say "used all the garlic", "used 2 lemons", "used most of the butter", "out of lemons", and have the pantry follow.
8. As the owner, I want to say "I have 9 carrots" or "9 carrots left" and have that set the count, not add to it.
9. As the owner, I want to say "how much paprika" or "do I have lemons" and get the amount.
10. As the owner, I want to say "remove chicken nuggets" and have it leave the pantry, with Undo.
11. As the owner, I want to say "add paprika to the list" or "need lemons" and see it on the list.
12. As the owner, I want "a bag of spinach", "a bottle of olive oil", "an onion" to mean one.
13. As the owner, I want "half a bottle of white wine vinegar" to just work for a new item, as a level tracked bottle at half.
14. As the owner, I want a new item to land in the right aisle (meat, produce, dairy, condiment, spice) with a sensible location.
15. As the owner, I want "parmesan" to find my Parmigiano Reggiano and "chicken thighs" to find my bone-in thighs, so that I do not get twins.
16. As the owner, I want "1 kg chicken thighs" stored in grams like everything else.
17. As the owner, I want a reply that confirms with the new total ("Added 6 to large eggs, now 24") and an Undo word.
18. As the owner, I want gram and millilitre rows to offer "half left", "almost gone", "all gone", not "used 10 g".
19. As the owner, I want scaled recipes to scale their "about 1100 g" notes and to mark notes written for the original count.
20. As the owner, I want "Take out 8" instead of "Confirm 8", one word for leaving a cook, and old replies gone when I move to another part of the page.
21. As the owner, I want the settle screen to tell me when an untracked ingredient matches an item I already have.

## Implementation Decisions

**Shopping line units are free text.** A shopping line's unit is whatever the cook says,
normalised when the app knows it. The strict unit check stays on pantry items and recipe
ingredients. (Root cause of "Invalid request": a level item's package word, `package`, is not
a known unit, and the whole week's list was refused for one line.)

**Readiness knows untracked lines.** `readiness` returns `untracked` beside `short` and
`unknown`. A required line with no pantry item behind it makes the recipe unsure, never
ready (the cold re-review called "ready" with saffron missing a lie): "Probably fine.
Saffron is not in the pantry." The recipe service links each ingredient to the pantry item
its name matches (the words before the first comma, through the matcher) when it has no link
yet, on every transport. The row says ", not in the pantry" when nothing matched.

**Tonight knows about cooks.** Home loads today's cook log. A planned dinner cooked today
reads "Tonight was Chicken Paprikash, cooked at 7:12." with Open recipe and Cook again. The
lead sentence says "Tonight" for dinners at any hour. The week marks a day "cooked".

**Buying is the hand version of delivery.** Ticking a line on the list marks it `delivered`
(in the bags), so Put away restocks it the same way an Instacart delivery is put away. After
put away the line is `bought`. Copy: "In the bags: garlic and pancetta. Put away." then
"Put away: garlic and pancetta. Clear."

**A grammar for what a cook says**, pure, in core (`say.ts`), tested, used by the Home box:

- `cooked|made [the] X`
- `what('s| is) (running )?low`, `low`
- `what can I (make|cook)`, `what's for dinner`, `dinner?`
- `used (all|most|half|some) (of )?(the )?X`, `used N [unit] X`, `finished (the) X`
- `out of X`, `no (more )?X`, `X (is )?(all )?gone`
- `(I )?have N [unit] X`, `N [unit] X left`, `there are N X`, `set X to N [unit]`
- `remove X`, `delete X`, `don't keep X`, `drop X`
- `how (much|many) X( do I have)?`, `do I have X`, `X?`
- `add X to the list`, `put X on the list`, `need X`, `buy X`, `list X`, with an optional leading amount
- amounts: numbers, `a|an|one` as 1, `a bag of X` as 1 bag, `half a bottle of X` as a half level of a bottle, `two` to `twelve` as words
- `N [unit] X` with no verb stays an add, as today
- anything else is `lookup X`

**Aisles.** A pure keyword table in core (`aisle.ts`) maps a new item's name to a category
and default location: meat and fish to meat in the fridge, vegetables and fruit to produce,
cheese, milk, butter, eggs to dairy in the fridge, oils, vinegars and sauces to condiment,
spices to spice, flour and sugar to baking, else pantry. The category decides tracking mode
through the existing package defaults, so a condiment typed as "half a bottle" is level
tracked.

**Matching lives in core** (`match.ts`): the tiered matcher from the UI, plus an alias
table (parmesan and parmigiano, scallion and green onion, cilantro and coriander, courgette
and zucchini, aubergine and eggplant, capsicum and bell pepper, coriander seed excluded) and
a contiguous-words tier ("chicken thighs" inside "bone-in chicken thighs and drumsticks").
Removed items still rank after live ones within each tier. Mass and volume typed in another
unit of the same family (kg, lb, l) convert to the item's unit on entry; a new item typed in
kg or lb is stored in g, in l in ml.

**Replies carry the new total and an Undo word** for adds and sets: Undo writes a
`correction` with the opposite delta and the note `undo of <reason>`.

**Rows.** A g or ml row offers "half left · almost gone · all gone" (half and quarter of the
current amount, rounded by unit, reason `used`, note `about half left`), plus "added a
package" when a package size is known. Count rows keep "used 1 · added 1".

**Scaled notes.** `scaleNote(note, from, to)` in core scales `about <n> <unit>` phrases;
any other note that contains a digit gets the suffix `, for <from>` when shown at another
count.

**Copy.** "Take out 8" on the settle screen; "Back" there becomes "Not now"; the cook
header word is "Pause" (the cook keeps running) and the lower word "Abandon cook" stays;
replies clear when the hash section changes.

## Testing Decisions

Core: `say.test.ts` (every grammar line above, plus misses), `match.test.ts` (tiers, aliases,
contiguous words, live before removed, ambiguity returns null), `aisle.test.ts`,
`scaleNote` in `scaling.test.ts`, `readiness` untracked in `pantry.test.ts`. Services:
shopping add accepts an unknown unit word. UI by hand at 375 and 1200, then the same cold
walk-through by a fresh reviewer before the ticket closes.

## Out of Scope

- Planning breakfast or dessert recipes as dinners.
- Per piece weights and any count to mass conversion.
- Changing fixture recipes beyond what the matcher links.

## Further Notes

The reviewer's own words on the first verdict: "I'd keep the app for cooking and drop it for
keeping the pantry up to date." After the wave, a second cold reviewer: "For keeping the
pantry up to date I would keep using it." Its findings fixed the same day: readiness said
ready with an untracked line; the list and the lead sentence did not refresh after a change
elsewhere on the page; the nav highlight; a restock above par now removes the auto line.

Left for later from that review, then taken as BOWL-21 on 15 December 2026: a line that offers
a stand-in ("lard, or neutral oil", "sharp cheddar or gruyere") is covered when the pantry holds
enough of either, readiness and the withdrawal plan agreeing on which (core `resolveItem`; an
"or" after a comma, as in "ground pork, shoulder or belly", is a note and names nothing); cook
mode says before step one when the recipe is short or unsure, the same words as the recipe
page; the item page and the Home box take a count of the item's own package ("2 sticks" of
butter packed in 113 g sticks lands as 226 g, the sticks named in the ledger note, core
`toldInItemUnit` and `asPackageOf`); the recipe form reads "Add tags" and "Add a subtitle"
instead of "Tagged nothing"; the list says nothing rather than "Nothing to buy" in the moment
before it has loaded.
