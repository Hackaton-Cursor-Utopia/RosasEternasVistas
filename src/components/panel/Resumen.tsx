import type { ReactNode } from 'react'
import { Icon } from '../ui/Icon'
import { Cargando, ErrorBloque, Vacio } from '../ui/Estados'
import { cargarResumen, type PeriodoVentas, type ResumenPanel } from '../../api/dashboard'
import { useListaViva } from '../../hooks/useListaViva'
import { formatFechaHora, formatHora, formatMxnExact } from '../../lib/format'
import { MOTIVOS } from '../../lib/motivosRevision'

type Props = {
  /** Lleva a la lista de clientes con saldo. */
  onVerClientes?: () => void
  /** Lleva al inventario. */
  onVerInventario?: () => void
  /** Lleva al libro de pedidos, donde se acepta o rechaza un pago en revisión. */
  onRevisarPagos?: () => void
}

const rotulo = 'text-[11px] font-bold uppercase tracking-wider text-on-surface-variant'
const tarjeta = 'flex flex-col gap-1 rounded-2xl bg-surface-container-lowest p-4 shadow-sm ring-1 ring-surface-variant/60'
const cifra = 'font-headline text-[28px] font-bold leading-tight text-primary tabular-nums'

const ESTADOS_PEDIDO: Record<string, string> = { Pendiente: 'Pendiente', Taller: 'En taller', Listo: 'Listo', EnRuta: 'En ruta' }

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

/** "domingo, 6 de diciembre de 2026" a partir de la fecha de CDMX que manda el servidor. */
function fechaLarga(dia: string): string {
  const texto = new Date(`${dia}T12:00:00Z`).toLocaleDateString('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

function Seccion({ id, titulo, nota, children }: { id: string; titulo: string; nota?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div>
        <h3 id={id} className="font-headline text-lg font-bold text-on-surface">{titulo}</h3>
        {nota && <p className="text-[12px] text-on-surface-variant">{nota}</p>}
      </div>
      {children}
    </section>
  )
}

function VentasDelPeriodo({ titulo, vacio, p }: { titulo: string; vacio: string; p: PeriodoVentas }) {
  return (
    <div className={tarjeta}>
      <span className={rotulo}>{titulo}</span>
      <span className={cifra}>{formatMxnExact(p.amount_paid)}</span>
      <span className="text-[12px] text-on-surface-variant">cobrado</span>
      {p.count === 0 ? (
        <span className="text-[13px] font-bold text-on-surface">{vacio}</span>
      ) : (
        <span className="text-[13px] font-bold text-on-surface">
          {plural(p.count, 'venta', 'ventas')}
          <span className="font-medium text-on-surface-variant"> • ticket promedio {formatMxnExact(p.average_ticket)}</span>
        </span>
      )}
    </div>
  )
}

function Enlace({ onClick, children }: { onClick?: () => void; children: ReactNode }) {
  if (!onClick) return null
  return (
    <button type="button" onClick={onClick} className="mt-1 min-h-11 w-fit rounded-xl bg-surface-container-high px-3 text-[12px] font-bold text-primary">
      {children}
    </button>
  )
}

function PagosEnRevision({ r, onRevisar }: { r: ResumenPanel['reviews']; onRevisar?: () => void }) {
  return (
    <section aria-labelledby="revision-titulo" className="flex flex-col gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
      <h3 id="revision-titulo" className="flex items-center gap-2 text-[15px] font-bold">
        <Icon name="warning" className="text-[20px]" />
        {plural(r.count, 'pago requiere', 'pagos requieren')} tu revisión
      </h3>
      <ul className="flex flex-col gap-1.5">
        {r.items.map((p) => (
          <li key={p.payment_id} className="text-[13px]">
            <span className="font-bold">{p.customer}</span> <span className="font-mono text-[11px]">{p.folio}</span>
            <span className="block text-[12px]">
              Cobrado {formatMxnExact(p.expected)}, recibido {formatMxnExact(p.received)}
              {p.reason && MOTIVOS[p.reason] ? `. ${MOTIVOS[p.reason]}` : ''}
            </span>
          </li>
        ))}
      </ul>
      {r.count > r.items.length && <p className="text-[12px]">y {r.count - r.items.length} más.</p>}
      {onRevisar && (
        <button type="button" onClick={onRevisar} className="mt-1 min-h-11 w-fit rounded-xl bg-amber-900 px-4 text-[13px] font-bold text-amber-50">
          Revisar en Pedidos
        </button>
      )}
    </section>
  )
}

/**
 * Resumen del negocio: solo cifras, todas calculadas por el servidor (GET /api/dashboard) en hora de la
 * Ciudad de México. Los accesos que hay llevan a la lista de donde sale la cifra.
 */
export function Resumen({ onVerClientes, onVerInventario, onRevisarPagos }: Props) {
  const { dato: r, error, refrescar } = useListaViva('resumen', cargarResumen, 30000)

  return (
    <section aria-labelledby="resumen-titulo" className="flex flex-col gap-6 pb-8">
      <header>
        <h2 id="resumen-titulo" className="font-headline text-xl font-bold text-primary">Resumen</h2>
        <p className="text-[12px] text-on-surface-variant">
          {r ? (
            <>
              {fechaLarga(r.today)} • actualizado {formatHora(r.generated_at)}
            </>
          ) : (
            'Las cifras del negocio, calculadas por el servidor en hora de la Ciudad de México.'
          )}
        </p>
      </header>

      {error && !r ? (
        <ErrorBloque mensaje={error} onReintentar={refrescar} />
      ) : !r ? (
        <Cargando texto="Cargando el resumen..." />
      ) : (
        <>
          {error && (
            <p role="status" className="text-[12px] font-semibold text-on-error-container">
              No se pudo actualizar: {error} Mostrando los últimos datos.
            </p>
          )}

          {r.reviews.count > 0 && <PagosEnRevision r={r.reviews} onRevisar={onRevisarPagos} />}

          <Seccion id="ventas-titulo" titulo="Ventas" nota="Ventas con dinero recibido, sin canceladas. La semana empieza el lunes.">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <VentasDelPeriodo titulo="Hoy" vacio="Sin ventas hoy" p={r.sales.today} />
              <VentasDelPeriodo titulo="Esta semana" vacio="Sin ventas esta semana" p={r.sales.week} />
              <VentasDelPeriodo titulo="Este mes" vacio="Sin ventas este mes" p={r.sales.month} />
            </div>
          </Seccion>

          <Seccion id="dinero-titulo" titulo="Dinero">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className={tarjeta}>
                <span className={rotulo}>Por cobrar</span>
                <span className={cifra}>{formatMxnExact(r.receivable.balance)}</span>
                <span className="text-[13px] font-bold text-on-surface">
                  {r.receivable.customers === 0
                    ? 'Ningún cliente con saldo'
                    : `de ${plural(r.receivable.customers, 'cliente', 'clientes')} con saldo`}
                </span>
                {r.receivable.customers > 0 && <Enlace onClick={onVerClientes}>Ver clientes con saldo</Enlace>}
              </div>
              <div className={tarjeta}>
                <span className={rotulo}>IVA trasladado del mes</span>
                <span className={cifra}>{formatMxnExact(r.tax_month.tax)}</span>
                {r.tax_month.payments === 0 ? (
                  <span className="text-[13px] font-bold text-on-surface">Sin pagos recibidos este mes</span>
                ) : (
                  <span className="text-[13px] font-bold text-on-surface">
                    Base {formatMxnExact(r.tax_month.base)}
                    <span className="font-medium text-on-surface-variant"> • {plural(r.tax_month.payments, 'pago', 'pagos')}</span>
                  </span>
                )}
                <span className="text-[12px] text-on-surface-variant">Según la fecha de cada pago, como el CSV de contabilidad.</span>
              </div>
            </div>
          </Seccion>

          <Seccion id="pedidos-titulo" titulo="Pedidos en marcha" nota="Con dinero recibido, sin entregar ni cancelar.">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(
                [
                  ['Pendientes', r.orders.by_status.pending],
                  ['En taller', r.orders.by_status.workshop],
                  ['Listos', r.orders.by_status.ready],
                  ['En ruta', r.orders.by_status.en_route],
                ] as const
              ).map(([titulo, n]) => (
                <div key={titulo} className={tarjeta}>
                  <span className={rotulo}>{titulo}</span>
                  <span className={cifra}>{n}</span>
                </div>
              ))}
            </div>
            {r.orders.overdue_deliveries > 0 && (
              <p role="status" className="flex items-center gap-2 rounded-xl bg-error-container px-3 py-2 text-[13px] font-bold text-on-error-container">
                <Icon name="event_busy" className="text-[18px]" />
                {r.orders.overdue_deliveries === 1
                  ? '1 entrega programada ya pasó y sigue sin entregarse.'
                  : `${r.orders.overdue_deliveries} entregas programadas ya pasaron y siguen sin entregarse.`}
              </p>
            )}
            <div className="flex flex-col gap-2">
              <h4 className="text-[13px] font-bold text-on-surface">Próximas entregas</h4>
              {r.orders.upcoming_deliveries.length === 0 ? (
                <Vacio icono="event_available" titulo="Sin entregas programadas" texto="Las entregas con fecha y hora aparecerán aquí." />
              ) : (
                <ul className="divide-y divide-surface-variant/60 overflow-hidden rounded-2xl bg-surface-container-lowest ring-1 ring-surface-variant/60">
                  {r.orders.upcoming_deliveries.map((e) => (
                    <li key={e.sale_id} className="flex items-start justify-between gap-3 p-3.5">
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-bold text-on-surface">{e.customer}</p>
                        <p className="text-[12px] text-on-surface-variant">
                          <Icon name={e.delivery_type === 'delivery' ? 'local_shipping' : 'storefront'} className="mr-1 align-middle text-[14px]" />
                          {e.delivery_type === 'delivery' ? 'Envío' : 'Recoger'} • {formatFechaHora(e.delivery_at)}
                        </p>
                        <p className="font-mono text-[11px] text-on-surface-variant">{e.folio}</p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1 text-right">
                        <span className="rounded-full bg-surface-container-high px-2.5 py-0.5 text-[11px] font-bold text-on-surface">
                          {ESTADOS_PEDIDO[e.order_status] ?? e.order_status}
                        </span>
                        {Number(e.balance) > 0 && <span className="text-[12px] font-bold text-on-surface-variant">Falta {formatMxnExact(e.balance)}</span>}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Seccion>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Seccion id="inventario-titulo" titulo="Inventario" nota={`Stock bajo: de 1 a ${r.inventory.low_threshold} piezas.`}>
              <div className={tarjeta}>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className={rotulo}>Agotados</span>
                    <span className={`block ${cifra}`}>{r.inventory.out_of_stock}</span>
                  </div>
                  <div>
                    <span className={rotulo}>Stock bajo</span>
                    <span className={`block ${cifra}`}>{r.inventory.low_stock}</span>
                  </div>
                </div>
                {r.inventory.out_of_stock === 0 && r.inventory.low_stock === 0 ? (
                  <p className="text-[13px] font-bold text-on-surface">Todo con existencias</p>
                ) : (
                  r.inventory.attention_items.length > 0 && (
                    <ul className="mt-1 flex flex-col gap-1 text-[13px]">
                      {r.inventory.attention_items.map((p) => (
                        <li key={p.product_id} className="flex justify-between gap-3">
                          <span className="truncate">{p.name}</span>
                          <span className="shrink-0 font-bold tabular-nums">{p.stock === 0 ? 'Agotado' : plural(p.stock, 'pieza', 'piezas')}</span>
                        </li>
                      ))}
                    </ul>
                  )
                )}
                {(r.inventory.out_of_stock > 0 || r.inventory.low_stock > 0) && <Enlace onClick={onVerInventario}>Ver inventario</Enlace>}
              </div>
            </Seccion>

            <Seccion id="top-titulo" titulo="Más vendidos del mes" nota="Por unidades, en ventas con dinero recibido.">
              {r.top_products_month.length === 0 ? (
                <Vacio icono="local_florist" titulo="Sin ventas este mes" texto="Cuando haya ventas, aquí verás qué arreglos se llevan el mes." />
              ) : (
                <ol className="divide-y divide-surface-variant/60 overflow-hidden rounded-2xl bg-surface-container-lowest ring-1 ring-surface-variant/60">
                  {r.top_products_month.map((p, i) => (
                    <li key={p.name} className="flex items-center justify-between gap-3 p-3.5">
                      <span className="flex min-w-0 items-center gap-3">
                        <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-container-high text-[12px] font-bold text-primary">{i + 1}</span>
                        <span className="truncate text-[14px] font-bold text-on-surface">{p.name}</span>
                      </span>
                      <span className="shrink-0 text-right text-[13px] font-bold tabular-nums">
                        {plural(p.units, 'unidad', 'unidades')}
                        <span className="block text-[11px] font-medium text-on-surface-variant">{formatMxnExact(p.revenue)}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </Seccion>
          </div>
        </>
      )}
    </section>
  )
}
