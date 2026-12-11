import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AvisoSinConexion } from './components/ui/AvisoSinConexion'
import { CartProvider } from './context/CartContext'
import { CheckoutProvider } from './context/CheckoutContext'
import { FavoritesProvider } from './context/FavoritesContext'
import { CatalogPage } from './pages/CatalogPage'

// El catálogo va en el paquete inicial; el resto de pantallas se descarga al entrar en ellas.
const CartPage = lazy(() => import('./pages/CartPage').then((m) => ({ default: m.CartPage })))
const CheckoutPage = lazy(() => import('./pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })))
const ConfirmacionPage = lazy(() =>
  import('./pages/ConfirmacionPage').then((m) => ({ default: m.ConfirmacionPage })),
)
const FavoritosPage = lazy(() => import('./pages/FavoritosPage').then((m) => ({ default: m.FavoritosPage })))
const PedidosPage = lazy(() => import('./pages/PedidosPage').then((m) => ({ default: m.PedidosPage })))
const PersonalizarPage = lazy(() =>
  import('./pages/PersonalizarPage').then((m) => ({ default: m.PersonalizarPage })),
)

const TITULOS: Array<[string, string]> = [
  ['/ramo/', 'Ramo'],
  ['/personalizar', 'Taller 3D'],
  ['/carrito', 'Mi carrito'],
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

function PortadaATienda() {
  const { search } = useLocation()
  return <Navigate to={{ pathname: '/tienda', search }} replace />
}

export default function App() {
  return (
    <BrowserRouter>
      <TituloDePagina />
      <FavoritesProvider>
        <CartProvider>
        <CheckoutProvider>
          <Suspense fallback={<div role="status" aria-label="Cargando" className="min-h-dvh" />}>
          <Routes>
            {/* La tienda vive en /tienda; la portada (/) lleva ahí conservando los filtros del enlace. */}
            <Route path="/" element={<PortadaATienda />} />
            <Route path="/tienda" element={<CatalogPage />} />
            <Route path="/ramo/:id" element={<CatalogPage />} />
            <Route path="/carrito" element={<CartPage />} />
            <Route path="/personalizar" element={<PersonalizarPage />} />
            <Route path="/favoritos" element={<FavoritosPage />} />
            <Route path="/pedidos" element={<PedidosPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/confirmacion/:folio" element={<ConfirmacionPage />} />
            {/* Cualquier otra dirección lleva al catálogo */}
            <Route path="*" element={<Navigate to="/tienda" replace />} />
          </Routes>
          </Suspense>
          <AvisoSinConexion />
        </CheckoutProvider>
        </CartProvider>
      </FavoritesProvider>
    </BrowserRouter>
  )
}
