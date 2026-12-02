# Recipes and pantry items use slugs as primary keys, fixed at creation

UUIDs would be the default. Slugs were chosen so URLs are readable and MCP calls are legible in
a Claude transcript: `pantry_adjust("yellow-onion", ...)` reads better than a UUID. The cost is
renaming: a title may change freely, but the slug never does. If a slug is truly wrong the row is
deleted and recreated, and the cook log keeps its denormalised title. Decided 2026-12-02.
