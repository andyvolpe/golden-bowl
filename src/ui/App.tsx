import { BrowserRouter, Outlet, Route, Routes } from 'react-router'
import { RequireSession, Shell, ToastProvider } from './components'
import { PantryProvider } from './data'
import { Home } from './routes/Home'
import { Recipes } from './routes/Recipes'
import { RecipeDetail } from './routes/RecipeDetail'
import { Cook } from './routes/Cook'
import { Pantry } from './routes/Pantry'
import { PantryDetail } from './routes/PantryDetail'
import { ShoppingList } from './routes/ShoppingList'
import { SignIn } from './routes/SignIn'

/** Everything behind the session: the check, the pantry store, and the shell. */
function Authed() {
  return (
    <RequireSession>
      <PantryProvider>
        <Shell>
          <Outlet />
        </Shell>
      </PantryProvider>
    </RequireSession>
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
            <Route path="/recipes" element={<Recipes />} />
            <Route path="/recipes/:id" element={<RecipeDetail />} />
            <Route path="/recipes/:id/cook" element={<Cook />} />
            <Route path="/pantry" element={<Pantry />} />
            <Route path="/pantry/:id" element={<PantryDetail />} />
            <Route path="/list" element={<ShoppingList />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  )
}
