import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AppShell } from '../components/layout/AppShell'
import { Cargando, ErrorBloque, Vacio } from '../components/ui/Estados'
import { AvisoDemo } from '../components/ui/AvisoDemo'
import { Icon } from '../components/ui/Icon'
import { MAX_CANTIDAD, useCart, type LineaCarrito } from '../context/CartContext'
import { useCheckout } from '../context/CheckoutContext'
import { useCatalogoTienda } from '../hooks/useCatalogoTienda'
import { useCotizacion } from '../hooks/useCotizacion'
import { useEnLinea } from '../hooks/useEnLinea'
import { formatMxn } from '../lib/format'
import { renglonDe } from '../lib/renglones'
import type { MetodoEntrega } from '../types/models'

/** Carrito: cantidades y entrega. Cada monto es el que responde POST /api/shop/quote. */
export function CartPage() {
  const navigate = useNavigate()
  const enLinea = useEnLinea()
  const { lineas, cuenta, cambiarCantidad, quitar, vaciar } = useCart()
  const { entrega: entregaGuardada, setEntrega } = useCheckout()
  const entrega: MetodoEntrega = entregaGuardada ?? 'envio'
  const { productos, error: errorCatalogo, recargar: recargarCatalogo } = useCatalogoTienda()

  // Un arreglo que ya no está en el catálogo público (se agotó o se pausó) no se puede cobrar.
  const noDisponibles = useMemo(() => {
    if (!productos) return new Set<string>()
    const vigentes = new Set(productos.map((p) => p.id))
    return new Set(lineas.filter((l) => !l.product.personalizacion && !vigentes.has(l.key)).map((l) => l.key))
  }, [productos, lineas])

  const cobrables = useMemo(() => lineas.filter((l) => !noDisponibles.has(l.key)), [lineas, noDisponibles])
  const renglones = useMemo(
    () => (productos && cobrables.length > 0 ? cobrables.map((l) => renglonDe(l.product, l.qty)) : null),
    [productos, cobrables],
  )
  const {
    cotizacion,
    error: errorCotizacion,
    cargando: cotizando,
    recargar: recotizar,
  } = useCotizacion(renglones, entrega === 'envio' ? 'delivery' : 'pickup', true)

  const quitarNoDisponibles = () => noDisponibles.forEach((key) => quitar(key))

  const puedePagar = Boolean(cotizacion) && noDisponibles.size === 0 && enLinea && cobrables.length > 0

  return (
    <AppShell kicker="Mi carrito" showFab={false}>
      <div className="flex w-full flex-col gap-5">
        <div className="flex items-end justify-between gap-3">
          <h1 className="font-headline text-2xl font-semibold text-primary md:text-3xl">Mi carrito</h1>
          {lineas.length > 0 && (
            <button
              type="button"
              onClick={vaciar}
              className="min-h-11 rounded-xl px-3 text-[12px] font-bold text-on-surface-variant underline hover:text-primary"
            >
              Vaciar carrito
            </button>
          )}
        </div>

        <AvisoDemo />

        {lineas.length === 0 ? (
          <div className="mx-auto flex w-full max-w-md flex-col gap-4">
            <Vacio
              icono="shopping_bag"
              titulo="Tu carrito está vacío"
              texto="Agrega ramos del catálogo o diseña uno en el Taller 3D. Puedes pedir varios en un solo pago."
            />
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <Link
                to="/tienda"
                className="flex min-h-12 flex-1 items-center justify-center rounded-xl bg-primary px-4 text-[13px] font-bold text-on-primary shadow-sm"
              >
                Ver el catálogo
              </Link>
              <Link
                to="/personalizar"
                className="flex min-h-12 flex-1 items-center justify-center rounded-xl bg-surface-container px-4 text-[13px] font-bold text-on-surface"
              >
                Diseñar mi ramo
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            <section aria-label="Ramos en tu carrito" className="flex flex-col gap-3 lg:col-span-7">
              {!productos && !errorCatalogo && <Cargando texto="Revisando disponibilidad..." />}
              {errorCatalogo && <ErrorBloque mensaje={`No pudimos revisar la disponibilidad de tus ramos. ${errorCatalogo}`} onReintentar={recargarCatalogo} />}
              {noDisponibles.size > 0 && (
                <div role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-[13px] font-semibold text-amber-900">
                  <p>
                    {noDisponibles.size === 1 ? 'Un ramo de tu carrito ya no está disponible' : 'Algunos ramos de tu carrito ya no están disponibles'}.
                    Quítalos para continuar.
                  </p>
                  <button type="button" onClick={quitarNoDisponibles} className="mt-2 min-h-11 rounded-xl bg-amber-900 px-4 text-[12px] font-bold text-white">
                    Quitar los no disponibles
                  </button>
                </div>
              )}

              <ul className="flex flex-col gap-3">
                {lineas.map((linea, i) => (
                  <LineaFila
                    key={linea.key}
                    linea={linea}
                    noDisponible={noDisponibles.has(linea.key)}
                    cotizada={
                      cotizacion && !noDisponibles.has(linea.key)
                        ? cotizacion.items[cobrables.findIndex((c) => c.key === linea.key)]
                        : undefined
                    }
                    cargandoPrecio={!noDisponibles.has(linea.key) && !cotizacion && !errorCotizacion && Boolean(renglones)}
                    onCantidad={(n) => cambiarCantidad(linea.key, n)}
                    onQuitar={() => quitar(linea.key)}
                    indice={i}
                  />
                ))}
              </ul>
            </section>

            <aside className="flex flex-col gap-4 rounded-3xl bg-surface-container-lowest p-5 shadow-md ring-1 ring-surface-variant/70 lg:sticky lg:top-28 lg:col-span-5">
              <h2 className="border-b border-surface-variant/40 pb-2 font-headline text-lg font-bold text-on-surface">
                Resumen
              </h2>

              <fieldset className="flex flex-col gap-2">
                <legend className="mb-1 text-[12px] font-bold text-on-surface-variant">¿Cómo lo recibes?</legend>
                {(
                  [
                    ['envio', 'local_shipping', 'Envío a domicilio en CDMX'],
                    ['recoger', 'storefront', 'Recoger en sucursal (sin costo)'],
                  ] as const
                ).map(([valor, icono, texto]) => (
                  <label
                    key={valor}
                    className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-3 text-[13px] font-semibold transition-all has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary ${
                      entrega === valor ? 'bg-secondary-container/30 ring-2 ring-primary' : 'bg-surface-container-low ring-1 ring-surface-variant/60'
                    }`}
                  >
                    <input
                      type="radio"
                      name="entrega-carrito"
                      value={valor}
                      checked={entrega === valor}
                      onChange={() => setEntrega(valor)}
                      className="size-4 accent-primary"
                    />
                    <Icon name={icono} className="text-[20px] text-primary" />
                    {texto}
                  </label>
                ))}
              </fieldset>

              {errorCotizacion && <ErrorBloque mensaje={`No pudimos calcular tu total. ${errorCotizacion}`} onReintentar={recotizar} />}
              {cotizando && !errorCotizacion && <Cargando texto="Calculando tu total..." />}

              {cotizacion && (
                <div className="space-y-2 text-[13px]">
                  <div className="flex justify-between gap-3">
                    <span className="text-on-surface-variant">Subtotal (sin IVA)</span>
                    <span className="font-semibold">{formatMxn(cotizacion.subtotal)} MXN</span>
                  </div>
                  {Number(cotizacion.extras_total) > 0 && (
                    <div className="flex justify-between gap-3">
                      <span className="text-on-surface-variant">Extras (sin IVA)</span>
                      <span className="font-semibold">{formatMxn(cotizacion.extras_total)} MXN</span>
                    </div>
                  )}
                  <div className="flex justify-between gap-3">
                    <span className="text-on-surface-variant">IVA</span>
                    <span className="font-semibold">{formatMxn(cotizacion.tax_total)} MXN</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-on-surface-variant">Envío</span>
                    <span className="font-semibold">
                      {entrega === 'envio' ? `${formatMxn(cotizacion.shipping_cost)} MXN` : 'Sin costo'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 border-t border-surface-variant/30 pt-2 text-[15px] font-bold">
                    <span>Total</span>
                    <span className="font-headline text-lg text-primary">{formatMxn(cotizacion.total)} MXN</span>
                  </div>
                  <p className="text-[11px] text-on-surface-variant">
                    Los precios de cada ramo ya incluyen IVA. El total final lo confirma el servidor al pagar.
                  </p>
                </div>
              )}

              {!enLinea && (
                <p role="status" className="rounded-xl bg-surface-container p-3 text-[12px] font-semibold text-on-surface">
                  Sin conexión: necesitas internet para continuar al pago.
                </p>
              )}

              <button
                type="button"
                disabled={!puedePagar}
                onClick={() => navigate('/checkout?origen=carrito')}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-[14px] font-bold text-on-primary shadow-md transition-all hover:opacity-95 active:scale-[0.98] disabled:opacity-50"
              >
                Continuar al pago
                <Icon name="arrow_forward" className="text-[18px]" />
              </button>
              <p className="text-center text-[11px] text-on-surface-variant">
                {cuenta} {cuenta === 1 ? 'pieza' : 'piezas'} · Pagas con CoDi (QR o notificación)
              </p>
            </aside>
          </div>
        )}
      </div>
    </AppShell>
  )
}

type LineaFilaProps = {
  linea: LineaCarrito
  indice: number
  noDisponible: boolean
  cotizada?: { unit_price: string; line_total: string; extras: Array<{ key: string; name: string; line_total: string }> }
  cargandoPrecio: boolean
  onCantidad: (n: number) => void
  onQuitar: () => void
}

function LineaFila({ linea, noDisponible, cotizada, cargandoPrecio, onCantidad, onQuitar }: LineaFilaProps) {
  const { product, qty } = linea
  return (
    <li className={`flex gap-3 rounded-2xl bg-surface-container-lowest p-3 shadow-xs ring-1 ring-surface-variant/60 ${noDisponible ? 'opacity-70' : ''}`}>
      <div className="size-20 shrink-0 overflow-hidden rounded-xl bg-surface-container">
        {product.image_url ? (
          <img src={product.image_url} alt="" className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <div className="flex h-full items-center justify-center px-1 text-center text-[10px] text-on-surface-variant">Sin foto</div>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="font-headline text-[15px] font-semibold leading-tight text-on-surface">{product.nombre}</h3>
            <p className="text-[12px] text-on-surface-variant">
              {product.piezas} rosas{product.personalizacion ? ' · diseñado en el Taller' : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onQuitar}
            aria-label={`Quitar ${product.nombre}`}
            className="-m-1.5 flex size-11 shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container"
          >
            <Icon name="delete" className="text-[20px]" />
          </button>
        </div>

        {noDisponible && <p className="text-[12px] font-bold text-error">Ya no está disponible</p>}
        {cotizada?.extras.map((e) => (
          <p key={e.key} className="text-[11px] text-on-surface-variant">
            + {e.name}: {formatMxn(e.line_total)} MXN
          </p>
        ))}

        <div className="mt-auto flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center rounded-xl bg-surface-container-low ring-1 ring-surface-variant/60" role="group" aria-label={`Cantidad de ${product.nombre}`}>
            <button
              type="button"
              onClick={() => onCantidad(qty - 1)}
              disabled={qty <= 1 || noDisponible}
              aria-label="Menos"
              className="flex size-11 items-center justify-center rounded-l-xl text-primary disabled:opacity-40"
            >
              <Icon name="remove" className="text-[20px]" />
            </button>
            <output aria-live="polite" className="min-w-8 text-center text-[14px] font-bold text-on-surface">
              {qty}
            </output>
            <button
              type="button"
              onClick={() => onCantidad(qty + 1)}
              disabled={qty >= MAX_CANTIDAD || noDisponible}
              aria-label="Más"
              className="flex size-11 items-center justify-center rounded-r-xl text-primary disabled:opacity-40"
            >
              <Icon name="add" className="text-[20px]" />
            </button>
          </div>
          <p className="text-right font-headline text-[15px] font-bold text-primary">
            {cotizada ? (
              <>
                {formatMxn(cotizada.line_total)}
                {qty > 1 && (
                  <span className="block font-sans text-[11px] font-normal text-on-surface-variant">{formatMxn(cotizada.unit_price)} c/u</span>
                )}
              </>
            ) : noDisponible ? (
              '—'
            ) : cargandoPrecio ? (
              <span className="font-sans text-[12px] font-semibold text-on-surface-variant">Calculando...</span>
            ) : (
              '—'
            )}
          </p>
        </div>
      </div>
    </li>
  )
}
