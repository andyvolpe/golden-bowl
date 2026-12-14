/**
 * The line drawings: one ink, 1.5 stroke on a 24 grid, round caps and joins, drawn a little
 * off true so they read as a hand and not a glyph. They are marks beside words, never
 * controls, and they take the colour of the text they sit by (currentColor).
 *
 * Each entry is a list of path data. Dots are `h.01` segments, which the round cap renders.
 */
export const ICONS = {
  /** Tonight: the bowl, steam curling. */
  bowl: [
    'M4.2 11.3c5.2-.5 10.4-.5 15.6 0 .1 4.6-3.2 7.6-7.8 7.6S4.1 15.9 4.2 11.3z',
    'M9.2 20.6c1.9.3 3.7.3 5.6 0',
    'M10.3 8.4c-.9-1.1.9-2.1-.1-3.3',
    'M13.9 8.1c-.9-1.1.9-2.1-.1-3.3',
  ],
  /** Week: a calendar page, hung on two rings. */
  calendar: [
    'M5.2 6.9c4.6-.4 9.1-.4 13.7 0 .3 4.2.3 8.4-.1 12.6-4.5.4-9 .4-13.5 0-.4-4.2-.4-8.4-.1-12.6z',
    'M8.6 4.2v4.3M15.5 4.2v4.3',
    'M5.4 10.6h13.3',
    'M8.3 13.6h.01M11.9 13.6h.01M15.5 13.6h.01M8.3 16.6h.01M11.9 16.6h.01',
  ],
  /** List: a basket with a handle. */
  basket: [
    'M8.6 9.6c0-3.1 1.6-5.2 3.4-5.2s3.4 2.1 3.4 5.2',
    'M4.2 9.6c5.2-.4 10.4-.4 15.6 0l-1.7 9.4c-4.1.3-8.1.3-12.2 0z',
    'M8.6 9.6l.7 9.4M15.4 9.6l-.7 9.4',
    'M5.1 14.4c4.6.3 9.2.3 13.8 0',
  ],
  /** Pantry: a jar with a label. */
  jar: [
    'M8.2 5c2.5-.3 5.1-.3 7.6 0v2.2H8.2z',
    'M7.4 7.2c-1.1 1.4-1.7 3-1.7 4.8v5.6c0 1.4 1 2.4 2.4 2.4h7.8c1.4 0 2.4-1 2.4-2.4V12c0-1.8-.6-3.4-1.7-4.8',
    'M9.1 11.6c1.9-.2 3.9-.2 5.8 0v4c-1.9.2-3.9.2-5.8 0z',
  ],
  /** Recipes: an open book. */
  book: [
    'M12 6.6c-2.1-1.6-4.8-2.1-7.9-1.6v13c3.1-.5 5.8 0 7.9 1.6 2.1-1.6 4.8-2.1 7.9-1.6V5c-3.1-.5-5.8 0-7.9 1.6z',
    'M12 6.8v12.4',
    'M6.8 9.6c1.3-.2 2.5-.1 3.6.3M13.6 9.9c1.1-.4 2.3-.5 3.6-.3',
    'M6.8 12.6c1.3-.2 2.5-.1 3.6.3M13.6 12.9c1.1-.4 2.3-.5 3.6-.3',
  ],
  /** Dinner and the method: a pot on the heat, steam rising. */
  pot: [
    'M5.2 10.4c4.5-.4 9.1-.4 13.6 0v5.6c0 2-1.5 3.4-3.5 3.4H8.7c-2 0-3.5-1.4-3.5-3.4z',
    'M5.2 12.6H3.2M18.8 12.6h2',
    'M6.4 10.3c0-1 .6-1.6 1.6-1.6h8c1 0 1.6.6 1.6 1.6',
    'M10.9 8.6c0-1 .5-1.5 1.1-1.5s1.1.5 1.1 1.5',
    'M10.1 4.9c-.7-1 .7-1.7 0-2.8M14.1 4.9c-.7-1 .7-1.7 0-2.8',
  ],
  /** Produce: an apple with its leaf. */
  apple: [
    'M12 8.2c-3-1.6-6 .4-6 4.4s2.4 7 4.5 7c.7 0 1-.3 1.5-.3s.8.3 1.5.3c2.1 0 4.5-3 4.5-7S15 6.6 12 8.2z',
    'M12 8.2c0-1.5.5-2.6 1.6-3.6',
    'M13 6c2-1.2 4.2-.8 5.6 1-1.8 1.4-4 1-5.6-1z',
  ],
  /** Meat: a drumstick, the meat tapering into the bone, the bone ending in its knuckle. */
  drumstick: [
    'M10.4 11.9c-1.5-3.3.6-7.3 4.6-7.5 3.3-.2 6 2.6 5.6 5.9-.3 2.6-3.6 3.6-8.3 3.3',
    'M10.4 11.9l-4 4M12.3 13.6l-4 4',
    'M6.4 15.9c-1.4-.8-3 .1-3 1.5 0 .8.6 1.4 1.4 1.5-.1.8.5 1.5 1.4 1.6 1.4.1 2.9-1.5 2.1-2.9',
  ],
  /** Dairy: a milk bottle. */
  milk: [
    'M9.6 3.6h4.8v3.5l1.6 3.1v8.9c0 .8-.7 1.5-1.5 1.5H9.5c-.8 0-1.5-.7-1.5-1.5v-8.9l1.6-3.1z',
    'M8.2 13.2c1.3-.8 2.5-.8 3.8 0s2.5.8 3.8 0',
  ],
  /** Frozen: a snowflake, six arms, each feathered. */
  snowflake: [
    'M12 3.6v16.8M4.7 7.8l14.6 8.4M4.7 16.2l14.6-8.4',
    'M12.0 6.6l-1.3 -1.2M12.0 6.6l1.3 -1.2M16.7 9.3l0.4 -1.8M16.7 9.3l1.7 0.6M16.7 14.7l1.7 -0.6M16.7 14.7l0.4 1.8',
    'M12.0 17.4l1.3 1.2M12.0 17.4l-1.3 1.2M7.3 14.7l-0.4 1.8M7.3 14.7l-1.7 -0.6M7.3 9.3l-1.7 0.6M7.3 9.3l-0.4 -1.8',
  ],
  /** Pantry goods: a tin, the pull ring on its lid. */
  tin: [
    'M6.6 6.1c0-1.4 2.4-2.1 5.4-2.1s5.4.7 5.4 2.1v11.8c0 1.4-2.4 2.1-5.4 2.1s-5.4-.7-5.4-2.1z',
    'M6.6 6.1c0 1.4 2.4 2.1 5.4 2.1s5.4-.7 5.4-2.1',
    'M10.9 6.2c0-.4.5-.7 1.1-.7s1.1.3 1.1.7-.5.7-1.1.7-1.1-.3-1.1-.7z',
    'M6.8 11.4c3.5.4 6.9.4 10.4 0M6.8 15.4c3.5.4 6.9.4 10.4 0',
  ],
  /** Baking: a whisk, a narrow handle above the balloon. */
  whisk: [
    'M11.3 3.6c.5-.2.9-.2 1.4 0v5.8h-1.4z',
    'M12 9.4c-3 0-5.1 3-5.1 6.1s1.6 5.1 5.1 5.1 5.1-2 5.1-5.1-2.1-6.1-5.1-6.1z',
    'M12 9.4c-1.2 0-2 3-2 6.1s.6 5.1 2 5.1 2-2 2-5.1-.8-6.1-2-6.1z',
  ],
  /** Condiments: a round flask with a cork, one drop inside. */
  bottle: [
    'M10.4 9.4V5.4h3.2v4',
    'M10 5.4c1.3-.4 2.7-.4 4 0V3.9c-1.3-.3-2.7-.3-4 0z',
    'M10.4 9.4c-2.7.9-4.4 3.1-4.4 5.7 0 3.3 2.7 5.7 6 5.7s6-2.4 6-5.7c0-2.6-1.7-4.8-4.4-5.7',
    'M12 12.6c1 1.3 1.5 2.3 1.5 3a1.5 1.5 0 0 1-3 0c0-.7.5-1.7 1.5-3z',
  ],
  /** Spices: a pepper pot, tapered, with a domed cap full of holes. */
  shaker: [
    'M8.6 10c2.3-.3 4.5-.3 6.8 0l.8 8c0 1.1-.8 2-2 2H9.8c-1.2 0-2-.9-2-2z',
    'M8.9 10c-.2-2.8 1.2-4.8 3.1-4.8s3.3 2 3.1 4.8',
    'M10.5 8.4h.01M13.5 8.4h.01M12 6.6h.01',
  ],
  /** Breakfast: a soft boiled egg in its cup, the top taken off. */
  eggcup: [
    'M12 4.4c-2.4 0-4.4 3.4-4.4 6.4h8.8c0-3-2-6.4-4.4-6.4z',
    'M10 7.9l1-1.1 1 1.1 1-1.1 1 1.1',
    'M6.6 10.8c3.6-.3 7.2-.3 10.8 0-.2 2.6-1.3 4.2-3 5v1.5c1.2.2 2 .7 2.4 1.4H7.2c.4-.7 1.2-1.2 2.4-1.4v-1.5c-1.7-.8-2.8-2.4-3-5z',
  ],
  /** Kids lunch: a lunch pail with a domed lid and a clasp. */
  lunchbox: [
    'M4.6 12.6c4.9-.3 9.9-.3 14.8 0v5.9c0 .8-.7 1.5-1.5 1.5H6.1c-.8 0-1.5-.7-1.5-1.5z',
    'M4.6 12.6c0-3.3 2.9-5.2 7.4-5.2s7.4 1.9 7.4 5.2',
    'M9.7 7.8c.4-1.5 1.2-2.3 2.3-2.3s1.9.8 2.3 2.3',
    'M10.6 15.2h2.8',
  ],
  /** Snacks: a cookie, one bite gone. */
  cookie: [
    'M19.1 10.3A7.4 7.4 0 1 1 13.7 4.9a3.2 3.2 0 0 0 2.2 3.2A3.2 3.2 0 0 0 19.1 10.3z',
    'M9.2 9.6l.5.4M13.4 12.6l.5.4M8.8 14.2l.5.4M12.2 16.4l.5.4M11.6 10.8l.5.4',
  ],
  /** Everything else: a grocery sack, folded over at the top. */
  bag: [
    'M6 8.4c4-.3 8-.3 12 0l.8 11.4c-4.5.3-9.1.3-13.6 0z',
    'M6.2 6.4c3.9.4 7.7.4 11.6 0l.2 2M6.2 6.4l-.2 2',
    'M7 11.6c3.3.4 6.7.4 10 0',
  ],
  /** Dessert: a cupcake, a cherry stem on top. */
  cupcake: [
    'M7.1 13.6l1 6.2h7.8l1-6.2',
    'M6 13.6c-1.5-3 1-5.5 3-4.6.1-3 6-3 6 0 2-1 4.5 1.6 3 4.6z',
    'M12 7.2V5.6c0-1 .8-1.6 1.7-1.3',
  ],
  /** Baked things: a loaf, slashed three times. */
  loaf: [
    'M4.6 12.2c0-2.9 2-5.2 4.6-5.2h5.6c2.6 0 4.6 2.3 4.6 5.2 0 1.3-.6 2.3-1.6 2.7v4.7H6.2v-4.7c-1-.4-1.6-1.4-1.6-2.7z',
    'M9.6 9.4l-.9 2.2M12.4 8.8l-.9 2.2M15.2 9.4l-.9 2.2',
  ],
  /** Basics: a mortar and pestle. */
  mortar: [
    'M4.6 11.4c4.9-.4 9.9-.4 14.8 0 .1 4.4-3.1 7.4-7.4 7.4s-7.5-3-7.4-7.4z',
    'M8.6 19.6c2.3.3 4.5.3 6.8 0',
    'M14.2 11.4l4.4-5.6c.6-.8 1.7-.6 2 .3.1.4 0 .8-.3 1.1l-3.9 4.2',
  ],
} as const

export type IconName = keyof typeof ICONS

/** The mark for a pantry category. */
export const PANTRY_ICON: Record<string, IconName> = {
  produce: 'apple',
  meat: 'drumstick',
  dairy: 'milk',
  frozen: 'snowflake',
  pantry: 'tin',
  baking: 'whisk',
  condiment: 'bottle',
  spice: 'shaker',
  breakfast: 'eggcup',
  'kids-lunch': 'lunchbox',
  snack: 'cookie',
  other: 'bag',
}

/** The mark for a recipe category. */
export const RECIPE_ICON: Record<string, IconName> = {
  dinner: 'pot',
  breakfast: 'eggcup',
  'kids-lunch': 'lunchbox',
  snack: 'cookie',
  dessert: 'cupcake',
  baking: 'loaf',
  basics: 'mortar',
}
