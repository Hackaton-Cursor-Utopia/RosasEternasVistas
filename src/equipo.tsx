import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { FavoritesProvider } from './context/FavoritesContext'
import { CartProvider } from './context/CartContext'
import { CheckoutProvider } from './context/CheckoutContext'
import './index.css'
import { AvisoDemoJurado } from './components/ui/AvisoDemoJurado'
import { EquipoApp } from './pages/equipo/EquipoApp'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <FavoritesProvider>
        <CartProvider>
          <CheckoutProvider>
            <EquipoApp />
            <AvisoDemoJurado />
          </CheckoutProvider>
        </CartProvider>
      </FavoritesProvider>
    </BrowserRouter>
  </StrictMode>,
)
