# UX of cook mode, pantry inventory, and shopping lists in home cooking apps

Research depth note: ~18 searches/fetches. Primary sources (App Store listings with changelogs, MacStories, Grocy changelog, W3C, Material) were fetched; search snippets were used elsewhere. Many named apps (Kitchen Stories, Mela timers detail, Paprika, Mob, Umami, Tasty, Yummly, Magnolia, NoWaste, KitchenPal, Fridgely, Out of Milk, Mealime, Bring, OurGroceries, Listonic, Google Keep) were NOT verified in detail; see Gaps.

## Q1. How do the best cook modes present steps, ingredients, timers, and hands-free control?

### Takeaway
The apps that reviewers single out (Crouton, Pestle, Mela) use one step per screen with big type, step-linked ingredient quantities, timers started by tapping a detected time, and Live Activity or system-level timers. Hands-free (wink, thumb gesture, voice "Next") exists but is called inconsistent. Persistence of place and timer survival are the recurring differentiators.

### Cited Findings
- Crouton cooking mode shows one instructional step at a time; navigate by swiping or arrow buttons at the bottom; on iPad ingredients are on the left and instructions on the right — [MacStories Crouton review](https://www.macstories.net/reviews/crouton-review-an-elegant-modern-recipe-manager-and-cooking-aid/)
- Crouton hands-free (original): wink right to advance, left to go back, toggled by an eye icon top-right, needs TrueDepth camera and a clear view of your face — [MacStories](https://www.macstories.net/reviews/crouton-review-an-elegant-modern-recipe-manager-and-cooking-aid/)
- Crouton 2026.5 added thumb-pointing left/right hand gestures for step navigation; a 2021 reviewer called hands-free "inconsistent at times" — [Crouton App Store](https://apps.apple.com/app/crouton/id1461650987)
- Crouton step-by-step: tap ingredients inside a step to see quantities; 2026.5.1 redesigned step mode for various screen sizes; scale from step mode by multiplier, servings, or a chosen ingredient; long steps auto-broken into smaller chunks (2025.8.1) — [Crouton App Store](https://apps.apple.com/app/crouton/id1461650987)
- Crouton timers: detected from step text, started from the step; a heads-up display keeps active timers visible elsewhere in the app; auto-named from context ("Overnight marinade"); manual entry (2024.7); uses AlarmKit for alarms rather than notifications (2025.8.1); Apple Watch Live Activities show timers/steps/doneness (2024.6); Lock Screen timer actions fixed in 2024.9.1 — [Crouton App Store](https://apps.apple.com/app/crouton/id1461650987)
- Crouton also supports Combustion probe live temperature and Bluetooth scale (Acaia) guided weighing; developer-acknowledged bugs fixed: screen timeouts on entering step mode (2026.1), scaling not applying in step mode (2026.5) — [Crouton App Store](https://apps.apple.com/app/crouton/id1461650987)
- Pestle: large green "Start Cooking" button sized for arm's-length tapping; iPad has ingredients down the left, each step in large text on the right (three-column design called best version); ingredient names and times highlighted green; tap ingredient to show quantity; tap a green time to offer a timer; timers also in top toolbar; big back/forward buttons at the bottom; voice toggle top-right responding to "Next"/"Previous" (customizable trigger words) — [MacStories Pestle 1.2 review](https://www.macstories.net/reviews/pestle-1-2-the-macstories-review/)
- Pestle 3.0.11 changelog: timers now behave like system timers so they sound even if the device is muted or on Do Not Disturb; one user reports cancelled timers lingering on the Lock Screen — [Pestle App Store](https://apps.apple.com/app/id1574776971)
- Mela cook view: steps one at a time on the left, ingredients on the right (MacStories); App Store: larger font readable from a distance, multiple recipes can be queued and switched, previous/next steps visible, timers created and managed in cook mode, timers as Live Activities on Lock Screen and Dynamic Island (iOS 16.1+) — [MacStories Mela review](https://www.macstories.net/reviews/mela-an-elegant-and-innovative-recipe-and-cooking-app-for-iphone-ipad-and-mac/); [Mela App Store](https://apps.apple.com/app/id1548466041)
- Mela complaints in reviews: switching between open recipes takes too many steps; app does not save your place when you switch to another app (e.g. to watch a source video, you lose which ingredients you ticked) — [Mela App Store](https://apps.apple.com/app/id1548466041)
- Design-pattern survey of cook modes: show recipe name, servings and "Step 1 of N" with the instruction; persist step identifier not array index; distinguish suggested duration ("Set 5 minutes timer") from running countdown; SideChef puts "Start Timer" inside "Step 6 of 8" and points to where active timers are listed; store a deadline not a counter; name timers by recipe and task; keep "Switch Recipe" separate from "End Cooking"; navigating forward is separate from marking complete — [ScreensDesign: recipe cooking mode step navigation UX](https://screensdesign.com/articles/recipe-cooking-mode-step-navigation-ux/)
- Kitchen Stories: a third-party showcase says steps with specific times show a tappable timer icon that opens a mini-timer overlay in-app; no source found on its voice or wake-lock behaviour — [ScreensDesign showcase](https://screensdesign.com/showcase/kitchen-stories-easy-recipes)
- NYT Cooking: App Store listing advertises "a screen that won't go dark" and step-by-step guides; no independent source found on its timers — [NYT Cooking App Store](https://apps.apple.com/us/app/-/id911422904)
- Cookidoo/Thermomix guided cooking: one instruction at a time on the appliance screen with temperature, speed and time applied automatically per step; ingredient list and first step shown on load; ingredient prompts tell you when to add what; full guided mode is subscription-gated — [Vorwerk support](https://support-gb.vorwerk.com/hc/en-gb/articles/18202555483292-What-is-Guided-Cooking)
- Crouton and Pestle, per a 2021-era MacStories note, make the iPad "propped on the kitchen island" a first-class case (Crouton reviewer props iPad on a Magic Keyboard) — [MacStories Crouton](https://www.macstories.net/reviews/crouton-review-an-elegant-modern-recipe-manager-and-cooking-aid/)

### Inferences
- The consensus layout is: step counter and recipe title as small chrome, one large instruction, inline tappable ingredient and time tokens, thumb-reachable Back/Next at the bottom, timers pinned in a toolbar or heads-up strip. On tablets/landscape: ingredients in a left column, step on the right.
- Showing the per-step ingredient quantity inline (not only in a full list) is the pattern that most directly supports a later withdrawal proposal: the amounts a step uses are already attached to the step, so a cook-end summary can be derived rather than asked for.
- Timers as stored deadlines plus system-level alerts (AlarmKit, Live Activity) is where mature apps invested, which matches the project's rule that timers store a target timestamp.
- Hands-free is a differentiator but unreliable in reviews; treat voice/gesture as an optional extra, never the only path.

### Gaps
- Kitchen Stories, SideChef, Paprika, Mob, Umami, Tasty, Yummly, Samsung Food and Magnolia cook-mode specifics (concurrent timers, text-to-timer detection, wake lock, voice) were not verified from primary sources; SideChef is only seen through the ScreensDesign article.
- No official statement found that Pestle uses Live Activities (a search surfaced Live Activity text that belonged to another app, Recipe Pod).
- No type-size values (pt) for any app's cook mode could be found; apps do not publish them. Measuring would require screenshots or running the apps.
- Review-mining for "lost my place / screen slept / steps too long" is thin: only Mela (place lost when switching apps) and Crouton (screen timeout bug, inconsistent hands-free) were sourced.

## Q1b. What text size and contrast do guidelines and research support at arm's length (60 to 100 cm)?

### Takeaway
No Nielsen Norman or Baymard source with numeric arm's-length sizes was found. Verifiable evidence: phones are held at about 32 to 36 cm, WCAG sets target-size and contrast floors, and Material sets 48dp targets. Sizing for 60 to 100 cm must be derived by scaling, not quoted.

### Cited Findings
- A 2011 study found mean phone working distance about 36 cm for texting and 32 cm for web browsing, closer than the usual 40 cm near distance — [PubMed 21499163](https://pubmed.ncbi.nlm.nih.gov/21499163/)
- WCAG 2.2 SC 2.5.8 (AA): target minimum 24 by 24 CSS px, with spacing exception; SC 2.5.5 (AAA): 44 by 44 CSS px — [W3C Understanding Target Size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)
- Material/Android accessibility guidance: touch targets at least 48 by 48dp (about 9 mm), spaced 8dp or more apart; a 24dp icon can be padded to 48dp — [Android accessibility help](https://support.google.com/accessibility/android/answer/7101858)
- Smashing Magazine's mobile typography guide recommends 16px as a mobile body baseline; Digital.gov says under 12pt may be hard to read on mobile — [Smashing](https://www.smashingmagazine.com/2018/06/reference-guide-typography-mobile-web-design/); [Digital.gov](https://digital.gov/guides/mobile-principles/tap-targets)

### Inferences
- Angular size scales with distance: reading from about 70 to 80 cm instead of about 35 cm means roughly doubling the on-screen size to keep the same visual angle, so a step body of about 28 to 34 px (vs 16 px body) is a defensible derived target. This is arithmetic, not a cited standard.
- Tap targets for floury or wet hands should exceed the 44 to 48 minimum; Pestle's oversized Start Cooking button is the observed precedent.

### Gaps
- Nielsen Norman Group and Baymard: no article with recommended sizes for distance reading was found in search; do not attribute any number to them.
- WCAG contrast ratios (4.5:1 text, 3:1 large text) and Apple HIG 44pt target were not fetched here; the Apple HIG page returned no body text to the fetch tool. Verify before citing.

## Q2. How do pantry apps present inventory, and what do people keep up with versus abandon?

### Takeaway
Apps that last reduce entry cost (barcode scan, batch scan, voice, defaults) and let you tick off or slide a used amount quickly; reviewers abandon apps requiring per-item expiry, quantity and location entry. Grocy is the precise-quantity reference design; no mainstream app was found that proposes a post-cook withdrawal.

### Cited Findings
- Pantry Check: custom locations (kitchen pantry, back pantry) with moves between them, quantities and expiration dates, a "% used" slider, barcode scanner with crowd-sourced database, expiring list, family sharing, shopping lists driven by usage and inventory, checked-out items go to Purchase History — [Pantry Check App Store](https://apps.apple.com/us/app/pantry-check-grocery-list/id966702368)
- Pantry Check complaints: no undo for inventory or shopping changes (accidental deletions); the %-used slider sits too close to the "finished" button; auto-assigned categories cannot be reviewed before adding; time-consuming initial setup — [Pantry Check App Store](https://apps.apple.com/us/app/pantry-check-grocery-list/id966702368)
- Reviews across pantry apps: manual entry of dates, quantities and locations is the main friction; one reviewer said setup took 5 to 10 minutes but was too tedious to repeat; another disliked stepping through items one by one to mark eaten/wasted/deleted; barcode scanning is the most praised feature; one asked for "expires in 3 months" shortcuts and voice add — [search aggregate of App Store reviews: Pantry Manager](https://apps.apple.com/us/app/pantry-manager/id512026829); [My Pantry Tracker](https://apps.apple.com/us/app/id1567647197)
- A Reddit commenter on a r/NoCodeSaaS pantry-app idea argued inventorying a fridge is too much life admin (single low-engagement comment, anecdotal) — [r/NoCodeSaaS mirror](https://redlib.ssps.io/r/NoCodeSaaS/comments/1ktd0qa/pantry_inventory_app/mtvej99/?context=3)
- Cooklist: imports purchases via grocery loyalty cards; items removed by tapping "remove", after which it asks whether to add to the shopping list; AI-estimated expiry; matches recipes to pantry. No automatic deduction when cooking was found — [Cooklist App Store](https://apps.apple.com/us/app/id1352600944)
- Grocy: min stock per product with optional auto-add to shopping list (v3.3.0, 2022; off by default; v3.3.1 fixed it only running on consume not open; v4.4.0 uses the purchase unit); per-product quick consume amount (default 1); separate quick open amount; opened entries consumed first; "treat opened as out of stock"; recipes can be consumed even with missing ingredients, using up any partial stock (v4.4.0, 2025-01) — [Grocy changelog](https://grocy.info/changelog)
- Grocy unit model: separate purchase, stock, consume and price units with conversions; stock unit is locked once stock exists unless a conversion exists (v4.6.0 2026-03 allows changing until the product has stock) — [Grocy changelog](https://grocy.info/changelog)
- Grocy users note pack-size friction: you must define pack size and several units per product to buy in packs and consume in pieces — [digitec.ch account](https://www.digitec.ch/en/page/wie-ich-meinen-kuehlschrankinhalt-digitalisieren-will-und-daran-scheitere-39565)
- Samsung Food: Food List shared with Family Hub screens; Food List drives meal plans prioritising near-expiry ingredients; purchases can auto-add at checkout with Samsung Food+. No post-cooking deduction documented — [Samsung IFA 2024 release](https://news.samsung.com/za/upgraded-samsung-food-raises-the-bar-for-food-experiences-at-ifa-2024)

### Inferences
- Confirm-after-cook withdrawal: I found no shipping app that proposes a reviewable post-cook deduction. Grocy's "consume recipe" is the closest, and it applies directly (with partial-stock using-up in v4.4.0), not as a reviewable proposal. The project's proposal-then-confirm design is therefore differentiated, not conventional; Pantry Check's "no undo" complaint argues for an undo or a visible ledger.
- Pantry Check's slider-next-to-"finished" complaint is a direct warning for a level selector (full/half/low/out): keep destructive "out" visually separated or confirm-by-undo.
- Quick consume defaults (Grocy) and "% used" sliders (Pantry Check) show two proven low-effort controls: a one-tap default decrement and a coarse slider. Level tracking for spices matches the slider precedent.

### Gaps
- NoWaste, KitchenPal, Fridgely, Out of Milk, Mealime and AnyList pantry were not examined; no evidence was gathered on their layouts.
- No controlled evidence found on quick-add fuzzy entry ("2 lemons") versus forms; only anecdotal review requests for voice and shortcuts. AnyList/Bring parse quantities in the add field per vendor claims, not verified here.
- Grocy's stock overview layout (table with columns, min-stock highlighting) was not read from docs; only changelog was.
- Abandonment evidence is anecdotal reviews, not usage data.

## Q3. How do shopping-list apps structure lists, and what do platform guidelines say about list editing?

### Takeaway
Leaders group by store aisle automatically with user-reorderable categories, cross items off in place, offer hide/clear of crossed items and a recents list for re-adding. Material provides a firm undo-snackbar pattern; Apple HIG detail could not be retrieved.

### Cited Findings
- AnyList: items auto-grouped into aisle categories (Dairy, Produce, Meat) that can be reordered or customised, auto-sort toggled per list; tap to cross off, tap again to restore; delete all crossed-off items or hide them; recently crossed-off and deleted items are remembered and re-added from a recents icon — [AnyList lists](https://anylist.com/lists); [AnyList help](https://help.anylist.com/topics/lists/favorite-items-recent-items-starter-lists)
- The Sweet Setup names AnyList its favourite grocery app; NerdWallet 2026 roundup names Bring! best overall — [The Sweet Setup](https://thesweetsetup.com/apps/anylist-favorite-grocery-shopping-app/); [NerdWallet](https://www.nerdwallet.com/finance/learn/best-grocery-list-apps)
- Crouton grocery list: from recipes, only needed ingredients; Reminders integration; checked items clear automatically after a short delay (2026.5); add ingredients while cooking — [Crouton App Store](https://apps.apple.com/app/crouton/id1461650987)
- Mela delegates groceries to Apple Reminders so the list works on devices without Mela; reviewer asks for select-all/none when adding — [Mela App Store](https://apps.apple.com/app/id1548466041)
- Pantry Check shopping lists: reusable, checked-out items move to Purchase History, drag reordering, custom locations at checkout — [Pantry Check App Store](https://apps.apple.com/us/app/pantry-check-grocery-list/id966702368)
- Material: touch targets at least 48dp; snackbars carry a single action, Undo is the recommended pattern, visible 4 to 10 seconds — [Android accessibility help](https://support.google.com/accessibility/android/answer/7101858); [Material snackbars](https://material.io/components/snackbars)

### Inferences
- "Restock pantry on purchase" was seen only in Cooklist (loyalty import), Samsung (Plus checkout) and Pantry Check (Purchase History); none of the mainstream list apps surveyed (AnyList, Mela, Crouton) was found to write back to a pantry. A tick-to-restock step with a default package size, labelled and editable, would be uncommon.
- Grouping by "reason" (for recipe X, below par) is not documented in any source here; aisle grouping is the evidenced norm. A reason chip per row is an option to reconcile both.
- Undo snackbar plus auto-clear delay (Crouton) is a proven alternative to confirm dialogs for list edits.

### Gaps
- Apple HIG on swipe actions, steppers, checkboxes: fetch returned no body; the SwiftUI patterns I could recall are not cited. Needs a direct read of developer.apple.com/design/human-interface-guidelines.
- Material 3 specific guidance on swipe-to-dismiss, checkboxes and steppers was not retrieved (only touch targets and snackbars).
- Bring!, OurGroceries, Listonic, Google Keep, Apple Reminders groceries, Paprika: layout, swipe and copy/share behaviours were not verified. Wirecutter's guide was not found; the roundups above are NerdWallet and Sweet Setup, and Listonic's own comparison pages are vendor-biased.
