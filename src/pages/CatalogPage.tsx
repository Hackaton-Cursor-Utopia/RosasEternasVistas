import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { DeliveryModal } from '../components/catalog/DeliveryModal'
import { ProductCard } from '../components/catalog/ProductCard'
import { QuickViewModal } from '../components/catalog/QuickViewModal'
import { AppShell } from '../components/layout/AppShell'
import { Icon } from '../components/ui/Icon'
import { useCart } from '../context/CartContext'
import { useCheckout } from '../context/CheckoutContext'
import { Vacio } from '../components/ui/Estados'
import { useCatalog } from '../hooks/useCatalog'
import { opcionesActivas } from '../api/catalogos'
import { useCatalogos } from '../hooks/useCatalogos'
import type { MetodoEntrega, Producto } from '../types/models'

export function CatalogPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { id: ramoId } = useParams()
  const { startCheckout } = useCheckout()
  const { agregar, cantidadDe, cuenta } = useCart()
  const [aviso, setAviso] = useState('')
  const {
    productos,
    filtrados,
    loading,
    error,
    ocasion,
    setOcasion,
    ocasionesConProductos,
    recargar,
  } = useCatalog()

  // Filtros con las opciones activas del servidor.
  const { catalogos } = useCatalogos(true)
  // "Todas" siempre; las demás solo si tienen ramos. Antes de cargar la lista no hay ninguna otra.
  const ocasiones = opcionesActivas(catalogos?.Ocasiones)
    .filter((o) => o.clave !== 'todas' && ocasionesConProductos.has(o.clave))
    .map((o) => ({ id: o.clave, label: o.nombre, icon: o.icono || 'local_florist' }))
  const pildorasOcasion = [
    { id: 'todas', label: 'Todas', icon: 'arrow_back_ios_new' },
    ...ocasiones,
  ]

  const [deliveryById, setDeliveryById] = useState<Record<string, MetodoEntrega | null>>({})
  const [modalProduct, setModalProduct] = useState<Producto | null>(null)
  const [modalChoice, setModalChoice] = useState<MetodoEntrega>('envio')
  const [quickViewProduct, setQuickViewProduct] = useState<Producto | null>(null)

  // /ramo/:id abre la vista rápida de ese ramo sobre la tienda (enlace compartido).
  const ramoCompartido = ramoId ? productos.find((p) => p.id === ramoId) : undefined
  const ramoAbierto = ramoCompartido ?? quickViewProduct
  const yaNoDisponible = Boolean(ramoId) && !loading && !error && !ramoCompartido
  const saliendo = useRef(false)

  // El ramo del enlace ya no está en la tienda: aviso discreto y tienda normal.
  useEffect(() => {
    if (yaNoDisponible) {
      navigate('/tienda', { replace: true, state: { aviso: 'Este ramo ya no está disponible.' } })
    }
  }, [yaNoDisponible, navigate])

  useEffect(() => {
    if (!ramoCompartido) return
    document.title = `${ramoCompartido.nombre} · Dulce Eternidad`
  }, [ramoCompartido])

  const cerrarVistaRapida = () => {
    if (ramoId) {
      if (!saliendo.current) navigate('/tienda', { replace: true })
    } else {
      setQuickViewProduct(null)
    }
  }

  const avisoRuta = (location.state as { aviso?: string } | null)?.aviso ?? ''
  const [avisoRutaCerrado, setAvisoRutaCerrado] = useState('')
  const avisoVisible = aviso || (avisoRutaCerrado === location.key ? '' : avisoRuta)

  const goCheckout = (product: Producto, entrega: MetodoEntrega) => {
    saliendo.current = true
    startCheckout(product, entrega)
    navigate('/checkout')
  }

  // El aviso se despide solo; quien lo necesite más tiempo lo tiene en el carrito.
  useEffect(() => {
    if (!aviso) return
    const t = setTimeout(() => setAviso(''), 7000)
    return () => clearTimeout(t)
  }, [aviso])

  const alAgregar = (product: Producto) => {
    const res = agregar(product)
    setAviso(
      res === 'agregado'
        ? `${product.nombre} se agregó a tu carrito.`
        : res === 'tope'
          ? 'Ya tienes el máximo de piezas de este ramo en el carrito.'
          : 'Tu carrito está lleno: finaliza este pedido para pedir más ramos.',
    )
  }

  const onBuy = (product: Producto) => {
    const selected = deliveryById[product.id] ?? null
    if (selected) {
      goCheckout(product, selected)
      return
    }
    setModalChoice('envio')
    setModalProduct(product)
  }

  return (
    <AppShell kicker="Catálogo de Rosas">
      <div className="flex w-full flex-col gap-6 md:gap-8">
        {/* Franja Informativa Florería */}
        <div className="flex items-center gap-2 rounded-2xl bg-secondary-container/30 px-4 py-2.5 shadow-xs">
          <Icon name="local_florist" className="shrink-0 text-[18px] text-primary" filled />
          <p className="min-w-0 truncate text-[11px] md:text-[12px] font-bold text-on-surface">
            Envíos en toda CDMX • Reserva con anticipación tus fechas especiales
          </p>
        </div>

        {/* Hero Banner Taller Atelier 3D */}
        <Link
          to="/personalizar"
          className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-primary-container via-primary to-secondary p-5 md:p-8 text-on-primary shadow-md active:scale-[0.99] hover:-translate-y-0.5 transition-all"
        >
          <div className="pointer-events-none absolute -right-6 -bottom-6 h-48 w-48 rounded-full bg-secondary-container/20 blur-2xl" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="min-w-0 max-w-xl">
              <div className="mb-2 inline-flex w-fit items-center gap-1.5 rounded-full bg-inverse-surface/35 px-2.5 py-1 backdrop-blur-md">
                <span className="h-2 w-2 animate-ping rounded-full bg-tertiary-fixed-dim" />
                <span className="text-[10px] md:text-[11px] font-bold tracking-wider text-on-primary uppercase">
                  Taller Atelier 3D CDMX
                </span>
              </div>
              <h2 className="font-headline text-2xl md:text-3xl leading-tight font-semibold">
                Diseña tu propio Ramo Eterno
              </h2>
              <p className="mt-1 text-[13px] md:text-[15px] text-primary-fixed">
                Pliegues coreanos, cinta satinada & perlas personalizadas a tu gusto.
              </p>
            </div>
            <div className="flex h-12 w-12 md:h-14 md:w-14 shrink-0 items-center justify-center rounded-full bg-surface-container-lowest text-primary shadow-md">
              <Icon name="palette" className="text-[24px] md:text-[28px]" />
            </div>
          </div>
        </Link>

        {/* Filtros de Ocasión */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="font-headline text-xl md:text-2xl font-semibold text-primary">
              Colecciones Florales
            </h3>
            {!loading && !error && (
              <span className="text-[11px] md:text-[12px] font-bold text-on-surface-variant">
                {filtrados.length} {filtrados.length === 1 ? 'ramo disponible' : 'ramos disponibles'}
              </span>
            )}
          </div>

          {/* Ocasiones: Píldoras con Icono */}
          <div className="no-scrollbar -mx-4 md:mx-0 flex items-center gap-1.5 overflow-x-auto md:overflow-visible md:flex-wrap px-4 md:px-0 pb-1">
            {pildorasOcasion.map((item) => {
              const active = ocasion === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setOcasion(item.id)}
                  className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-[12px] font-semibold transition-all ${
                    active
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'bg-surface-container-low text-on-surface hover:bg-secondary-container/40'
                  }`}
                >
                  <Icon name={item.icon} className="text-[16px]" />
                  {item.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Estado de Carga con Skeletons Shimmer */}
        {loading && (
          <div role="status" aria-label="Cargando el catálogo" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="flex flex-col overflow-hidden rounded-2xl bg-surface-container-lowest animate-pulse ring-1 ring-surface-variant/40 shadow-xs"
              >
                <div className="aspect-[4/5] w-full bg-surface-container-high" />
                <div className="p-4 space-y-3">
                  <div className="h-5 bg-surface-container-high rounded-md w-3/4" />
                  <div className="h-4 bg-surface-container rounded-md w-full" />
                  <div className="h-11 bg-surface-container rounded-xl w-full mt-4" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Error de Conexión */}
        {error && (
          <div role="alert" className="rounded-2xl bg-error-container p-6 text-on-error-container text-center">
            <p className="font-bold text-base">No pudimos mostrar el catálogo</p>
            <p className="mt-1 text-sm">{error}</p>
            <button
              type="button"
              onClick={() => void recargar()}
              className="mt-4 min-h-11 rounded-xl bg-primary px-6 text-[13px] font-bold text-on-primary shadow-sm hover:opacity-95"
            >
              Reintentar
            </button>
          </div>
        )}

        {/* Estado vacío: no hay ramos disponibles. Con la lista cargada, cada ocasión mostrada tiene ramos. */}
        {!loading && !error && productos.length === 0 && (
          <div className="mx-auto w-full max-w-md">
            <Vacio
              icono="local_florist"
              titulo="Hoy no hay ramos disponibles"
              texto="Todos los arreglos están agotados por ahora. Diseña el tuyo en el Taller 3D o escríbenos por WhatsApp."
            />
            <Link
              to="/personalizar"
              className="mx-auto mt-3 flex min-h-12 w-full items-center justify-center rounded-xl bg-primary px-4 text-[13px] font-bold text-on-primary shadow-sm"
            >
              Diseñar mi ramo
            </Link>
          </div>
        )}

        {/* Cuadrícula de Ramos: 1 col (móvil), 2 col (md), 3 col (lg) */}
        {!loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtrados.map((product, index) => (
              <ProductCard
                key={product.id}
                product={product}
                eager={index === 0}
                delivery={deliveryById[product.id] ?? null}
                onDelivery={(choice) =>
                  setDeliveryById((current) => ({ ...current, [product.id]: choice }))
                }
                onBuy={() => onBuy(product)}
                onAdd={() => alAgregar(product)}
                enCarrito={cantidadDe(product.id)}
                onQuickView={setQuickViewProduct}
              />
            ))}
          </div>
        )}

        {/* Banner Informativo Inferior */}
        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-surface-container-low p-5 shadow-xs">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-secondary-container/40 text-primary">
            <Icon name="all_inclusive" className="text-[26px]" />
          </div>
          <div>
            <p className="font-headline text-xl leading-none text-primary">Rosas que no marchitan jamás</p>
            <p className="mt-1 text-[13px] md:text-[14px] text-on-surface-variant leading-relaxed">
              Confeccionadas pétalo a pétalo en nuestro taller de la Ciudad de México. Duración superior a 3 años protegidas del sol directo y humedad.
            </p>
          </div>
        </div>
      </div>

      {/* Aviso al agregar (lo leen los lectores de pantalla) y acceso directo al carrito */}
      <div role="status" aria-live="polite" className={avisoVisible ? 'fixed inset-x-0 bottom-20 z-40 flex justify-center px-4 md:bottom-6' : 'sr-only'}>
        {avisoVisible && (
          <p className="flex max-w-md items-center gap-3 rounded-2xl bg-inverse-surface px-4 py-3 text-[12px] font-semibold text-white shadow-lg">
            <span>{avisoVisible}</span>
            <Link to="/carrito" className="shrink-0 rounded-lg bg-white px-3 py-2 text-[12px] font-bold text-primary">
              Ver carrito ({cuenta})
            </Link>
            <button type="button" aria-label="Cerrar aviso" onClick={() => { setAviso(''); setAvisoRutaCerrado(location.key) }} className="shrink-0 text-white">
              <Icon name="close" className="text-[18px]" />
            </button>
          </p>
        )}
      </div>

      {/* Modal de Selección de Entrega */}
      {modalProduct && (
        <DeliveryModal
          product={modalProduct}
          choice={modalChoice}
          onChoice={setModalChoice}
          onClose={() => setModalProduct(null)}
          onConfirm={() => {
            goCheckout(modalProduct, modalChoice)
            setModalProduct(null)
          }}
        />
      )}

      {/* Modal de Vista Rápida */}
      {ramoAbierto && (
        <QuickViewModal
          product={ramoAbierto}
          delivery={deliveryById[ramoAbierto.id] ?? null}
          onDelivery={(choice) =>
            setDeliveryById((current) => ({ ...current, [ramoAbierto.id]: choice }))
          }
          onClose={cerrarVistaRapida}
          onBuy={(prod, del) => goCheckout(prod, del)}
          onAdd={alAgregar}
          enCarrito={cantidadDe(ramoAbierto.id)}
        />
      )}
    </AppShell>
  )
}
