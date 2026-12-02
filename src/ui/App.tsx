import { BrowserRouter, Route, Routes } from 'react-router'
import { Home } from './routes/Home'
import { Recipes } from './routes/Recipes'
import { RecipeDetail } from './routes/RecipeDetail'
import { Cook } from './routes/Cook'
import { Pantry } from './routes/Pantry'
import { PantryDetail } from './routes/PantryDetail'
import { ShoppingList } from './routes/ShoppingList'
import { SignIn } from './routes/SignIn'

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/recipes" element={<Recipes />} />
        <Route path="/recipes/:id" element={<RecipeDetail />} />
        <Route path="/recipes/:id/cook" element={<Cook />} />
        <Route path="/pantry" element={<Pantry />} />
        <Route path="/pantry/:id" element={<PantryDetail />} />
        <Route path="/list" element={<ShoppingList />} />
        <Route path="/sign-in" element={<SignIn />} />
      </Routes>
    </BrowserRouter>
  )
}
