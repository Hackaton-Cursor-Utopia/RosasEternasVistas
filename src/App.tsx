import { lazy, Suspense, useEffect, useLayoutEffect, useRef } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import { AvisoDemoJurado } from './components/ui/AvisoDemoJurado'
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
const PrivacidadPage = lazy(() => import('./pages/PrivacidadPage').then((m) => ({ default: m.PrivacidadPage })))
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
  ['/privacidad', 'Aviso de privacidad'],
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

/** La tienda y la vista de un ramo (/ramo/:id) son la misma pantalla: abrir o cerrar un ramo no mueve el scroll. */
const esCatalogo = (ruta: string) => ruta === '/tienda' || ruta.startsWith('/ramo/')

/**
 * Al entrar a otra pantalla se empieza desde arriba (p. ej. "Comprar ahora" abre el checkout en
 * el paso 1, no a la altura donde estaba el ramo). Con "atrás" (POP) no se toca el scroll.
 */
function ArribaAlCambiarDePantalla() {
  const { pathname } = useLocation()
  const tipo = useNavigationType()
  const anterior = useRef(pathname)
  useLayoutEffect(() => {
    const desde = anterior.current
    anterior.current = pathname
    if (desde === pathname || tipo === 'POP') return
    if (esCatalogo(desde) && esCatalogo(pathname)) return
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [pathname, tipo])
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
      <ArribaAlCambiarDePantalla />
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
            <Route path="/privacidad" element={<PrivacidadPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/confirmacion/:folio" element={<ConfirmacionPage />} />
            {/* Cualquier otra dirección lleva al catálogo */}
            <Route path="*" element={<Navigate to="/tienda" replace />} />
          </Routes>
          </Suspense>
          <AvisoSinConexion />
          <AvisoDemoJurado />
        </CheckoutProvider>
        </CartProvider>
      </FavoritesProvider>
    </BrowserRouter>
  )
}
