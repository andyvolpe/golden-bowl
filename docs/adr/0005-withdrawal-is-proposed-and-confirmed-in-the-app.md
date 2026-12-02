# A cook's withdrawal is proposed, then confirmed in the app, never applied silently

Finishing a cook could deduct ingredients automatically. Instead the app builds a withdrawal
plan (scaled, converted, duplicate lines merged, capped at stock, out-of-stock rows unchecked)
and shows it for confirmation; only confirmed lines become adjustments. One extra tap per cook,
bought in exchange for an inventory the owner believes. Prototype testing also showed that
restocking only the items a cook drew down, rather than everything low, is the difference
between a three-line and a seventeen-line shopping list. See docs/ARCHITECTURE.md, section 5.
