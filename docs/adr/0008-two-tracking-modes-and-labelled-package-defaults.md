# Pantry items are tracked by quantity or by level, and stock entry may assume a typical package size

The strict reading of "never guess" would have every pantry item in grams or millilitres and
ask the owner for a number on every restock, which is how a pantry app gets abandoned. We
decided on two tracking modes. Quantity-tracked items (produce, meat, dairy, baking staples,
frozen, lunch and snack goods) hold a number in a base unit plus a package (what one bottle,
bag, head or dozen contains), so "half a bottle" is accepted and converted. Level-tracked items
(spices, condiments, oils and vinegars) hold only full, half, low or out, are never deducted by
a cook, and show up in the withdrawal plan as a glance-and-tap group. Default mode comes from
category; any item can be flipped. Typical package sizes come from a built-in table matched by
name then category, shown as a labelled assumption the owner can correct and recorded in the
adjustment's note. This bends invariant 3 on purpose: recipe amounts still never convert across
families and no density is ever guessed; a package default is visible, not silent. Decided 2026-12-02.
