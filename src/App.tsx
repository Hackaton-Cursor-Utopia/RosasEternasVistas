import { useEffect } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { CheckoutProvider } from './context/CheckoutContext'
import { FavoritesProvider } from './context/FavoritesContext'
import { CatalogPage } from './pages/CatalogPage'
import { CheckoutPage } from './pages/CheckoutPage'
import { ConfirmacionPage } from './pages/ConfirmacionPage'
import { FavoritosPage } from './pages/FavoritosPage'
import { PedidosPage } from './pages/PedidosPage'
import { PersonalizarPage } from './pages/PersonalizarPage'

const TITULOS: Array<[string, string]> = [
  ['/personalizar', 'Taller 3D'],
  ['/favoritos', 'Mis favoritos'],
  ['/pedidos', 'Mi pedido'],
  ['/checkout', 'Finalizar pedido'],
  ['/confirmacion', 'Pedido confirmado'],
]

/** Cada pantalla tiene su propio título: sin recargar, el lector de pantalla y las pestañas lo notan. */
function TituloDePagina() {
  const { pathname } = useLocation()
  useEffect(() => {
    const pantalla = TITULOS.find(([ruta]) => pathname.startsWith(ruta))?.[1] ?? 'Catálogo'
    document.title = `${pantalla} · Dulce Eternidad`
  }, [pathname])
  return null
}

export default function App() {
  return (
    <BrowserRouter>
      <TituloDePagina />
      <FavoritesProvider>
        <CheckoutProvider>
          <Routes>
            <Route path="/" element={<CatalogPage />} />
            <Route path="/personalizar" element={<PersonalizarPage />} />
            <Route path="/favoritos" element={<FavoritosPage />} />
            <Route path="/pedidos" element={<PedidosPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/confirmacion/:folio" element={<ConfirmacionPage />} />
            {/* Redirección por defecto al catálogo */}
            <Route path="*" element={<CatalogPage />} />
          </Routes>
        </CheckoutProvider>
      </FavoritesProvider>
    </BrowserRouter>
  )
}
