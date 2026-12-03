# Golden Bowl display logic audit, 3 December 2026

Source: the sentence UI in `src/ui/sentence/`, the core in `src/core/`, the fixtures in `fixtures/`, and a walk of the app at 375 px and 1200 px against the local PGlite database (seeded from fixtures, then mutated by earlier UAT). The owner's own words that started this: "Units for celery don't make sense, as with other ingredients. I would never cook a breakfast item for dinner but the main text suggests it. Can't delete a pantry item I don't use often like spatzle. Headers aren't sticky. And so on."

## 1. Units: produce and meat held in grams

Every pantry item has one unit, chosen at seed time, and the recipe amounts are converted to it. The fixture holds celery at 450 g (par 200 g), carrots 900 g, yellow onions 1360 g, potatoes 2270 g, bacon 450 g, baby carrots, frozen peas, nuts, marshmallows, bone-in chicken 1360 g. Count units exist in the model (`isCount`: an empty unit, clove, bunch, bag, box, jar, loaf, bottle, pack, head) and are used for lemons, tomatoes, apples, eggs, wax peppers, garlic cloves, chives bunch, bread loaves, and packaged snacks.

What the owner sees for celery, item page: "Celery, 450 g. In stock. Low at 200 g. Used 10 g · Added 10 g · All gone. Set amount, in g." No home cook weighs celery; it is bought as a head or a bunch and used by the stalk. The same holds for carrots, onions, potatoes, bacon (slices or a pack), chicken (a pack, or pieces).

Mechanics that make a unit change hard today:
- The item's unit is immutable through the UI patch (`PantryPatch` has no `unit`; the only path is switching to level tracking and back, which adopts a typical package unit or `g`). A local lemon ended up as "Lemons, 1 g" with no par through exactly that path during UAT, with "Added a package" offered while the details say "no package set".
- Recipes state celery as 100 g, carrot 80 g, onion 1210 g scaled. If celery became "head" or "stalk", the gap for the ragu would be cross family and return null (invariant 3: never guess a density), shown as "unsure, check the celery". That is the designed honesty, but it means every produce line in every recipe turns unsure unless the recipe amounts are restated in the count unit or the item carries an owner visible per piece weight.
- Steps: 10 g for g and ml, 1 for count, 0.25 for packages. For celery in g the "Used 10 g" word is noise.

## 2. Tonight suggests a breakfast

`Home.tsx` ranks every recipe by readiness, regardless of category, and the lead sentence takes `ranked[0]` when no dinner is set: "Tonight could be Bacon and Scrambled Eggs." The recipe categories are dinner, breakfast, kids-lunch, snack, dessert, baking, basics. The Week day picker's three readiest words and the "or cook X or Y" alternatives have the same flaw. The recipe page offers "Dinner: tonight · tomorrow …" for every recipe including a breakfast and a dessert, which is the owner's choice to make, but the app should not propose it.

## 3. Archive is there but not found

The item page ends its Details paragraph with "Add to list · Archive" in the quiet small sans style, after the package and unit settings. The owner read the page and concluded the item cannot be deleted. The word is "Archive", the owner's word is "delete". The confirmation says "Archive this item? Its history stays." There is no way to see archived items or restore one (the API has `includeArchived` but no UI), and nothing on the Home pantry list offers removal. The service refuses adjustments to an archived item with a Conflict, and a recipe that references an archived item still links to it.

## 4. Head is not sticky

`.head` is a static flex row at the top of the scrolling `.layer` (which is `position: fixed; inset: 0; overflow-y: auto`, so it is the scroll container). The foot is fixed with a blurred field colour. On a long page (Home is five sections) the time and the Home or Pantry link scroll away and the page offers no way back up short of scrolling. The lead sentence has `scroll-margin-top: 24px`, sections have none for a sticky head.

## 5. Shopping list: duplicates and raw numbers ("and so on")

The list on Home after pressing both "Add missing for the week to list" (Week) and "Add missing to list" (recipe page) for the same recipe:

- "Bechtle spatzle 998 g" and "store bought spatzle 1098 g"
- "Bone-in chicken thighs and drumsticks 3175 g" and "bone-in, skin-on chicken thighs and drumsticks 3493 g"
- "Yellow onions 1210 g" and "yellow onions, finely chopped 1210 g"
- "Hungarian wax peppers 3" twice, "Tomatoes 2" twice, "Lard 55 g" and "lard, or neutral oil 61 g"

Two causes. The Week path names lines by the pantry item and the recipe path names them by the recipe ingredient with its prep note; both carry `pantryItemId` but `shopping.add` never merges on it. And the quantity is the raw shortfall (3493 g, 1098 g, 528 ml) rather than a buyable amount: nobody buys 3493 g of chicken; they buy "about 3.5 kg" or "3 packs". The Week shortfall is already merged in core (`mergeShortfalls`), so the merge logic exists for one path and not the other.

## 6. Smaller things seen on the walk

- Week rows read "Chicken Paprikash short 9" and "Chicken Paprikash for 9 short 9": "short 9" counts ingredients but sits beside a servings count and reads as servings.
- Count items with an empty unit print as a bare number: "Tomatoes 0, out", "Hungarian wax peppers 3", "UAT figs 2". Fine in the pantry list where the name precedes, odd on a shopping line.
- "Add missing to list" on the recipe page has no on-the-list state, so pressing it twice adds twice (noted before this audit).
- The lead sentence's "You are short lard, bone-in chicken thighs and drumsticks and yellow onions, and a little more" uses full item names; "bone-in chicken thighs and drumsticks" is a long name for a sentence.
- No sign out control anywhere in the sentence UI.
- The toast is still the classic ink pill.
- The Claude integration is invisible from inside the app, by design (ADR 0001); the owner asked "where is the claude integration" after connecting it. The only traces are "by Claude" on ledger rows and "from Claude" on recipes.
