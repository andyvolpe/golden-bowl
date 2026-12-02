# The app contains no AI and no commerce integration

The app could call the Anthropic API for "what can I make" and an Instacart SDK for ordering,
as the first prototype did from inside a Claude artifact. We decided instead that the app is a
deterministic inventory and cooking tool that exposes an MCP server, and that the owner's own
Claude, with the Instacart connector already on that account, does the reasoning and the
ordering. This removes two API keys, a recurring bill, and all prompt maintenance from the
repo, and means the app never degrades when Claude is unavailable. The cost is that "what can I
make" means switching to Claude rather than staying in the app. See docs/ARCHITECTURE.md, sections 1 and 12.
