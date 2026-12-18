import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router'
import { RequireSession, Shell, TimerWatcher, ToastProvider } from './components'
import { PantryProvider } from './data'
import { Home } from './sentence/Home'
import { Recipe } from './sentence/Recipe'
import { Cook } from './sentence/Cook'
import { Edit } from './sentence/Edit'
import { Item } from './sentence/Item'
import { Pick } from './sentence/Pick'
import { PutAway } from './sentence/PutAway'
import { SignIn } from './sentence/SignIn'
import { Home as ClassicHome } from './classic/Home'
import { Recipes as ClassicRecipes } from './classic/Recipes'
import { RecipeDetail as ClassicRecipeDetail } from './classic/RecipeDetail'
import { Cook as ClassicCook } from './classic/Cook'
import { Pantry as ClassicPantry } from './classic/Pantry'
import { PantryDetail as ClassicPantryDetail } from './classic/PantryDetail'
import { ShoppingList as ClassicShoppingList } from './classic/ShoppingList'

/** Everything behind the session: the check and the pantry store. Timers chime on any page. */
function Authed() {
  return (
    <RequireSession>
      <PantryProvider>
        <Outlet />
        <TimerWatcher />
      </PantryProvider>
    </RequireSession>
  )
}

/** The Nordic Magnolia interface, kept as a backup. Reached only by typing /classic. */
function Classic() {
  return (
    <Shell>
      <Outlet />
    </Shell>
  )
}

export function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/sign-in" element={<SignIn />} />
          <Route element={<Authed />}>
            <Route path="/" element={<Home />} />
            <Route path="/recipes" element={<Navigate to="/#recipes" replace />} />
            <Route path="/recipes/new" element={<Edit />} />
            <Route path="/recipes/:id" element={<Recipe />} />
            <Route path="/recipes/:id/edit" element={<Edit />} />
            <Route path="/recipes/:id/cook" element={<Cook />} />
            <Route path="/pick" element={<Pick />} />
            <Route path="/pantry" element={<Navigate to="/#pantry" replace />} />
            <Route path="/pantry/:id" element={<Item />} />
            <Route path="/list" element={<Navigate to="/#list" replace />} />
            <Route path="/list/put-away" element={<PutAway />} />
            <Route path="/future" element={<Navigate to="/" replace />} />
            <Route path="/classic" element={<Classic />}>
              <Route index element={<ClassicHome />} />
              <Route path="recipes" element={<ClassicRecipes />} />
              <Route path="recipes/:id" element={<ClassicRecipeDetail />} />
              <Route path="recipes/:id/cook" element={<ClassicCook />} />
              <Route path="pantry" element={<ClassicPantry />} />
              <Route path="pantry/:id" element={<ClassicPantryDetail />} />
              <Route path="list" element={<ClassicShoppingList />} />
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  )
}
