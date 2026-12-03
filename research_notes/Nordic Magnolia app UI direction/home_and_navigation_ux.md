# Home screen, information architecture and navigation UX for recipe and home cooking apps

Scope note: web search and fetch surfaced mostly App Store listings, developer posts, Apple/Google docs and a few reviews. Pixel-level, top-to-bottom home screen descriptions were NOT recoverable for most apps (no screenshots viewable). Where I could not source a description I say so under Gaps rather than invent one. Apps with no usable evidence at all: Mob, Umami, Pestle, Cookpad, AnyList, Plan to Eat (UI), Mealime, Yummly, Pantry Check, NoWaste, the Magnolia app.

## What do the named apps' home screens show, in order, and which are praised?

### Takeaway
Reliable evidence exists for only a few apps. Mela and Crouton are praised for restraint and focused cook views, not for a rich home screen. Paprika's pantry tab is praised while its interface is called dated. NYT Cooking and Kitchen Stories are feed-led. Evidence on the rest is absent.

### Cited Findings
- Mela (iPhone): a tab bar moves between features; the recipe view is one column (image, description, ingredients, instructions). Under the title sit a source link, servings and time, then three yellow buttons: Cook, Groceries, Scale. The library holds All recipes, Favorites, a "Want to Cook" list and an automatic "Most Recent" list. On iPad a left sidebar holds categories and a Feeds section; iPad Pro and Mac use three columns (image and description, instructions, ingredients). The reviewer praises import with preview, RSS feeds as discovery, the focused cook mode, readable text and platform-specific design, and wants calendar meal planning. The review does not name the individual tabs. — [MacStories, Mela review](https://www.macstories.net/reviews/mela-an-elegant-and-innovative-recipe-and-cooking-app-for-iphone-ipad-and-mac/)
- Mela App Store reviewers are said to praise a bright yellow accent and clear, carefully laid out text; one complains the sidebar of sub-categories crowds the recipe page, and another asks for Liquid Glass and theming. (Secondhand search summary of App Store reviews.) — [Mela App Store](https://apps.apple.com/gb/app/id1548466041)
- Crouton won the 2024 Apple Design Award for Interaction. Developer Devin Davies: "I spent a lot of time figuring out what to leave out rather than bring in." He leans on platform conventions, and the cook view shows only the current step, ingredients and measurements including conversions, with timers built in. The goal is "how quickly can I get you back to preparing the meal, rather than reading?" The article does not describe Crouton's navigation. — [Apple Developer News, Crouton](https://developer.apple.com/news/?id=9x75y43e)
- Crouton MacStories review (Ryan Christoffel) calls it "elegant, modern", simple in a good way. Free tier limit reported as 20 recipes with a one-time unlock. — [MacStories, Crouton](https://www.macstories.net/reviews/crouton-review-an-elegant-modern-recipe-manager-and-cooking-aid/) (full text not retrieved; paraphrase via search snippet)
- Paprika 3: PopSci calls it the go-to organizer but says "the interface looks dated"; it is the only app in that roundup "with a useful dedicated pantry tab". Pantry items carry quantities, purchase and expiry dates, and can move to and from the grocery list; meal planner has day, week, month views; grocery list combines ingredients and sorts by aisle. — [PopSci](https://www.popsci.com/diy/recipe-apps/); [Paprika blog](https://paprikaapp.com/blog/2017/11/14/paprika-3-0-has-been-released-for-ios-and-macos/); [iPhone Life](https://iphonelife.com/content/save-recipes-create-meal-plans-build-grocery-lists-paprika-3)
- NYT Cooking: a design critique found the Recipe Box (saved items and grocery list) is not on the bottom bar, so users find the grocery list "by trial and error"; the author suggests a fifth tab. Search combines suggestions, sort, filter and results on one screen, which the critic found overwhelming. One App Store reviewer says the home screen "isn't updated often". The Times news app redesign keeps four bottom tabs with a swipeable section bar up top, and links out to the Cooking app for the recipe box. — [Pratt SI critique](https://ixd.prattsi.org/2023/02/design-critique-nyt-cooking-ios-app); [Nieman Lab](https://www.niemanlab.org/2024/10/the-new-york-times-redesigns-its-app-to-highlight-a-universe-beyond-just-news/) (student critique, 2023; not a professional review)
- Kitchen Stories: card-based home highlighting new and featured recipes; historically editor-curated, moving to a personalized feed per its 2022 rebrand. The paid tier searches by leftover ingredients. — [DesignRush](https://www.designrush.com/best-design/kitchen-stories); [Kitchen Stories business post](https://business.kitchenstories.com/en/post/kitchen-stories-serviert-personalisierte-user-experience-in-neuem-brand-design); [ScreensDesign showcase](https://screensdesign.com/showcase/kitchen-stories-easy-recipes) (search snippets only; the official "new app" post returned HTTP 410)
- Samsung Food (Whisk): pantry management is paid; reviewers note the meal plan calendar view was changed to a list view; Android Authority likes the app but calls the plan pricey ($6.99/mo or $59.99/yr) and dislikes ads. Plan to Eat's comparison says it is "not as customizable" but solid and largely free. — [Android Authority](https://www.androidauthority.com/samsung-food-3517054/); [Plan to Eat](https://www.plantoeat.com/?p=9210); [App Store](https://apps.apple.com/us/app/-/id1133637674)

### Inferences
- The apps reviewers love in this category (Mela, Crouton) win on the cook view and import, and are described as restrained. Nothing sourced says they have an elaborate home screen; their "home" is effectively the library. This supports a calm, library-first or plan-first home for Golden Bowl.
- The NYT critique is direct evidence that burying the shopping list inside another tab costs discoverability. Golden Bowl's four areas each earn a tab.

### Gaps
- No retrievable top-to-bottom home screen descriptions for Mob, Umami, Pestle, Cookpad, AnyList, Plan to Eat, Mealime, Yummly, Pantry Check, NoWaste, Magnolia, or for Mela, Crouton, Paprika beyond what is above. Would need Mobbin/Screens Design/Page Flows or direct app inspection (not accessible here).
- No Verge, Wirecutter, 9to5Mac, Club MacStories or Reddit threads were retrieved on home screens specifically.

## Which apps lead with "what can I make", and how is readiness presented?

### Takeaway
SuperCook makes readiness the whole product (pantry in, only matching recipes out, with a "missing one ingredient" filter). Cooklist uses a "Cook Now" toggle and a have-versus-need comparison. Reported weaknesses are repetition, bad substitutions and categorisation errors, which are fuzzy-matching problems Golden Bowl avoids with exact quantities.

### Cited Findings
- SuperCook: user builds a pantry from 2000+ ingredients in categories (voice dictation also works); it shows only recipes needing ingredients you have, over a database reported as 11M+ recipes from 18,000 sites; a "missing one ingredient" filter exists; removing an item updates results live. Complaints: repetition ("35, maybe 40" of the same recipes), no learning of what you cooked, limited dietary filters, one report of pantry data loss. Core matching free; premium for saving (price unverified). — [SuperCook App Store](https://apps.apple.com/app/id1477747816); [Macaron review](https://macaron.im/es/blog/supercook-recipe-generator-review-2026); [Trustpilot](https://www.trustpilot.com/review/supercook.com)
- Cooklist: Cook tab with a "Cook Now" toggle showing recipes made from what you have; compares "what we need versus what we have"; shopping list adds only missing items grouped by aisle (aisles not editable); expiry alerts and recipes that use soon-to-expire items; pantry fills via grocery loyalty-card import and barcode scan; adds an AI Chef. Complaints: substitution logic treats any fresh herb as a substitute for another; inventory categorisation errors; some filters paid; after-cook pantry update lists every possible ingredient and confuses. — [Cooklist App Store](https://apps.apple.com/us/app/id1352600944); [JustUseApp reviews](https://justuseapp.com/en/app/1352600944/cooklist-pantry-to-recipes/reviews)
- A smaller app, "Pantry: Recipe Manager", is described as showing how many of each recipe's ingredients you already have. — [App Store](https://apps.apple.com/app/id6741362522) (search snippet)
- Kitchen Stories Plus searches by leftover ingredients (paid). — see Kitchen Stories sources above.

### Inferences
- Observed readiness encodings across these apps: a binary filter (Cook Now), "missing exactly one" filter, and have/total counts. No source gave percent bars or sort orders in detail.
- For Golden Bowl, a natural presentation is a count ("4 of 5 on hand") plus an explicit named missing list, sorted by fewest missing, with a status dot plus text per invariant 8. Level-tracked items (spices) should count as present unless "out". Because cross-family conversion returns null, "unknown, ask" is a third state beside ready and missing. This is a design inference, not sourced.

### Gaps
- No source detailing percent, sort order or screenshots of SuperCook/Cooklist results lists. Samsung Food's readiness presentation not found.

## Navigation structure and platform guidance (HIG, Liquid Glass, Material 3)

### Takeaway
Both Apple and Google steer a four-section app to a bottom tab bar (phone) that adapts to a sidebar or rail on large screens. Apple adds: labels, no disabled tabs, search as an optional trailing tab, and a floating Liquid Glass bar that can host an accessory above it.

### Cited Findings
- HIG Tab bars (updated for Liquid Glass July and December 2025, art/terminology June 2026): tab bars are for navigation, not actions; keep them visible; fewer tabs are easier; avoid overflow "More"; "Don't disable or hide tab bar buttons, even when their content is unavailable. ... If a section is empty, explain why"; use single-word labels; badges only for critical information; avoid tab label colours similar to content backgrounds. On iOS the bar floats over content on Liquid Glass; with an attached accessory (like Music's MiniPlayer) it can minimise on scroll and the accessory moves inline; it can include a dedicated search tab at the trailing end. On iPadOS the bar sits at the top and can convert to a sidebar; if customisable, default to five or fewer. — [Apple HIG, Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars.md)
- HIG Search fields describes two styles of search tab: standard (opens a search landing page with the field at top) and button (separate button, focuses field and shows keyboard). WWDC26 session suggests a dedicated search tab suits global search, while per-tab search suits cases like a music library. — [HIG Search fields](https://developer.apple.com/design/human-interface-guidelines/search-fields.md); [WWDC26 session 292](https://developer.apple.com/videos/play/wwdc2026/292/)
- Android/Material 3: navigation bar for three to five same-level destinations; navigation rail is the large-screen counterpart; the bar becomes a rail as the window grows; a Material 3 Expressive note says the drawer is being deprecated in favour of an expanded rail. Sources differ on rail maximum (7 vs 8). — [Android Developers, layout and nav patterns](https://developer.android.com/design/ui/mobile/guides/layout-and-content/layout-and-nav-patterns); [SAP Fiori M3 guidance](https://www.sap.com/design-system/fiori-design-android/v26-4/components/m3-standard-components/navigation-rail/usage) (m3.material.io page returned only a title when fetched)
- NN/g: hidden navigation (hamburger) lowers discoverability and task success versus visible or combo navigation, worse on desktop than phone; tab bars struggle past five items; carousel tab bars hurt findability of unseen items. — [NN/g mobile navigation patterns](https://www.nngroup.com/articles/mobile-navigation-patterns/); [NN/g hamburger menus](https://www.nngroup.com/articles/hamburger-menus/) (a "20% discoverability drop" figure came via Smart Insights, unverified)
- Mela uses a tab bar on iPhone and sidebar plus three-pane on iPad and Mac. — MacStories link above.

### Inferences
- Golden Bowl's four areas plus home would be five items. HIG and NN/g both permit five, but "Home" competes with the four areas. Options: (a) four tabs where one of them is the home (e.g. Cook or Tonight) and the others are Recipes, Pantry, List; (b) five tabs with Home. Neither is sourced as best; (a) matches the "fewer tabs" preference.
- An empty tab must stay present with an explanatory empty state (HIG), which is directly relevant to a new library.
- Desktop (it is a web app on Netlify): use a left sidebar or rail at wide widths and the bottom bar on narrow ones, mirroring Mela and the HIG/Material adaptive guidance. A persistent search field in the sidebar header is the web analogue of the search tab.

### Gaps
- Large-title guidance for content apps and the Material 3 bar's exact text were not retrieved. No evidence on which phone nav pattern users prefer specifically in cooking apps.

## Greeting and editorial voice versus utility first

### Takeaway
Evidence is thin. Time-of-day greetings are a common cheap personalisation (Spotify's "Good evening"), with the documented complaint that a clock rule can feel wrong. I found no study showing which users prefer.

### Cited Findings
- Spotify's home pairs a time-of-day greeting with familiar content on top and recommendations below. — [BGR](https://www.bgr.com/tech/spotify-home-screen-update-brings-personalized-shortcuts/); [Spotify Newsroom](https://newsroom.spotify.com/tag/good-evening/)
- A Samsung forum user complained that a fixed greeting said "Good morning" at bedtime, and asked for context-aware greetings. — [Samsung Community](https://r2.community.samsung.com/t5/Galaxy-S/Please-Make-Now-Brief-Smarter-by-Syncing-with-Modes-and-Routines/td-p/20753001) (anecdote)
- Developer Davies frames Crouton's quality as subtraction and speed back to the task, not copy. — Apple Developer News link above.

### Inferences
- Because the app is single user with exact data, a greeting works best as one line whose words carry information ("Tonight: paprikash, 1 item short") rather than decoration. This is inference, not sourced.

### Gaps
- No designer commentary or user preference evidence on greetings in cooking apps; Mealime, Mob, Yummly voice not retrieved.

## Cook in progress, timers, Live Activities, widgets

### Takeaway
Apple frames Live Activities for tasks with a clear start and end and short to medium duration, which fits a cook. Crouton is reported to have added Live Activities support quickly; official sources do not confirm it.

### Cited Findings
- HIG Live Activities: use for tasks or events with a clear start and end; the WWDC example is a timer showing name and remaining time; remove the Lock Screen presentation soon after the activity ends; the Dynamic Island removes it immediately; do not add elements that draw attention to the island; 4 KB data limit; custom background colour not allowed in the island. — [HIG Live Activities](https://developer.apple.com/design/human-interface-guidelines/live-activities.md); [ActivityKit docs](https://developer.apple.com/documentation/activitykit/displaying-live-data-with-live-activities.md)
- Product Hunt reviewers say Crouton added Live Activity support soon after release and offers tap-a-time-in-recipe to start a timer; an App Store note mentions a timer crash fix. — [Product Hunt](https://www.producthunt.com/products/crouton/reviews) (user comments)
- Apple's Crouton article says Live Activities on Apple Watch were being explored, which conflicts mildly with the user claim above. — Apple link above.
- HIG tab bar accessory (MiniPlayer pattern) is a native model for a persistent "now cooking" strip above the tab bar. — HIG Tab bars link above.

### Inferences
- A web app on Netlify cannot ship Live Activities or Dynamic Island. The portable equivalent is a persistent "Now cooking" strip above the nav (step, running timers by target timestamp) plus the Screen Wake Lock, modelled on the MiniPlayer accessory. Inference.

### Gaps
- Whether Crouton, Mela or others actually surface a resume card on their home screen: unconfirmed. Widget behaviour of recipe apps not found.

## Type-led, image-light apps staying alive

### Takeaway
Little direct commentary found. Sourced evidence points to accent colour, typographic clarity and useful automatic lists rather than photography.

### Cited Findings
- Mela's yellow accent and clear text are cited as what makes it distinctive; it also generates a "Most Recent" list and a "Want to Cook" list automatically. — [MacStories](https://www.macstories.net/reviews/mela-an-elegant-and-innovative-recipe-and-cooking-app-for-iphone-ipad-and-mac/); [Mela App Store](https://apps.apple.com/gb/app/id1548466041)
- HIG warns against tab label colours that resemble bright content backgrounds. — HIG Tab bars link above.

### Inferences
- Liveness without images can come from state: counts, status dots, timers, "last cooked" dates and stock levels. Golden Bowl's derived data supplies these natively.

### Gaps
- No designer teardown of Crouton, Paprika or AnyList typography found.

## First-run and empty states

### Takeaway
General guidance is consistent: an empty state is an invitation with one primary action, not an error or a tutorial. No recipe-app-specific evidence retrieved.

### Cited Findings
- Empty states should drive one action with a primary button, avoid dead ends, not look like errors, and use a heading plus a motivation line; limit first-session tutorials to one hint or dismissible banner. Sources disagree on whether demo content helps. — [Smashing Magazine](https://smashingmagazine.com/2017/02/user-onboarding-empty-states-mobile-apps); [LogRocket](https://blog.logrocket.com/ux-design/empty-state-ux); [UXPin](https://www.uxpin.com/studio/blog/ux-best-practices-designing-the-overlooked-empty-states/) (blog-grade sources, some pre-2021)
- HIG: if a section is empty, explain why rather than hiding the tab. — HIG Tab bars link above.
- Mela reviewer wanted a curated starter list of feeds, a first-run gap. Crouton free tier caps at 20 recipes. — MacStories links above.
- Paprika and Mela import (including 67 Paprika recipes) as the fastest route to a populated library. — MacStories Mela link.

### Inferences
- For a single-user app that Claude fills over MCP, the empty state can name both routes: add by hand, or ask Claude to add one. Seed fixtures (paprikash) can serve as optional demo content.

### Gaps
- No sourced first-run flows from Mealime, Mob, AnyList, Plan to Eat, Cookpad, Yummly.
