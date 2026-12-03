# Units and quantities: how kitchen apps and recipe publishers express pantry items

Research date: 2026-12-03. Scope: single household, home kitchen. Sources are primary where reachable (official help centers, GitHub release notes and issues, USDA FoodData Central API, 21 CFR 101.12, publisher pages). Several first-choice sources refused automated fetches (Serious Eats, NYT Cooking, Out of Milk support, Samsung Food help, two academic PDFs); those are listed under Gaps rather than paraphrased from memory.

Reading guide for the report writer: the strongest material is (a) the USDA SR Legacy portion table, which is the only authoritative, dated, per-piece weight source found, (b) the Grocy release notes and issues, which are the richest record of a real app's unit model and its users' confusion, and (c) the ATK, King Arthur, Milk Street and Nigella statements on counts versus weights.

---

## Key question 1: Which unit families do apps and publishers use per ingredient class, and when do they switch?

### Takeaway
Across apps and publishers the split is consistent: whole produce, eggs, garlic cloves and bread slices are counted; herbs and leafy or stalked produce are bought by bunch or head; meat, cheese and baking ingredients are weighed; fats, condiments and spices are measured by spoon or tracked by container. Publishers switch from count to weight only when weight is "of utmost importance" (ATK) or when the recipe is baking (Milk Street, King Arthur), and the few that give both write the weight in parentheses after the count.

### Cited Findings

Recipe publishers

- America's Test Kitchen states its policy directly: it usually gives weights for meats, poultry, cheeses and baking ingredients, but calls for vegetables by relative size unless weight is "of utmost importance" to the outcome, because produce size varies with seasonality; ATK sets its own internal standards for development and testing. — [ATK, Onion Sizes Explained](https://www.americastestkitchen.com/how_tos/8930-onion-sizes-explained) (undated page, © 2026 footer)
- ATK's own paprikash ingredient list shows the rule in practice: "1 large onion, halved and sliced thin", "1 red bell pepper, stemmed, seeded, and sliced thin" (no size), "5 garlic cloves, chopped fine", "1 (14.5-ounce) can diced tomatoes, drained", "8 (5- to 7-ounce) bone-in chicken thighs". Produce by count with an optional size word; meat and canned goods by weight in parentheses. — [ATK, Chicken Paprikash recipe 12311](https://www.americastestkitchen.com/recipes/12311-chicken-paprikash)
- Milk Street staff (Elizabeth Mindreau, 15 Oct 2024): "We do not have a published reference chart." Sizes give only a general idea of what was used in development; savory recipes are flexible and size differences may affect cooking time and flavor; baking requires more precision. — [Milk Street discussion, Ingredient size definitions](https://prod.177milkstreet.com/discussion/milk-street-recipes/ingredient-size-definitions)
- A Milk Street reader (Avi S., 13 Nov 2024) noted that people disagree on what counts as a large onion even within one household and asked for weights to be published alongside sizes "as some other recipe sites do." Another reader in that thread said Serious Eats recipes often list a descriptive size plus a weight in ounces and grams. This is secondhand; Serious Eats itself could not be fetched. — [Milk Street discussion](https://prod.177milkstreet.com/discussion/milk-street-recipes/ingredient-size-definitions)
- Milk Street's stated style is to provide weights for baking recipes so bakers weigh dry ingredients. — [Milk Street discussion, Measurements on these recipes](https://prod.177milkstreet.com/discussion/general/measurements-on-these-recipes)
- King Arthur Baking: "For best results, we recommend weighing your ingredients with a digital scale." Its ingredient weight chart lists produce almost entirely by prepared volume with gram equivalents (carrots diced 1 cup = 142 g; onions fresh diced 1 cup = 142 g; celery diced 1 cup = 142 g; garlic minced 2 tbsp = 28 g; garlic peeled and sliced 1 cup = 149 g). Only two items appear by count: "Egg (fresh), 1 large = 50 g" and "Garlic (cloves, in skin for roasting), 1 large head = 113 g". No whole carrot, onion, lemon or potato appears by count. — [King Arthur Baking, Ingredient Weight Chart](https://www.kingarthurbaking.com/learn/ingredient-weight-chart)
- Nigella Lawson's team (6 Jul 2017) says it knows of no official size or weight charts for produce; many recipes do not specify onion size "so you can use what you have", and when quantity matters more (a chutney) the recipe gives a weight. — [Nigella.com, Size of an onion](https://www.nigella.com/ask/size-of-an-onion)
- Smitten Kitchen's argument for weights: a cup of flour, packed different ways, can weigh anything from 4 to 7 ounces. (Search snippet; page not fetched.) — [Smitten Kitchen, How to use a kitchen scale](https://smittenkitchen.com/2010/08/how-to-use-a-kitchen-scale/)

Apps and commerce

- Instacart's Developer Platform lists its accepted units in families. Count: "each", "bunch(es)", "head(s)", "ears", "small ears", "small head(s)", "can(s)", plus size words "large/lrg", "medium/med", "small/sm" treated as units. Weight: g, kg, lb, oz, "per lb", "lb bag", "oz can". Volume: cup, fl oz, gallon, ml, l, pint, quart, tbsp, tsp. Package: "package(s)", "packet". Its tip for countable produce: use the unit "each" rather than specifying a weight (example given: tomatoes). Produce examples placed under bunch or head include carrots and lettuce; corn under ears; apples, potatoes and grapes under "per lb" or "lb bag". — [Instacart Developer Platform, Units of measurement](https://docs.instacart.com/developer_platform_api/api/units_of_measurement)
- Grocy ships two default quantity units, "Piece" and "Pack" (English strings), and otherwise leaves units to the owner. — [Grocy strings.pot](https://raw.githubusercontent.com/grocy/grocy/master/localization/strings.pot)
- Grocy's product form has four unit fields: "Default quantity unit purchase", "Quantity unit stock", "Default quantity unit consume", "Quantity unit for prices", each validated with "A quantity unit is required", plus a "Product specific QU conversions" table with a "Factor" column. — [Grocy demo, new product form](https://en.demo.grocy.info/product/new)
- A long-form Grocy user write-up models produce case by case: chard saved as pieces, lettuce as two rations per piece, spinach bought as kg and stored as rations, fruit tracked as a single generic "piece of fruit" product, wine in ml so stock changes only when the bottle empties. Rule stated: "If the product is going to be used in a recipe, use whatever measure the recipe is going to use. If not, use whatever will cost you less management time." — [lyz-code, Grocy management](https://lyz-code.github.io/blue-book/grocy_management)
- AnyList: "Quantity is meant for the number of packages or the weight to buy"; package size (e.g. 12 oz) belongs in a separate Package Size field. Units are free text ("supports entering any units that you'd like to use", added Feb 2020). The iOS/Android quantity keyboard offers "common units" in imperial or metric depending on device region; holding a key reveals alternates. — [AnyList, Add item quantity](https://help.anylist.com/articles/add-item-quantity/); [AnyList, Other quantity units](https://help.anylist.com/articles/other-quantity-units); [AnyList, Metric units](https://help.anylist.com/articles/metric-units/); [AnyList release notes Feb 2020](https://help.anylist.com/articles/release-notes-anylist-feb-2020)
- Paprika's pantry documents a quantity, purchase date, expiration date, note, aisle, location and an "In Stock" switch. No unit field is documented for pantry items. — [Paprika iOS help, Pantry](https://www.paprikaapp.com/help/v4/ios/pantry/)
- Paprika expects recipe ingredient lines in the form "quantity unit ingredient" ("1 cup milk") for scaling and conversion to work well. — [Paprika iOS help, Viewing recipes](https://www.paprikaapp.com/help/v4/ios/viewingrecipes/)
- Pantry Check (Jojo Apps) advertises items with "a quantity, unit, and category" and both American (lbs, oz) and European (grams, liters) units. (App Store listing text via search.) — [Pantry Check, App Store id6670480023](https://apps.apple.com/us/app/id6670480023)
- Pantry Check (Sunroom Labs, v2.9.3) does not document units in its listing; reviews mention adding "quantities and expiration dates" when barcoding and a "%used" slider sitting "too close to the 'finished' button" (review dated 7 Sep 2022). — [Pantry Check, App Store id966702368](https://apps.apple.com/us/app/pantry-check-grocery-list/id966702368)
- Yummly is defunct: Whirlpool laid off the team (reported 3 Apr 2024) and shut the site and apps by 20 Dec 2024. — [Wikipedia, Yummly](https://en.wikipedia.org/wiki/Yummly); [Plan to Eat, Yummly is closing](https://plantoeat.com/blog/2024/12/yummly-is-closing-discover-the-best-meal-planning-alternative)
- Mela has no documented pantry; it stores groceries in Apple Reminders and offers unit conversion and portion scaling on recipes. — [MacStories review of Mela](https://www.macstories.net/reviews/mela-1-6-adds-web-search-engine-and-recipe-import-from-youtube-instagram-and-tiktok-videos/); [Mela, App Store](https://apps.apple.com/app/id1548466041)

### Inferences
- The industry default for the owner's "never weighed" list is: celery by stalk or bunch, carrots by piece or bunch, onions and potatoes by piece (with lb as the purchase unit), garlic by clove with head as the purchase unit, lemons by piece, eggs by piece with dozen as purchase unit, bacon by slice with package as purchase unit, bread by slice with loaf as purchase unit, fresh herbs by bunch. Instacart's unit families and the FDC portion labels (next section) agree on these words.
- Publishers reserve weight for meat, cheese, baking and canned goods. The app's invariant 5 (grams for anything baked) matches King Arthur and Milk Street house style exactly.
- No app surveyed makes the owner pick a unit family per ingredient class; Grocy makes the owner pick per product, AnyList lets any string through, Paprika has no pantry unit at all.

### Gaps
- Serious Eats refuses automated fetches (robots policy), so its ingredient style could not be verified from the source; only a reader's secondhand description exists. NYT Cooking likewise could not be fetched; no NYT style statement was found via search. Bon Appetit: no style statement found and no recipe page was reachable in the budget.
- Samsung Food (Whisk) pantry unit behavior: no help article found; help.samsungfood.com does not resolve. Note that help.wisk.ai, which search returned, is WISK, a bar and restaurant inventory product, not Whisk; do not cite it for Samsung Food.
- KitchenPal and NoWaste listings mention quantities and expiry dates but say nothing about unit fields; no help center was found for either.

---

## Key question 2: How do apps display a count item with no unit word, and how do they pluralize?

### Takeaway
Count items are normally shown as a bare number next to the item name (Paprika's stepper, AnyList's stepper, Pantry Check), with the noun itself as the implicit unit; apps that store an explicit count unit use a word like "Piece" (Grocy) or "each" (Instacart). Only Grocy documents a pluralization model (per-unit plural forms with language plural rules); Mealie's open discussion shows pluralization is still unsolved there, and Grocy's issue tracker shows the failure mode when a unit word is appended blindly ("2 cups lbs").

### Cited Findings
- Paprika pantry: "a quantity stepper linked to the In Stock switch. Stepping the quantity down to zero marks the item out of stock, and stepping it up from zero marks it in stock again. Turning off In Stock leaves the quantity unchanged." The help text never mentions a unit on pantry items; the quantity is a bare number. — [Paprika iOS help, Pantry](https://www.paprikaapp.com/help/v4/ios/pantry/)
- Paprika's recipe scaler was changed so "units aren't scaled into fractional quantities" (release note, search snippet). — [Paprika blog, release notes page 3](https://www.paprikaapp.com/blog/page3)
- AnyList: "Use the stepper to set a number quickly, or tap the Quantity row for a more detailed amount." The stepper sets a plain numeric amount; the unit is optional free text. — [AnyList, Add item quantity](https://help.anylist.com/articles/add-item-quantity/)
- AnyList recipe scaling: only the first number in an ingredient's quantity is scaled, and the help page warns scaling "isn't always appropriate". — [AnyList, Scale recipe](https://help.anylist.com/articles/scale-recipe/)
- Grocy stores a name and plural forms per quantity unit. v2.4.0 (10 May 2019): n-plural forms can be entered on the quantity unit edit page "to properly handle languages with more than 2 plural forms." v2.4.2 (9 Jun 2019): fixed that the shopping list did not load when a plural translation for a quantity unit was missing. v2.5.0 (22 Sep 2019): a "Quantity unit plural form testing" button, shown only when the language needs more than two forms. UI strings include "Plural forms", "One plural form per line, the current language requires", "Plural count", "Plural rule". — [Grocy releases](https://github.com/grocy/grocy/releases); [Grocy strings.pot](https://raw.githubusercontent.com/grocy/grocy/master/localization/strings.pot)
- Grocy v3.0.0 (2021) decimal display rule: "Prefilled number inputs now use sensible decimal places (max. the configured decimals while hiding trailing zeros where appropriate, means if you never use partial amounts for a product, you'll never see decimals for it)". — [Grocy v3.0.0 release](https://github.com/grocy/grocy/releases/tag/v3.0.0)
- Grocy v4.7.0 (28 Aug 2026) fixed that the shopping list setting "Round up quantity amounts to the nearest whole number" was not applied where a unit conversion was involved; so whole-number rounding of counts is an explicit, user-selectable setting there. — [Grocy v4.7.0 release](https://github.com/grocy/grocy/releases/tag/v4.7.0)
- Grocy issue #350 (1 Sep 2019): a rice product stocked in pounds with a recipe in cups displayed as "2 cups lbs", both unit words concatenated. — [grocy/grocy #350](https://github.com/grocy/grocy/issues/350)
- Grocy issue #2607 (24 Nov 2024): the shopping-list API returned amounts in the stock unit instead of the purchase unit, so "one pack of eggs appeared as 10 pieces". — [grocy/grocy #2607](https://github.com/grocy/grocy/issues/2607)
- Mealie stores `name`, `plural_name` and `abbreviation` on units and foods (seed data has no plural abbreviation). — [mealie PR #7121 (mirror)](https://github-users.yhajoa.workers.dev/mealie-recipes/mealie/pull/7121)
- Mealie discussion #3214 (opened 23 Feb 2024, no maintainer decision as of Sep 2025): plural forms matter most for food names since "for units we can use abbreviations"; a food can be a count noun in one line and a measured noun in another (Polish "ziemniaki" counted vs weighed in grams takes different forms); proposed fix is CLDR/ICU plural rules per language. — [mealie-recipes/mealie discussion #3214](https://github.com/mealie-recipes/mealie/discussions/3214)
- The FDA labeling regulation uses the word "piece" as the generic count word: footnote 4 to Table 2 reads "The term 'piece' is used as a generic description of a discrete unit", and label statements are written as "_ piece(s) (_ g)" for large pieces such as Brussels sprouts, with "_ cup(s) (_ g)" for small pieces such as cut corn. — [21 CFR 101.12, govinfo XML](https://www.govinfo.gov/content/pkg/CFR-2022-title21-vol2/xml/CFR-2022-title21-vol2-sec101-12.xml)
- Instacart uses "each" as its count word, and accepts size words ("large", "medium", "small") in the unit slot. — [Instacart, Units of measurement](https://docs.instacart.com/developer_platform_api/api/units_of_measurement)
- USDA SR Legacy portion labels are themselves a pluralization reference: "1 stalk, medium", "1 clove" / "3 cloves", "1 slice raw", "1 package", "1 fruit (2-1/8" dia)", "1 large" (egg), "5 leaves" (basil). — [FDC API, see table below](https://fdc.nal.usda.gov/)

### Inferences
- The common rule in shipping apps is: number alone, noun carries the unit ("4" beside "tomatoes"; "4 tomatoes" when the line is read aloud). A separate unit word appears only when the unit is a container or subdivision (clove, slice, stalk, bunch, pack).
- Pluralize the unit word, not the item name, and store the plural explicitly rather than appending "s": Grocy and Mealie both had to add plural fields, and Grocy's shopping list once failed to load when one was missing.
- Never show decimals for a count unit. Grocy's own display rule hides decimals for products that have never had partial amounts, and its "round up to whole number" setting exists because conversions produce fractions.

### Gaps
- No app help page found that states a visible display grammar ("4" versus "4 pcs" versus "4 tomatoes") in words. The findings above are inferred from field descriptions and screenshots described in help text.
- Out of Milk's support articles (which describe a Low/Full toggle) returned HTTP 403 on two attempts; only search snippets exist (see question 4).

---

## Key question 3: Recipe states weight (100 g celery), pantry holds count or bunch. How is this handled, and does anyone publish per-piece weights as visible defaults?

### Takeaway
No app surveyed publishes typical per-piece weights as an owner-visible default. Grocy makes the owner define each product's conversion factor explicitly and refuses to guess; publishers either refuse to publish a chart (Milk Street, Nigella) or publish house standards that disagree with each other and with USDA by up to 2x (ATK medium onion 8 oz / 227 g versus USDA 110 g). USDA SR Legacy is the only authoritative, dated per-piece table found.

### Cited Findings

Authoritative per-piece weights (USDA FoodData Central, SR Legacy, all published 4/1/2019, retrieved via the FDC API on 2026-12-03)

| Item | FDC ID | Portion label (verbatim) | Grams |
|---|---|---|---|
| Celery, raw | 169988 | 1 stalk, small (5" long) | 17 |
| | | 1 stalk, medium (7-1/2" - 8" long) | 40 |
| | | 1 stalk, large (11"-12" long) | 64 |
| | | 1 cup chopped | 101 |
| Carrots, raw | 170393 | 1 small (5-1/2" long) | 50 |
| | | 1 medium | 61 |
| | | 1 large (7-1/4" to 8-1/2" long) | 72 |
| | | 1 cup chopped | 128 |
| Onions, raw | 170000 | 1 small | 70 |
| | | 1 medium (2-1/2" dia) | 110 |
| | | 1 large | 150 |
| | | 1 cup, chopped | 160 |
| Potatoes, flesh and skin, raw | 170026 | 1 Potato small (1-3/4" to 2-1/2" dia) | 170 |
| | | 1 Potato medium (2-1/4" to 3-1/4" dia) | 213 |
| | | 1 Potato large (3" to 4-1/4" dia) | 369 |
| Lemons, raw, without peel | 167746 | 1 fruit (2-1/8" dia) | 58 |
| | | 1 fruit (2-3/8" dia) | 84 |
| | | 1 wedge or slice (1/8 of one 2-1/8" dia lemon) | 7 |
| Garlic, raw | 169230 | 1 clove | 3 |
| | | 1 tsp | 2.8 |
| Egg, whole, raw, fresh | 171287 | 1 small / medium / large / extra large / jumbo | 38 / 44 / 50 / 56 / 63 |
| Pork, cured, bacon, unprepared | 168277 | 1 slice raw | 28 |
| | | 1 package | 442 |
| Bread, wheat, toasted | 172687 | 1 slice | 24 |
| Basil, fresh | 172232 | 5 leaves | 2.5 |
| | | 2 tbsp, chopped | 5.3 |

Source for every row: USDA FoodData Central, `https://api.nal.usda.gov/fdc/v1/food/{FDC ID}` (DEMO_KEY), web view at `https://fdc.nal.usda.gov/food-details/{FDC ID}/nutrients`. FoodData Central's FAQ states SR Legacy (released April 2018) is the final release of that data type and will not be updated, so these weights are stable. — [FoodData Central FAQ](https://fdc.nal.usda.gov/faq)

- USDA SNAP-Ed consumer pages repeat two of these as serving sizes: "1 medium carrot (61g)" and "celery, 1 medium stalk (40g)". — [SNAP-Ed Seasonal Produce Guide, Carrots](https://snaped.fns.usda.gov/resources/nutrition-education-materials/seasonal-produce-guide/carrots); [Celery](https://snaped.fns.usda.gov/resources/nutrition-education-materials/seasonal-produce-guide/celery)

FDA Reference Amounts Customarily Consumed (21 CFR 101.12 Table 2), relevant rows

- Eggs (all sizes): 50 g, label statement "1 large, medium, etc. (_ g)". Breads (excluding sweet quick type), rolls: 50 g, "_ piece(s) (_ g) for sliced bread and distinct pieces (e.g., rolls); 2 oz (56 g/_ inch slice) for unsliced bread". All other vegetables without sauce, fresh or frozen: 85 g, "_ piece(s) (_ g) for large pieces (e.g., Brussels sprouts); _ cup(s) (_ g) for small pieces (e.g., cut corn, green peas); 3 oz (84 g/visual unit of measure) if not measurable by cup". Vegetables primarily used for garnish or flavor (pimento, parsley, fresh or dried): 4 g. Fresh or canned chili peppers, other hot peppers, green onion: 30 g. Butter, margarine, oil, shortening: 1 tbsp. Mayonnaise: 15 g. Major condiments (catsup, soy sauce, vinegar, marinades): 1 tbsp. Minor condiments (horseradish, hot sauces, mustards, Worcestershire): 1 tsp. Spices, herbs: 1/4 tsp, "or 0.5 g if not measurable by teaspoon", with "_ piece(s) (_ g) if not measurable by teaspoons (e.g., bay leaf)". Salt: 1/4 tsp. Bacon as such has no row (closest rows are bacon substitutes 15 g and salad toppers 7 g). — [21 CFR 101.12, govinfo XML (2022 edition)](https://www.govinfo.gov/content/pkg/CFR-2022-title21-vol2/xml/CFR-2022-title21-vol2-sec101-12.xml)
- A secondary source summarises the fresh/frozen vegetable RACC as 85 g "or about 3 oz". — [AURI, Determining the serving size using RACC](https://auri.org/guides/food-team-one-point-lessons/determining-the-serving-size-for-a-nutrition-label-using-racc)

Publisher house standards (they disagree)

- ATK: small onion "like a billiard ball", 6 oz, 3/4 cup chopped; medium "like a tennis ball", 8 oz, 1 cup chopped; large "like a softball", 16 oz, 1 1/2 cups chopped. — [ATK, Onion Sizes Explained](https://www.americastestkitchen.com/how_tos/8930-onion-sizes-explained)
- Nigella's team: large about 225-275 g (8-9 oz), medium about 150-170 g (roughly 6 oz), small about 125 g (4 1/2 oz) or less; "only approximate". — [Nigella.com, 6 Jul 2017](https://www.nigella.com/ask/size-of-an-onion)
- USDA SR Legacy: medium onion (2-1/2" dia) 110 g, large 150 g. — [FDC 170000](https://fdc.nal.usda.gov/food-details/170000/nutrients)
- Reluctant Gourmet (secondary): medium onion about 4-5 oz (110-140 g) before peeling, losing about half an ounce when peeled; a 4-5 oz onion yields closer to 1/2-3/4 cup chopped, so "one medium onion = one cup" is a shortcut. — [Reluctant Gourmet, Onion conversions](https://reluctantgourmet.com/?p=96754)
- Clove Garden (secondary) cites the U.S. National Onion Association as defining a medium onion as 5 oz. Not verified against the association's own site. — [Clove Garden, Onions](https://www.clovegarden.com/ingred/li_onionw.html)
- Milk Street staff: "We do not have a published reference chart." A reader (Carl D., 12 Nov 2024) offered "a medium garlic clove is about 0.25 ounces" (7 g), which is more than double USDA's 3 g clove. — [Milk Street discussion](https://prod.177milkstreet.com/discussion/milk-street-recipes/ingredient-size-definitions)
- King Arthur chart gives no whole-piece weights for produce except one large egg (50 g) and one large head of garlic (113 g). — [King Arthur, Ingredient Weight Chart](https://www.kingarthurbaking.com/learn/ingredient-weight-chart)

How Grocy handles the cross-unit problem (the only app with a documented model)

- v2.5.0 (22 Sep 2019) introduced linked quantity units: "On the quantity unit edit page default conversion can be defined for each unit. Products 'inherit' the default conversion and additionally can have their own / override the default ones." Recipe ingredients may then "use any product related unit, the amount is calculated according to the conversion factor of the unit relation." The purchase-to-stock factor may be decimal only when partial units are allowed. — [Grocy v2.5.0 release](https://github.com/grocy/grocy/releases/tag/v2.5.0)
- v3.0.0: "Products still have one quantity unit stock and one (default) quantity unit purchase, but any QU, which has a direct or indirect conversion for that product, can be used to pick an amount. Because the stock quantity unit is now the base for everything, it cannot be changed after the product was once added to stock." Also: "All (product) amounts are now related to the products stock quantity unit", partial amounts allowed by default, inverse conversions auto-created, and a per-product "Quick consume amount" (default 1). — [Grocy v3.0.0 release](https://github.com/grocy/grocy/releases/tag/v3.0.0)
- v4.4.0 (24 Jan 2025): when a recipe ingredient has "Only check if any amount is in stock" and no conversion exists, "the amount/unit is now taken 'as is' (as defined in the recipe ingredient) into the created shopping list item", i.e. Grocy passes the unconverted amount through rather than guessing. Shopping list items now use the purchase unit, not the stock unit. — [Grocy v4.4.0 release](https://github.com/grocy/grocy/releases/tag/v4.4.0)
- v4.6.0 (6 Mar 2026): until a product has been in stock, its purchase/consume/price units can be changed freely; "1:1" product-specific conversions are created automatically when no default conversion applies; changing the stock unit changes the other units in tandem when they were equal. — [Grocy v4.6.0 release](https://github.com/grocy/grocy/releases/tag/v4.6.0)
- Grocy UI explains conversions in plain words: "1 %s is the same as...", "This means 1 %1$s is the same as %2$s %3$s", and on purchase/inventory "This means %s will be added to stock" / "...removed from stock". The guard text: "After this product was once in stock and when the desired quantity unit cannot be selected here, first create a corresponding unit conversion". — [Grocy strings.pot](https://raw.githubusercontent.com/grocy/grocy/master/localization/strings.pot)
- Grocy's tare weight option is the one place it lets the scale do the work: "This is useful e.g. for flour in jars - on purchase/consume/inventory you always weigh the whole jar, the amount to be posted is then automatically calculated based on what is in stock and the tare weight defined below". — [Grocy strings.pot](https://raw.githubusercontent.com/grocy/grocy/master/localization/strings.pot)
- The maintainer's position when a user wanted "Pkg" and "Stk" related without a factor (issue #2911, 17 Apr 2026): once a product has been in stock Grocy needs a conversion to relate units because it "can't guess how many pieces are in a pack", and "creating a global conversion for a unit like Package never makes sense." — [grocy/grocy #2911](https://github.com/grocy/grocy/issues/2911)
- Grocy issue #2529 (opened 1 May 2024, fixed Jan 2025): with a product where "one piece weighs 100 g", calories and costs were computed in the stock unit even when the recipe entered grams; the maintainer called it a regression of an accepted problem (#1338). — [grocy/grocy #2529](https://github.com/grocy/grocy/issues/2529)

Other apps

- Whisk's successor Samsung Food: nothing found on cross-unit handling (see Gaps). WISK (help.wisk.ai) describes converting an open 5 lb bag with 2 lb left into "0.4 units, for a total of 2.4 units", but WISK is a bar/restaurant inventory product and is out of scope. — [WISK help, Inventorying food and other items](https://help.wisk.ai/en/articles/4739759-inventorying-food-and-other-items)
- AnyList sidesteps conversion: quantity is "the number of packages or the weight to buy", and if the quantity does not match how the item is sold, the owner enters a separate quantity for cost calculation. — [AnyList, Adjust item quantity for total cost](https://help.anylist.com/articles/adjust-item-quantity-for-total-cost/)

### Inferences
- No shipping consumer app publishes a per-piece weight table as a labelled default. Grocy comes closest by letting the owner enter and see "1 Piece is the same as 110 g" per product; the factor is always owner-authored.
- USDA SR Legacy is the defensible source for labelled defaults if Golden Bowl ever shows one (e.g. "a medium onion, about 110 g, USDA"), because it is primary, dated, stable and covers every item on the owner's list except herbs by bunch. ATK's 8 oz medium onion is a test-kitchen standard, not a market measurement, and is roughly double USDA.
- The disagreement between ATK (227 g), Nigella (150-170 g), USDA (110 g) and the National Onion Association (142 g) for one "medium onion" is the strongest evidence for the app's invariant 3: never silently convert count to mass. Any default must show its source and be correctable.
- The FDA's own label grammar, "_ piece(s) (_ g)", is a count first with the gram weight in parentheses. That is also ATK's and King Arthur's recipe grammar and is a safe display form for a labelled default.

### Gaps
- FDC per-bunch weights for parsley, cilantro, scallions, spinach, kale and broccoli were not retrieved: the FDC DEMO_KEY rate limit (10 requests) was exhausted mid-session (HTTP 429). The IDs to query later via `/fdc/v1/foods/search` are "Parsley, fresh", "Coriander (cilantro) leaves, raw", "Onions, spring or scallions", "Spinach, raw", "Broccoli, raw". No "1 bunch" portion for celery exists in SR Legacy at all (the celery entry has stalk sizes, cup and tbsp only).
- No publisher statement from Serious Eats, NYT Cooking or Bon Appetit on counts versus weights could be fetched.
- Grocy's lightrun-mirrored feature request on changing the stock unit was unreachable (page redirected to a blog index); the v3.0.0 note above is the primary statement of that constraint.

---

## Key question 4: How are level-tracked staples (spices, oils, condiments) shown versus measured items?

### Takeaway
Consumer pantry apps that address spices at all use a two- or three-step level (Low/Full, or Full/Low/Empty) with an opt-in switch to numeric quantity per item; the complaint recorded against the strictest version (1 or 0 only) is that it cannot express a half-empty jar. The FDA treats these categories as spoon-measured (1/4 tsp spices, 1 tsp minor condiments, 1 tbsp oils and major condiments), which is far below any sensible stock-tracking resolution.

### Cited Findings
- Out of Milk's Pantry List defaults to a Low/Full toggle per item and lets the owner switch an item to a numerical quantity; its support notes suggest Low/Full for large containers and exact counts for things like eggs, and offer a set-all-items option. (Search snippets; both support URLs returned HTTP 403 on fetch.) — [Out of Milk support 115002181512](https://support.outofmilk.com/hc/en-us/articles/115002181512); [Out of Milk support 208262083](https://support.outofmilk.com/hc/en-us/articles/208262083)
- Pantry Days (search snippet of an earlier listing): stock in "3 simple levels (Full, Low, Empty)" with a detailed mode for exact quantities. The current listing (v2.0.3, developer kurihara kazuki) instead says "Items running low and your usual restocks are sorted automatically" and that version 1.0.5 showed "Time to Restock" as Today / This Week / Not Yet. Treat the Full/Low/Empty wording as unconfirmed for the current version. — [Pantry Days, App Store](https://apps.apple.com/app/id6755684643)
- Enough Stuff reviewer complaint: the app "only allows you to insert 1 or 0, which is not useful for a half-empty jar." (Search snippet.) — [Enough Stuff, App Store](https://apps.apple.com/ca/app/enough-stuff/id1513260128)
- Pantry Check (Sunroom Labs) uses a "%used" slider plus a "finished" button; a reviewer (7 Sep 2022) says the two sit too close together. — [Pantry Check, App Store id966702368](https://apps.apple.com/us/app/pantry-check-grocery-list/id966702368)
- Grocy has no level mode; its alternative for jars is tare-weight handling (weigh the whole jar, Grocy subtracts the tare), and a "Minimum stock amount" that drives "%s product is below defined min. stock amount" notices. — [Grocy strings.pot](https://raw.githubusercontent.com/grocy/grocy/master/localization/strings.pot)
- Grocy's product option "Treat opened as out of stock" and the "Opened" state are the closest it comes to a non-numeric status. — [Grocy demo, new product form](https://en.demo.grocy.info/product/new)
- A Grocy user tracks wine in ml precisely so that "the inventory only changes when the bottle is empty", i.e. uses a measured unit to get level-like behavior. — [lyz-code, Grocy management](https://lyz-code.github.io/blue-book/grocy_management)
- yuvomi (an open-source project discussion, not a shipping app) proposes a stepper whose step size follows the unit plus an optional minimum stock that marks items "low". — [ulsklyc/yuvomi discussion #596](https://github.com/ulsklyc/yuvomi/discussions/596)
- FDA RACC for the level-tracked classes: spices and herbs 1/4 tsp (0.5 g if not measurable by teaspoon; bay leaf by piece); salt 1/4 tsp; minor condiments (mustard, hot sauce, Worcestershire) 1 tsp; major condiments (ketchup, soy, vinegar, marinades) 1 tbsp; butter, margarine, oil 1 tbsp; mayonnaise 15 g. — [21 CFR 101.12 Table 2](https://www.govinfo.gov/content/pkg/CFR-2022-title21-vol2/xml/CFR-2022-title21-vol2-sec101-12.xml)

### Inferences
- The market pattern is a hybrid: levels by default for containers, counts by opt-in. Golden Bowl's four-step scale (full, half, low, out) is one step finer than Out of Milk's two and matches Pantry Days' three plus the "half" that the Enough Stuff reviewer missed.
- Showing a level item next to a counted item works in these apps because the level is a word, not a number; mixing a numeric column with a word column is the norm. This supports invariant 8 (dot plus text marker, never colour alone).
- Per-use deduction for spices is pointless at RACC resolution (1/4 tsp of a 50 g jar is about 1%), which is why no consumer app tries it.

### Gaps
- No usability study or help-center statement found that compares level tracking against measured tracking for comprehension. The evidence is app behavior plus one reviewer complaint.
- Out of Milk's exact wording could not be verified from the page because of the 403.

---

## Key question 5: What do home cooks find confusing in these displays?

### Takeaway
The documented confusion clusters around three things: unit words appearing in the wrong unit (stock versus purchase versus recipe), packaging units that mean different things per product, and the sheer burden of keeping quantities current. The academic evidence is thin for pantry apps specifically; the strongest adjacent evidence is on food-journaling abandonment and on a feasibility study where the app demanding the most input scored lowest on usability.

### Cited Findings

Grocy issue tracker and community (real users, dated)

- #350 (1 Sep 2019): recipe displayed "2 cups lbs" when the stock unit was pounds and the recipe unit cups. — [grocy/grocy #350](https://github.com/grocy/grocy/issues/350)
- #2607 (24 Nov 2024): shopping list showed "one pack of eggs" as "10 pieces" because the API returned stock units. — [grocy/grocy #2607](https://github.com/grocy/grocy/issues/2607)
- #2426 (7 Jan 2024, closed duplicate): quick consume/open buttons use the stock unit, not the consume unit; the reporter wanted to consume single pieces of chocolate, not whole packs. — [grocy/grocy #2426](https://github.com/grocy/grocy/issues/2426)
- #2911 and #2912 (17-18 Apr 2026): after choosing "Pkg" as a new product's stock unit, "Pkg" was not offered for the purchase unit and only "Stk" (piece) appeared; the reporter argued that global conversions for packaging units "pollute later product entry workflows" because a package's meaning depends on the product. Maintainer agreed a global Package conversion "never makes sense" and closed as a usage question. — [grocy/grocy #2911](https://github.com/grocy/grocy/issues/2911); [grocy/grocy #2912](https://github.com/grocy/grocy/issues/2912)
- A community post describes purchase in bottles, stock in liters, consume in ml, and surprise that quick consume followed the stock unit. (Search snippet; page timed out on fetch.) — [campfyre post 326706](https://campfyre.nickwebster.dev/post/326706)
- A Barcode Buddy user with flour in kg (purchase) and g (stock, factor 1000) could not tell whether a failed quick consume was a configuration error or an unsupported feature. (Search snippet.) — [Forceu/barcodebuddy #215](https://github.com/Forceu/barcodebuddy/issues/215)
- A user reported entering "1 box" with no conversion set and Grocy showing it equal to 0.1 pieces. (Search snippet of a mirrored issue; the mirror page itself was not reachable.) — [Lightrun mirror, QU stock has no values](https://lightrun.com/answers/grocy-grocy-bug-quantity-unit-stock-has-no-values-to-choose)
- Feature request for a preloaded set of quantity units, "It would be useful to have a preloaded set of QUs", because setup friction is high. (Search snippet.) — [Lightrun mirror, Default Quantity Units](https://lightrun.com/answers/grocy-grocy-feature-request-default-quantity-units)
- Long-term Grocy user: "I haven't found a way to make the grocy inventory match the reality", because "it's hard to register when I consume a product", especially in a shared household; weekly purchases are not logged because it "would mean investing more time than the benefit it gives"; the inventory is reconciled only before shopping trips. — [lyz-code, Grocy management](https://lyz-code.github.io/blue-book/grocy_management)

Other apps' reviews

- Pantry Check (Sunroom Labs) reviewer: finishing one entry of a multi-can product removed all five cans from the count. (Search snippet.) — [Pantry Check, App Store id966702368](https://apps.apple.com/us/app/pantry-check-grocery-list/id966702368)
- KitchenPal Product Hunt reviewer: changing an item's count clears its expiry field. (Search snippet.) — [KitchenPal on Product Hunt](https://producthunt.com/r/4aac5297b264ab)
- Enough Stuff reviewer: 1-or-0 tracking cannot express a half-empty jar. — [Enough Stuff, App Store](https://apps.apple.com/ca/app/enough-stuff/id1513260128)
- Samsung Family Hub community (29 Sep 2022): no obvious quantity field on the fridge's shopping list; a community answer suggested typing "Milk x 2" into the item name. — [Samsung EU community thread](https://eu.community.samsung.com/t5/home-appliances/smart-hub-fridge-shopping-list-item-quantities/td-p/6118054)
- Samsung support: "when you remove items physically, they also need to be removed from the Food List", i.e. hand maintenance. — [Samsung, Keep track of what's in your smart fridge](https://www.samsung.com/us/support/answer/ANS10006842/)

Research

- Mauch et al., "Commercially Available Apps to Support Healthy Family Meals: User Testing of App Utility, Acceptability, and Engagement", JMIR mHealth and uHealth 2021;9(5):e22990. Mixed-methods feasibility study, Feb-Jun 2019, 133 survey respondents (97.7% mothers), 67 trialled two apps each for four weeks. "The family organizer, requiring a high level of user input, was rated the lowest for usability (median 48, IQR 34-73)" on the System Usability Scale; engagement was the lowest-rated uMARS domain (3.0-3.7 of 5); parents weighed time saved against effort. No pantry app was among the five tested. — [JMIR mHealth 2021;9(5):e22990](https://mhealth.jmir.org/2021/5/e22990); [PMC8140382](https://pmc.ncbi.nlm.nih.gov/articles/PMC8140382)
- University of Washington CSE 440 (Spring 2022) EasyList project, shared-household inventory: participants showed "different levels of confusion"; tapping an inventory item to subtract was not discoverable ("it wasn't originally obvious that tapping on items in your inventory would allow you to subtract them"), so minus buttons were added; feedback said quantity boxes should support both a plus/minus stepper and typed entry "depending on what is faster". Student work, no participant count stated. — [UW CSE 440 EasyList](https://courses.cs.washington.edu/courses/cse440/22sp/projects/easylist)
- Food-journaling abandonment literature (adjacent): a study of 141 current and lapsed food journalers plus 5,526 forum posts identified barriers to reliable entry and "negative nudges" from current techniques; commercial journaling apps are often abandoned within weeks or months. (Search snippet; the PDF fetched at the cited URL turned out to be a different ACM paper, DOI 10.1145/3550288, and could not be read, so author and venue are unverified here.) — [search result, utexas.edu j15.pdf](https://users.ece.utexas.edu/~ethomaz/papers/j15.pdf)
- A December 2025 preprint (MealMind) claims a 59.3% failure rate for manual inventory entry and proposes camera-based fridge scanning; qualitative sample of 5, explicitly not peer reviewed. Treat the number as unverified. — [preprints.org 202512.2579](https://www.preprints.org/manuscript/202512.2579/v1)
- Milk Street reader on display ambiguity: people disagree on what a large onion is "even within his household". — [Milk Street discussion](https://prod.177milkstreet.com/discussion/milk-street-recipes/ingredient-size-definitions)

### Inferences
- The recurring display bug in the one app with a full unit model is the unit word being drawn from the wrong context (stock, purchase, consume, recipe). A display rule that names the unit the owner entered, and never silently substitutes another, avoids every issue above.
- Packaging words (pack, box, bunch, head) are product-specific and should never carry a global conversion; Grocy's maintainer and its users agree on this.
- Both the Grocy power user and the JMIR study point the same way: input burden, not display, is what kills home inventory tracking. Fewer required fields per adjustment and a non-numeric level for staples reduce it.
- Steppers plus typed entry, and explicit minus controls, are the only concrete interaction findings available.

### Gaps
- No peer-reviewed usability study of quantity display in home pantry apps was found. The HomeEssentials CHI 2019 paper (UCL, household consumables tracking) looked relevant but returned HTTP 403 and could not be read. The Austrian FH St. Polten thesis on a household food-management app was not fetched (PDF download).
- No evidence found on how cooks read approximate counts like "about half a bunch"; no app surveyed displays such phrasing.

---

## Appendix: per-ingredient default unit, by source

Only sources actually found are listed; blank cells mean no documented default. "USDA label" is the SR Legacy portion wording, which doubles as the government's canonical count noun for the item.

| Ingredient | USDA SR Legacy portion labels | Instacart unit family | King Arthur chart | ATK recipe practice | Grocy default |
|---|---|---|---|---|---|
| Celery | stalk (small/medium/large), cup chopped | bunch / head (leafy items) | cup diced (142 g) | not observed | owner-defined; ships only "Piece", "Pack" |
| Carrots | 1 small/medium/large, cup chopped | bunch, per lb, lb bag | cup diced (142 g), cup grated (99 g) | not observed | same |
| Onions | 1 small/medium/large, slice, cup chopped | each, size words | cup diced (142 g) | "1 large onion" | same |
| Potatoes | 1 small/medium/large, 1/2 cup diced | per lb, lb bag | none | not observed | same |
| Garlic | clove, tsp, cup | each / head | 1 large head (113 g), 2 tbsp minced (28 g) | "5 garlic cloves" | same |
| Lemons | 1 fruit (by diameter), wedge | each | lemon juice 1 tbsp (14 g) | not observed | same |
| Eggs | 1 small..jumbo (38-63 g) | each | 1 large (50 g) | not observed | same |
| Bacon | 1 slice raw (28 g), 1 package (442 g) | package / oz | none | not observed | same |
| Bread | 1 slice (24 g, toasted wheat) | each / package | none | not observed | same |
| Herbs | basil: 5 leaves, 2 tbsp chopped | bunch | none | "2 tablespoons chopped fresh parsley" | same |

Sources: [FDC API](https://api.nal.usda.gov/fdc/v1/food/169988), [Instacart units](https://docs.instacart.com/developer_platform_api/api/units_of_measurement), [King Arthur chart](https://www.kingarthurbaking.com/learn/ingredient-weight-chart), [ATK paprikash](https://www.americastestkitchen.com/recipes/12311-chicken-paprikash), [Grocy strings](https://raw.githubusercontent.com/grocy/grocy/master/localization/strings.pot). Paprika, AnyList, Mela, Pantry Check, KitchenPal, NoWaste and Samsung Food publish no per-ingredient defaults; Paprika and AnyList expose a bare numeric stepper with optional free-text unit (AnyList) or no unit (Paprika pantry).
