# Pick: one recipe at a time, yes or no

Decided with the owner on 17 and 18 December 2026, three rounds of grilling, every
recommendation accepted, plus one addition from the owner: a large drawing centered above
each candidate. Vocabulary in `CONTEXT.md` under Recipes (cuisine) and Picking (pick,
candidate, pass). Tracker: Plane BOWL-22 (the data and the MCP side) and BOWL-23 (the
page), both under the epic BOWL-1.

## Problem Statement

Choosing what to cook is a scroll through a list, and the list is only what the house
already owns. There is no way to say "a Thai dinner" or "something with the chicken
thighs" and be shown one thing at a time until one feels right. The owner wants the
Tinder motion: one candidate, yes or no, the next one appears, and never a wall of
titles. And "any region or country" cannot be answered from a library of four recipes, so
the thing that knows cuisines, the owner's Claude, has to be able to fill the deck
without the app growing an AI of its own.

## Solution

A **pick** is a page that deals **candidates** one at a time. It opens with one narrowing
sentence whose bold words are pressable: "Pick a **dinner**, from **anywhere**, using
**anything**." Then the first candidate: a large drawing of a kitchen thing centered at the
top, the title as the sentence, one honest line (what is short, how long, when last
cooked), and the words `Yes · No · More`. Right is yes and left is no, by swipe on a phone
and by arrow key on a laptop; the words are always there too.

Candidates come from the library first, readiest first. When the deck runs out, or when
the owner names a cuisine the library does not have, the page offers a handoff: "Ask
Claude for five Thai dinners." Claude writes them and saves each with origin `candidate`
and its cuisine. Candidates stay out of the library (Tonight, the week, Recipes, search,
and `recipe_list` over MCP) until the owner says yes, which promotes one to origin
`claude`. A no on a Claude candidate deletes it; a no on a library recipe is a **pass**,
remembered on this device for seven days. Unanswered candidates are listed under a quiet
"Candidates" line on Home, with clear, only while any exist.

The app stays deterministic. The deck order, the filters and the readiness line are
computed in core from the same gap analysis as everything else. The only new thing Claude
is asked to do is write recipes, which it already does.

## User Stories

### Narrowing

1. As the owner, I want to open a pick for dinner from Home with one press, so that choosing starts where deciding starts.
2. As the owner, I want to narrow the pick by category, from the categories the library actually has plus "anything", so that I am never dealt an empty deck by a choice.
3. As the owner, I want to narrow by cuisine from the cuisines my recipes carry, so that "Italian tonight" is one press.
4. As the owner, I want to type a cuisine the library does not have yet, so that "Thai" is possible before I own a Thai recipe.
5. As the owner, I want a typed cuisine with nothing to deal to read "Nothing Thai in the book yet. Ask Claude for five Thai dinners", so that the gap turns into one press.
6. As the owner, I want to narrow by a pantry item I have in stock, typed with suggestions as I go, so that "something with the chicken thighs" is quick.
7. As the owner, I want the three or four items I have the most of, relative to their low mark, offered as examples under the item input, so that "use this up" is a press away without a surplus feature.
8. As the owner, I want the item choice to offer only in-stock items, so that I cannot pick something I do not have.
9. As the owner, I want the narrowing kept in the address, so that a pick for a day, a cuisine or an item is a link I can come back to.
10. As the owner, I want a pick started from a day of the week to have its category fixed to dinner, so that the day gets a dinner.

### Dealing

11. As the owner, I want candidates dealt readiest first, ties broken by least recently cooked, then title, so that the first candidate is one I could start on now.
12. As the owner, I want each candidate to show a large drawing of a kitchen thing centered above the title, so that the deck has a face and each candidate is recognisable at a glance.
13. As the owner, I want each candidate's line to say what is short first, then the time, then when I last cooked it, so that the honest part comes first.
14. As the owner, I want the cuisine left out of the line when I filtered by it, so that the line does not tell me what I just said.
15. As the owner, I want a quiet count of how many candidates remain, so that I know the deck is finite.
16. As the owner, I want "More" to unfold the ingredients as prose with the short ones flagged, serves and times, and the first sentence of the provenance, in place, so that I can look closer without leaving the pick.
17. As the owner, I want "Less" to fold it back with Yes and No where they were, so that looking does not cost my place.
18. As the owner, I want to swipe right for yes and left for no on the phone, following the finger and snapping back if I let go early, so that the motion is the one everyone knows.
19. As the owner, I want the right and left arrow keys to do the same on a laptop, and never single letters, so that typing in the narrowing sentence is safe.
20. As the owner, I want the words Yes, No and More always present, so that nobody has to know the gesture.

### Yes and no

21. As the owner, I want yes on a library recipe to open the recipe page, so that setting a day, starting to cook and adding the shortfall to the list are where they already live.
22. As the owner, I want yes on a pick started from a day to set that day's dinner at the recipe's servings and return me to the week, so that the day is done in one motion.
23. As the owner, I want yes on a Claude candidate to promote it into the library with origin claude before anything else, so that what I chose is mine.
24. As the owner, I want no on a library recipe to pass it for seven days on this device, so that the deck stays fresh without the app learning my taste.
25. As the owner, I want no on a Claude candidate to delete it, so that what Claude wrote for a pick and I turned down does not pile up.
26. As the owner, I want the end of the deck to read "That is everything from the book" with "Ask Claude for five more" and "Start over", so that I can refill or deal the passes again.

### Claude

27. As the owner, I want the handoff to open Claude with the request written: write five candidates for this category, cuisine and item, that use what the pantry has, saved with origin candidate and the cuisine, with nothing set and nothing listed, so that I do not explain.
28. As the owner, I want Claude's candidates to appear in the pick when I come back, so that the loop closes in the app.
29. As the owner, I want candidates hidden from Tonight, the week, "or cook", the Recipes prose, search and the Sunday plan, so that a half-approved recipe is never proposed as dinner.
30. As the owner, I want `recipe_list` over MCP to hide candidates unless asked with `includeCandidates`, so that Claude's rule is the app's rule.
31. As the owner, I want `recipe_get` to return a candidate by id, so that the handoff can refer to one.
32. As the owner, I want `recipe_save` to take a cuisine and the origin candidate, so that Claude can fill the deck.
33. As the owner, I want a quiet "Candidates" line on Home, listing unanswered candidates with "pick" and "clear", only while any exist, so that nothing waits unseen and nothing expires by a rule I would have to remember.

### Cuisine

34. As the owner, I want a recipe to carry a cuisine, named the way a cook would say it, so that "from Hungary" means something.
35. As the owner, I want to set the cuisine on the recipe form as an editable word, so that the four I have can be filled in by hand.
36. As the owner, I want recipes with no cuisine dealt under "anywhere", so that an unlabelled recipe is not lost.

## Implementation Decisions

- **Cuisine on the recipe.** A nullable free-text field on the recipe, in the shared Zod shape, the schema, the REST body, the MCP `recipe_save` input and the recipe summary. The four seeded recipes get Hungarian, Italian, American and American. The recipe form shows it as an editable word in the facts sentence ("from anywhere" when empty).
- **Origin gains `candidate`.** The recipe origin enum becomes manual, claude, imported, candidate. The recipes service's list hides candidates unless `includeCandidates` is passed; get, save and delete work on them as on any recipe. A new service method promotes a candidate: origin becomes claude, nothing else changes. REST exposes it as a POST on the recipe. No new MCP tool: the owner's yes is in the app.
- **List filters.** The recipes service's list also takes `cuisine` (case-insensitive equality) and `using` (a pantry item id: a recipe whose ingredient links to it). Both are passed through REST and MCP.
- **The deal is in core.** One pure function takes recipe summaries with gaps, the cook log, the narrowing (category, cuisine, item) and the pass list, and returns the deck in order: readiness rank (ready, then unsure, then short by how many short), then least recently cooked (never cooked first), then title. Core also owns the dealt line's words. The page never sorts.
- **The dealt line.** Readiness in the house's words ("Ready.", "Short the paprika and the wax peppers.", "Probably fine. Check the lard."), then the total time as written on the recipe, then "Last cooked in November" when the log has it. Cuisine is appended only when the pick is not narrowed by cuisine.
- **The drawing.** The recipe category's drawing from the existing set (pot, egg cup, lunchbox, cookie, cupcake, loaf, mortar), rendered at 72px, centered above the title. The candidate block as a whole is centered, the one centered thing in the app, so a dealt recipe reads as one object. No box, no shadow, no photograph. This amends the design system's rule that drawings sit small beside a heading; the amendment is written into section 7a.
- **The page.** `/pick`, with the narrowing in the query: `for` (a category or `any`), `from` (a cuisine or `anywhere`), `using` (a pantry item id), `day` (a date, which fixes `for` to dinner and makes yes set the day). The page fetches the recipe list with readiness and candidates included, and the recent cook log. Narrowing words rewrite the query in place. The candidate is a block under the narrowing sentence; Yes, No and More are words under it; a quiet "4 more" under those.
- **Passes.** Local storage, a map of recipe id to the time of the pass, entries older than seven days ignored and pruned on read. "Start over" empties it. A deleted candidate needs no pass.
- **Swipe.** Pointer events on the candidate block: a horizontal move past 72px with less vertical travel is yes to the right and no to the left; the block follows the finger with a translate and snaps back in 160ms when released early. Reduced motion turns the follow off. Arrow keys do the same when no input has focus.
- **Entry points.** Home, after the Tonight actions: "or pick one". Each day's acts line in the week: "pick", which opens the pick with that day. A pantry item's page: "Cook with this", which opens the pick narrowed to that item.
- **The handoff.** A fifth prompt, `pick_more`, with arguments for category, cuisine, item and count (default five). It asks Claude to write that many recipes that fit, mostly from what the pantry has, to call `recipe_save` for each with origin candidate and the cuisine set, to set no dinner and add nothing to the list, and to say when they are ready. The handoff link carries the arguments. Served by `/mcp` like the other four.
- **Home's Candidates line.** Home already fetches the recipe list with readiness; it now asks for candidates too and splits them out locally, so Tonight, the week and the Recipes prose see only the library. Under Recipes, while any candidate exists: "Candidates: Pad kra pao, Larb and 3 more. Pick · clear." Clear deletes them all after a Confirm in place.
- **ADR 0001 is amended, not replaced.** Claude writing candidates on request is the same decision applied to a new case: a link out, a write back over MCP, no AI in the app.

## Testing Decisions

A good test asserts what the owner would see: the order of the deck, the words of the
line, what the list returns, never how it was computed.

- **Core** (`src/core/__tests__/pick.test.ts`): the deal's order across ready, unsure and short recipes; least recently cooked breaking ties, never cooked first; passes excluded; category, cuisine and item filters; candidates included; the dealt line's words with and without a cuisine filter and with and without a last cook. Prior art: `pantry.test.ts` for gap fixtures, `withdraw.test.ts` for ordering assertions.
- **Services** (`src/server/__tests__/recipes.test.ts`): list hides candidates by default and shows them with the flag; list filters by cuisine and by item; promote changes only the origin; save keeps a cuisine; the summary carries it. Prior art: the existing save and list tests in the same file.
- **MCP** (`src/server/__tests__/mcp.test.ts` if present, else the services tests): `recipe_list` default excludes candidates; `recipe_save` with origin candidate and a cuisine round-trips.
- **The page** is verified in the browser at 375 and 1200: the narrowing words, a full deal to the end, swipe and arrows, yes from a day setting the day, a pass surviving reload, a typed cuisine with nothing in the book showing the handoff.

## Out of Scope

- Learning from passes. A pass hides; it never ranks.
- A corpus of recipes in the repo, or any recipe API. Claude writes candidates.
- Cuisine drawings. The category drawing is used; a drawing per cuisine would be a set of its own.
- "No, because" narrowing mid-deck (deal, then narrow). A second wave once the first is in use.
- A surplus or use-it-up feature. The item examples are a ranking of in-stock items by fill against par, nothing more.
- Candidates expiring on their own. The app has no clock; the Candidates line is the clock.
- Syncing passes between devices.

## Further Notes

The pick is the first page that centers anything. Section 7a of the design system is
amended to allow one large drawing above a candidate, and section 6 gains the page. The
motion list in section 8 gains the swipe follow and its snap back.
