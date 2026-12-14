/**
 * Where a new item lands: a keyword table from a name to a category and a default location.
 * Whole words, case insensitive, singular or plural; the heaviest keyword wins. Pure.
 */
import { singularName } from './match'
import type { Location, PantryCategory } from './types'

type Aisle = { category: PantryCategory; location: Location }

/** [keywords, aisle, weight]. Weight defaults to the keyword's length; a few are raised so they beat a food word. */
const TABLE: [string[], Aisle, number?][] = [
  [['frozen', 'ice cream'], { category: 'frozen', location: 'freezer' }, 100],
  // Broths and stocks name a meat but are shelf goods; spice powders name a vegetable but are spices.
  [['broth', 'stock'], { category: 'pantry', location: 'pantry' }, 30],
  [['garlic powder', 'onion powder', 'ground cumin', 'ground cinnamon', 'ground ginger', 'ground nutmeg', 'ground coriander', 'ground turmeric', 'black pepper', 'ground pepper', 'white pepper', 'dried thyme', 'thyme dried'], { category: 'spice', location: 'pantry' }, 30],
  [['tomato sauce', 'tomato paste', 'tomato puree', 'peanut butter', 'worcestershire'], { category: 'condiment', location: 'pantry' }, 30],
  [['chicken', 'beef', 'pork', 'lamb', 'turkey', 'thigh', 'breast', 'steak', 'mince', 'bacon', 'pancetta', 'sausage', 'salmon', 'cod', 'shrimp', 'prawn', 'tuna'], { category: 'meat', location: 'fridge' }],
  [['ground'], { category: 'meat', location: 'fridge' }, 1],
  [['onion', 'shallot', 'garlic', 'potato'], { category: 'produce', location: 'pantry' }],
  [['carrot', 'celery', 'spinach', 'lettuce', 'kale', 'tomato', 'pepper', 'lemon', 'lime', 'apple', 'banana', 'orange', 'avocado', 'cucumber', 'mushroom', 'broccoli', 'cabbage', 'zucchini', 'parsley', 'basil', 'cilantro', 'dill', 'mint', 'scallion', 'ginger'], { category: 'produce', location: 'fridge' }],
  [['cheese', 'parmesan', 'parmigiano', 'cheddar', 'mozzarella', 'feta', 'ricotta', 'milk', 'cream', 'butter', 'yogurt', 'yoghurt', 'egg'], { category: 'dairy', location: 'fridge' }],
  [['oil', 'vinegar', 'sauce', 'mustard', 'ketchup', 'mayonnaise', 'mayo', 'soy', 'honey', 'syrup', 'jam'], { category: 'condiment', location: 'pantry' }],
  [['paprika', 'cumin', 'coriander seed', 'cinnamon', 'nutmeg', 'oregano', 'chili flakes', 'pepper flakes', 'peppercorn', 'turmeric', 'curry powder', 'bay', 'salt'], { category: 'spice', location: 'pantry' }],
  [['flour', 'sugar', 'yeast', 'baking powder', 'baking soda', 'cocoa', 'vanilla', 'chocolate chip'], { category: 'baking', location: 'pantry' }],
]

const ENTRIES = TABLE.flatMap(([words, aisle, weight]) =>
  words.map((w) => {
    const norm = singularName(w)
    return { key: ` ${norm} `, aisle, score: weight ?? w.length }
  }),
)

/** The category and default location for a new item's name. Anything unknown is the pantry shelf. */
export function aisleFor(name: string): { category: PantryCategory; location: Location } {
  const hay = ` ${singularName(name.replace(/[^\p{L}\p{N}\s'-]/gu, ' '))} `
  let best: { aisle: Aisle; score: number } | null = null
  for (const e of ENTRIES) {
    if (hay.includes(e.key) && (best === null || e.score > best.score)) best = { aisle: e.aisle, score: e.score }
  }
  return best ? { ...best.aisle } : { category: 'pantry', location: 'pantry' }
}
