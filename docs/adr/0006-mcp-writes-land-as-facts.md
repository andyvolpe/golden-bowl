# Writes arriving over MCP land as facts, confirmed in chat, not as proposals

ADR 0005 confirms a cook's withdrawal in the app. A write from Claude (`pantry_adjust`,
`recipe_save`) could likewise be held as a proposal for in-app approval. We decided it lands
directly: the owner's "yes" in the Claude conversation is the confirmation, and the adjustment's
source is recorded as `mcp` so every Claude-made change is distinguishable and reversible via
the ledger. A proposals queue would add an entity and a second tap without adding trust.
Decided 2026-12-02.
