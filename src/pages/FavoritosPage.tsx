import { Link, useSearchParams } from 'react-router-dom'
import { AppShell } from '../components/layout/AppShell'
import { ProductCard } from '../components/catalog/ProductCard'
import { Cargando, ErrorBloque } from '../components/ui/Estados'
import { Icon } from '../components/ui/Icon'
import { useCart } from '../context/CartContext'
import { useFavorites } from '../context/FavoritesContext'
import { useCheckout } from '../context/CheckoutContext'
import { useNavigate } from 'react-router-dom'
import { useCatalog } from '../hooks/useCatalog'
import { BotonCompartir } from '../components/ui/BotonCompartir'
import { formatMxn } from '../lib/format'
import type { MetodoEntrega, Producto } from '../types/models'
import { useState } from 'react'
import { DeliveryModal } from '../components/catalog/DeliveryModal'

export function FavoritosPage() {
  const navigate = useNavigate()
  const { favorites, addFavorites } = useFavorites()
  const [searchParams] = useSearchParams()
  const { startCheckout } = useCheckout()
  const { agregar, cantidadDe } = useCart()
  const [deliveryById, setDeliveryById] = useState<Record<string, MetodoEntrega | null>>({})
  const [modalProduct, setModalProduct] = useState<Producto | null>(null)
  const [modalChoice, setModalChoice] = useState<MetodoEntrega>('envio')

  const { productos, loading, error, recargar } = useCatalog()
  const ramosFavoritos = productos.filter((p) => favorites.includes(p.id))

  // /favoritos?ramos=a,b,c es una lista que compartió otra persona: se ve aparte, sin tocar los favoritos propios.
  const paramRamos = searchParams.get('ramos')
  const idsCompartidos = paramRamos
    ? [...new Set(paramRamos.split(',').map((id) => id.trim()).filter(Boolean))].slice(0, 12)
    : null
  const esCompartida = idsCompartidos !== null && idsCompartidos.length > 0
  const ramosCompartidos = esCompartida
    ? idsCompartidos.flatMap((id) => productos.find((p) => p.id === id) ?? [])
    : []
  const omitidos = esCompartida ? idsCompartidos.length - ramosCompartidos.length : 0
  const ramosMostrados = esCompartida ? ramosCompartidos : ramosFavoritos
  const faltanPorGuardar = ramosCompartidos.filter((p) => !favorites.includes(p.id)).length

  const goCheckout = (product: Producto, entrega: MetodoEntrega) => {
    startCheckout(product, entrega)
    navigate('/checkout')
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

  // Texto para compartir la lista propia (sin el número del negocio)
  const idsCompartir = ramosFavoritos.slice(0, 12).map((r) => r.id)
  const textoCompartir = `🌸 Mis ramos favoritos - Dulce Eternidad CDMX
${ramosFavoritos
  .slice(0, 12)
  .map((r, i) => `${i + 1}. ${r.nombre} (${formatMxn(r.precioUnitario)} MXN)`)
  .join('\n')}`

  return (
    <AppShell kicker="Mis favoritos">
      <div className="flex flex-col gap-6 md:gap-8">
        {/* Encabezado */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-headline text-2xl md:text-3xl font-bold text-primary">
              {esCompartida ? 'Te compartieron estos ramos' : 'Mis Favoritos'}
            </h2>
            <p className="mt-0.5 text-[12px] md:text-[13px] text-on-surface-variant">
              {esCompartida
                ? 'Lista compartida. No cambia tus favoritos hasta que los guardes.'
                : 'Guardados en este dispositivo sin necesidad de crear una cuenta.'}
            </p>
            {esCompartida && !loading && !error && omitidos > 0 && (
              <p role="status" className="mt-1 text-[11px] text-on-surface-variant">
                {omitidos === 1
                  ? '1 ramo de la lista ya no está disponible.'
                  : `${omitidos} ramos de la lista ya no están disponibles.`}
              </p>
            )}
          </div>

          {!esCompartida && ramosFavoritos.length > 0 && (
            <BotonCompartir
              titulo="Mis ramos favoritos"
              texto={textoCompartir}
              url={`/favoritos?ramos=${idsCompartir.join(',')}`}
              etiqueta="Compartir mi lista"
              className="inline-flex w-fit items-center gap-1.5 rounded-full bg-secondary-container/40 px-4 py-2 text-[12px] font-bold text-primary hover:bg-secondary-container transition-all"
            />
          )}
          {esCompartida && (
            <div className="flex flex-wrap items-center gap-2">
              {faltanPorGuardar > 0 && (
                <button
                  type="button"
                  onClick={() => addFavorites(ramosCompartidos.map((p) => p.id))}
                  className="inline-flex w-fit items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-[12px] font-bold text-on-primary shadow-sm hover:opacity-95"
                >
                  <Icon name="favorite" className="text-[16px]" filled />
                  Guardar en mis favoritos
                </button>
              )}
              <Link
                to="/favoritos"
                className="inline-flex w-fit items-center gap-1.5 rounded-full bg-secondary-container/40 px-4 py-2 text-[12px] font-bold text-primary hover:bg-secondary-container transition-all"
              >
                Ver mis favoritos
              </Link>
            </div>
          )}
        </div>

        {error && <ErrorBloque mensaje={`No pudimos cargar tus favoritos. ${error}`} onReintentar={() => void recargar()} />}

        {/* Estado Vacío o Cuadrícula */}
        {loading ? (
          <Cargando texto="Cargando tus favoritos..." />
        ) : error ? null : ramosMostrados.length === 0 && esCompartida ? (
          <div className="mx-auto max-w-md w-full rounded-2xl bg-surface-container-lowest p-8 text-center shadow-sm ring-1 ring-surface-variant/60">
            <h3 className="font-headline text-xl font-bold text-on-surface">Estos ramos ya no están disponibles</h3>
            <Link
              to="/tienda"
              className="mt-6 inline-flex min-h-12 items-center justify-center rounded-xl bg-primary px-6 text-[13px] font-bold text-on-primary shadow-sm hover:opacity-95"
            >
              Explorar el Catálogo
            </Link>
          </div>
        ) : ramosMostrados.length === 0 ? (
          <div className="mx-auto max-w-md w-full rounded-2xl bg-surface-container-lowest p-8 text-center shadow-sm ring-1 ring-surface-variant/60">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-secondary-container/30 text-primary">
              <Icon name="favorite_border" className="text-[32px]" />
            </div>
            <h3 className="font-headline mt-3 text-xl font-bold text-on-surface">
              Aún no tienes favoritos
            </h3>
            <p className="mt-2 text-[13px] text-on-surface-variant leading-relaxed">
              Toca el corazón en cualquier ramo para guardarlo aquí y revisarlo cuando quieras.
            </p>
            <Link
              to="/tienda"
              className="mt-6 inline-flex min-h-12 items-center justify-center rounded-xl bg-primary px-6 text-[13px] font-bold text-on-primary shadow-sm hover:opacity-95"
            >
              Explorar el Catálogo
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {ramosMostrados.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                delivery={deliveryById[product.id] ?? null}
                onDelivery={(choice) =>
                  setDeliveryById((current) => ({ ...current, [product.id]: choice }))
                }
                onBuy={() => onBuy(product)}
                onAdd={() => {
                  if (agregar(product) === 'agregado') navigate('/carrito')
                }}
                enCarrito={cantidadDe(product.id)}
              />
            ))}
          </div>
        )}
      </div>

      {modalProduct ? (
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
      ) : null}
    </AppShell>
  )
}
