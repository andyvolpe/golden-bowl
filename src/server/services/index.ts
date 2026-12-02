import type { Db } from '../db/client'
import { createCooksService } from './cooks'
import { createPantryService } from './pantry'
import { createRecipesService } from './recipes'
import { createShoppingService } from './shopping'

export function createServices(db: Db) {
  return {
    pantry: createPantryService(db),
    recipes: createRecipesService(db),
    cooks: createCooksService(db),
    shopping: createShoppingService(db),
  }
}
export type Services = ReturnType<typeof createServices>
export * from './session'
export * from './errors'
