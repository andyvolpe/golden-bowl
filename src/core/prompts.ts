/**
 * The five prompts the owner's Claude is given: served by the MCP server and used word for word
 * by the app's handoff links. Pure strings, one place.
 */

export type PromptName = 'cook_tonight' | 'plan_week' | 'order_list' | 'plan_and_shop_week' | 'pick_more'

export const SHARED_RULES = [
  'Call pantry_list to see what is in stock, and recipe_list to see what the library already holds.',
  'For every candidate recipe, call recipe_gaps to learn what is short. The app computes quantities, units and shortfalls. Never convert units, scale amounts or do arithmetic yourself, and never decide on your own what is missing.',
  'Be honest about what must be bought. If recipe_gaps flags a row as manual, say so and ask the owner rather than guessing.',
  'Bake by weight: any new baking recipe uses grams in the ingredient list and in the step text.',
].join('\n')

type Args = Record<string, string | undefined>

const cookTonight = ({ mood }: Args) =>
  [
    'Help me choose one dish to cook tonight from what I have.',
    mood ? `What I feel like: ${mood}.` : '',
    SHARED_RULES,
    'Propose one dish, either a library recipe or a new one, and say plainly what I would need to buy.',
    'If I say yes to a new recipe, call recipe_save, then call shopping_list_add for the gaps.',
  ]
    .filter(Boolean)
    .join('\n\n')

const planWeek = ({ nights }: Args) =>
  [
    `Plan ${nights ?? '5'} dinners for this week from what I have.`,
    SHARED_RULES,
    'Also call dinner_list to see what is already set and cook_log_list so you do not repeat what I cooked recently. Check recipe_gaps for each candidate, then give me the dinners by date and one combined list of what must be bought.',
    'If I say yes, call recipe_save for any new recipes, dinner_set once per date with my own calendar dates, and shopping_list_add once with the combined list.',
  ].join('\n\n')

const ORDER_STEPS = [
  'Call shopping_list_get for the open lines.',
  'Build the cart with my retailer, asking me once if none is set in the Instacart widget. Use each open line\'s name as the product query and the line\'s quantity as the cart quantity: count lines as they are, mass and volume lines as the number of packages when the note says "about" a package, otherwise one, reading the exact amount in the note. One product per line.',
  'Show me the cart and ask before anything is bought. Never check out: I pay in Instacart myself.',
  'Then call shopping_list_mark with status ordered, the ids of the lines that went into the cart, and the checkout link as url.',
].join('\n')

const orderList = ({ retailer }: Args) =>
  [
    'Order what is on my shopping list through Instacart.',
    retailer ? `My retailer: ${retailer}.` : '',
    SHARED_RULES,
    ORDER_STEPS,
  ]
    .filter(Boolean)
    .join('\n\n')

const planAndShopWeek = ({ nights, retailer }: Args) =>
  [
    `Plan ${nights ?? '5'} dinners for this week from what I have, then order what is missing through Instacart, in one go.`,
    retailer ? `My retailer: ${retailer}.` : '',
    SHARED_RULES,
    'First plan the week. Also call dinner_list to see what is already set and cook_log_list so you do not repeat what I cooked recently. Check recipe_gaps for each candidate. Then call recipe_save for any new recipes, dinner_set once per date with my own calendar dates, and shopping_list_add once with the combined list, before you build the cart.',
    `Then order the list.\n${ORDER_STEPS}`,
    'Report in one short message what you set, what you listed, and the cart link.',
  ]
    .filter(Boolean)
    .join('\n\n')

/** The pick's refill: Claude writes candidates, saves them as such, and sets nothing (docs/specs/pick.md). */
const pickMore = ({ category, cuisine, using, count }: Args) => {
  const n = count ?? '5'
  const what = category && category !== 'any' ? `${category} recipes` : 'recipes'
  const where = cuisine && cuisine !== 'anywhere' ? ` from ${cuisine} cooking` : ', from any cuisine you think I would like'
  const withItem = using ? ` that use the ${using} I have` : ''
  return [
    `Write ${n} ${what}${where}${withItem} for me to pick from, mostly from what I already have.`,
    SHARED_RULES,
    `Do not repeat a recipe the library already holds (recipe_list), and vary them. For each one call recipe_save with origin "candidate"${cuisine && cuisine !== 'anywhere' ? ` and cuisine "${cuisine}"` : ' and its cuisine filled in'}, with ingredients linked to my pantry items where they exist.`,
    'Set no dinner and add nothing to the shopping list: I will say yes or no to each one in the app, on the Pick page, and the app does the rest.',
    'When they are saved, tell me in one line that they are ready to pick.',
  ].join('\n\n')
}

export const PROMPTS: Record<
  PromptName,
  {
    title: string
    description: string
    /** Argument name to description. All are optional. */
    args: Record<string, string>
    text: (args: Args) => string
  }
> = {
  cook_tonight: {
    title: 'Cook tonight',
    description: 'Pick one dish to cook tonight from what is in the pantry, honest about what to buy.',
    args: { mood: 'Optional wish, such as "something quick".' },
    text: cookTonight,
  },
  plan_week: {
    title: 'Plan the week',
    description: 'Plan dinners for the week from the pantry, with one combined shopping list.',
    args: { nights: 'How many dinners to plan, default 5.' },
    text: planWeek,
  },
  order_list: {
    title: 'Order the list',
    description: 'Build an Instacart cart from the shopping list, stop before checkout, and mark the lines ordered.',
    args: { retailer: 'Optional retailer, such as the store the owner usually orders from.' },
    text: orderList,
  },
  plan_and_shop_week: {
    title: 'Plan and shop the week',
    description: 'Plan the week, set the dinners, list what is missing, and build the Instacart cart in one go.',
    args: {
      nights: 'How many dinners to plan, default 5.',
      retailer: 'Optional retailer, such as the store the owner usually orders from.',
    },
    text: planAndShopWeek,
  },
  pick_more: {
    title: 'More to pick from',
    description: 'Write a few candidate recipes for the Pick page, saved with origin candidate, nothing set and nothing listed.',
    args: {
      category: 'The meal: dinner, breakfast, dessert and so on, or any.',
      cuisine: 'The cuisine, such as Thai or Hungarian, or anywhere.',
      using: 'A pantry item the recipes should use, by name.',
      count: 'How many to write, default 5.',
    },
    text: pickMore,
  },
}

export function promptText(name: PromptName, args: Args = {}): string {
  return PROMPTS[name].text(args)
}
