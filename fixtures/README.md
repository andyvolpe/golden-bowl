# Fixtures

Seed data and test corpus, taken from the prototype.

- `raw/recipes.ndjson`, `raw/pantry.ndjson`: verbatim export of the prototype's collections
  (4 recipes, 77 pantry items). Read-only source material; never edit.
- `recipes.json`: array of recipes in the shared `RecipeInput` shape (no timestamps), origin
  `imported`, with step `ingredientPositions` assigned by hand.
- `pantry.json`: array of pantry items in the shared `PantryItem` shape (no `updatedAt`), with
  tracking mode and package filled in. Spices and condiments are level items; for those, `qty`
  holds the starting level (1 full, 0.5 half, 0.25 low, 0 out) in packages and `par` is 0.25.

## Rebuild

```
npx tsx scripts/transform-fixtures.ts
```

Deterministic. Prints a table of every pantry item with its category, mode, quantity, unit, and
package. The hand assignments of step ingredients live in `STEP_INGREDIENTS` in
`scripts/transform-fixtures.ts`.

## Seed

```
node --env-file=.env --import tsx scripts/seed.ts   # Neon, needs NETLIFY_DATABASE_URL (npm run seed)
npx tsx scripts/seed-pglite.ts                      # in-memory PGlite, no database needed
```

Both run the migrations, then add each pantry item with source `seed` and client id
`seed:<id>` (so a re-run writes nothing new), then save each recipe.

## Best fixture

`chicken-paprikash` is the best test fixture in the repo. It has count units (garlic cloves,
tomatoes, bay leaves, wax peppers), cross-family amounts (tbsp of salt against a gram pantry
item), duplicate pantry lines across recipes, and stock that runs out (no paprika, no wax
peppers, no lard on hand). Reach for it before inventing data.
