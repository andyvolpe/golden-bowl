# The app contains no AI and no commerce integration

The app could call the Anthropic API for "what can I make" and an Instacart SDK for ordering,
as the first prototype did from inside a Claude artifact. We decided instead that the app is a
deterministic inventory and cooking tool that exposes an MCP server, and that the owner's own
Claude, with the Instacart connector already on that account, does the reasoning and the
ordering. This removes two API keys, a recurring bill, and all prompt maintenance from the
repo, and means the app never degrades when Claude is unavailable. The cost is that "what can I
make" means switching to Claude rather than staying in the app. See docs/ARCHITECTURE.md, sections 1 and 12.

## Amendment, 18 December 2026: Claude fills the pick

The pick (docs/specs/pick.md) deals recipes one at a time for any cuisine, and four recipes
cannot answer "Thai". We considered a recipe corpus in the repo and a recipe API, and chose
neither: the end of the deck is a handoff that asks the owner's Claude to write five candidates
and save them over MCP with origin `candidate`. The app deals them, hides them from the library
until the owner says yes, and deletes the ones turned down. Same decision, new case: a link out,
a write back, no AI in the app.
