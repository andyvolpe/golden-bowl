# Dinner calendar

Decided with the owner on 2 December 2026, thirteen questions, all accepted. Vocabulary in
`CONTEXT.md` under Calendar.

## Problem Statement

The owner can only say what is for dinner tonight, and only on one device. There is no way
to set the week, to see it on the phone, or for Claude to propose a week that the app then
shows. Past nights are in the cook log but nowhere near the plan.

## Solution

A **dinner** is a recipe, or a note such as "out", set for one date. One per date, stored on
the server, so every device and Claude see the same week. The **calendar** on Home shows the
rolling week ahead as one line per day, pressable to set, and the seven days behind filled
from the cook log. Today's dinner is what Tonight talks about; the local "planned for
tonight" goes away. One line adds the week's merged shortfalls to the shopping list.

## User Stories

1. As the owner, I want to set a recipe for a coming day, so that the week is decided once.
2. As the owner, I want to set a note for a day ("out", "leftovers"), so that a night with nothing to cook still reads as settled.
3. As the owner, I want to see the next seven days as lines on Home, so that I know what is coming without a calendar grid.
4. As the owner, I want each day to say whether its dinner is ready or short, so that I know what to buy.
5. As the owner, I want one action that adds everything short for the week to the list, merged by item.
6. As the owner, I want Tonight to be today's dinner when one is set, with Start cooking using its servings.
7. As the owner, I want to set a day's dinner from the recipe page, carrying the servings shown there.
8. As the owner, I want to clear a day.
9. As the owner, I want past days to show what the cook log says was cooked, and quietly what had been set when they differ.
10. As the owner, I want the days behind folded under "Earlier" so the week ahead comes first.
11. As the owner's Claude, I want to list, set and clear dinners over MCP, so that I can propose a week and the owner sees it in the app.
12. As the owner, I want a dinner set with a recipe the book does not have refused, so that a typo never books a dinner that cannot be cooked.
13. As the owner, I want setting a dinner while offline to fail with a message rather than queue, so that a replay never overwrites one Claude set meanwhile.
14. As the owner, I want finishing a cook to leave the day's dinner in place, so that the calendar is intent and the cook log is the record.

## Implementation Decisions

- **Dinner** shape in core types: `date` (a plain calendar date, `YYYY-MM-DD`), `recipeId` nullable, `servings` nullable (empty means the recipe's own), `note` nullable, plus `title` resolved from the recipe for output. Input requires a recipe or a note.
- Dates are the device's local calendar date. The server stores the string and never converts it. MCP defaults, when Claude passes no range, are the seven days behind and ahead of the server's UTC date, and the tool description says so.
- One `dinners` table keyed by date, recipe reference set null on delete, `updated_at`. Setting a date replaces the row; clearing deletes it. No ledger: a dinner is intent.
- One dinners service behind both transports: `list({ from, to })`, `set(input)` (NotFound for an unknown recipe), `clear(date)`. REST: `GET /api/dinners?from&to`, `PUT /api/dinners/:date`, `DELETE /api/dinners/:date`. MCP: `dinner_list`, `dinner_set`, `dinner_clear`. The `plan_week` prompt tells Claude to call `dinner_set` for each night on a yes.
- `Gap` gains `pantryItemId` so a merged shortfall can carry the link to its shopping line. The merge is a pure function in core, `mergeShortfalls(gaps)`: groups by pantry item (or ingredient name when untracked lines are ever passed), sums numeric shortfalls in the same unit, keeps a manual or unitless line once with a null shortfall, ignores optional lines and lines that are not short.
- The week view on Home is composed in the UI from three reads it already has or can make: dinners for the range, recipes with readiness gaps, and the cook log since seven days ago. A dinner at other than the recipe's servings fetches gaps for that count.
- Pressing a day opens the same typed line with the same suggestions, recipes only, plus the three readiest recipes as words; text that matches no recipe becomes the day's note. A set day also offers Clear. Leftovers are a note of the form "Leftovers of X", offered as a word when the night before has a recipe set (or, for today and tomorrow, when the cook log has a cook in the last three days); no recipe id is stored, so nothing is checked or shopped for, and a leftovers day offers a link to open X.
- The local storage key `gb.tonight` and its helpers leave the sentence UI. The classic UI keeps using it; it is a backup and is not changed.
- No offline queue for dinners.

## Testing Decisions

- Core: `mergeShortfalls` in `src/core/__tests__/pantry.test.ts`, with the paprikash fixture (duplicate pantry lines, a manual line) plus a second recipe sharing an item, asserting sums, the null for manual, and that optional and ready lines drop out.
- Services (PGlite): `src/server/__tests__/dinners.test.ts`: set then list in range order, replace on the same date, clear, NotFound for an unknown recipe, BadRequest for neither recipe nor note, title resolved, recipe deletion leaves the dinner with a null recipe.
- Transports: one REST case in `api-handler.test.ts` and one MCP case in `mcp-server.test.ts`, as the shopping ones are done.
- UI is checked by hand in the browser pane at 375px and 1200px.

## Out of Scope

- Sequencing stock through the week (dinner A eating what dinner B needs).
- Meal slots other than dinner.
- A month grid or a separate calendar page.
- Auto filling a week in the app. Claude proposes; the app stores.

## Further Notes

The glossary reserves "plan" for the withdrawal plan, so the calendar entry is a dinner and
the copy never says plan for it.
