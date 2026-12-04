import { Icon } from '../ui/Icon'
import { Cargando, ErrorBloque, Vacio } from '../ui/Estados'
import { cargarInicio } from '../../api/sales'
import { useListaViva } from '../../hooks/useListaViva'
import { estiloEstatus, textoEstatus } from '../../lib/estatusVenta'
import { formatFechaHora, formatMxnExact } from '../../lib/format'

type Props = {
  /** Abre el punto de venta. */
  onNuevaVenta: () => void
  onVerHistorial?: () => void
  onVerSaldos?: () => void
}

const rotulo = 'text-[11px] font-bold uppercase tracking-wider text-on-surface-variant'

/**
 * Inicio del panel: ventas de hoy, por cobrar, últimas 5 ventas y el botón "Nueva venta".
 * Todos los montos son los que calcula el servidor (resumen de GET /api/sales y /api/customers/balances).
 */
export function Inicio({ onNuevaVenta, onVerHistorial, onVerSaldos }: Props) {
  const { dato, error, refrescar } = useListaViva('inicio', cargarInicio, 30000)

  return (
    <section aria-labelledby="inicio-titulo" className="flex flex-col gap-5">
      <h2 id="inicio-titulo" className="sr-only">Inicio</h2>

      <button
        type="button"
        onClick={onNuevaVenta}
        className="flex min-h-16 w-full items-center justify-center gap-3 rounded-2xl bg-primary px-6 text-[18px] font-bold text-on-primary shadow-md active:scale-[0.98]"
      >
        <Icon name="add_shopping_cart" className="text-[26px]" />
        Nueva venta
      </button>

      {error && !dato ? (
        <ErrorBloque mensaje={error} onReintentar={refrescar} />
      ) : !dato ? (
        <Cargando texto="Cargando las ventas de hoy..." />
      ) : (
        <>
          {error && (
            <p role="status" className="text-[12px] font-semibold text-on-error-container">
              No se pudo actualizar: {error} Mostrando los últimos datos.
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1 rounded-2xl bg-surface-container-lowest p-4 shadow-sm ring-1 ring-surface-variant/60">
              <span className={rotulo}>Ventas de hoy</span>
              <span className="font-headline text-[28px] font-bold leading-tight text-primary tabular-nums">{formatMxnExact(dato.hoy.total)}</span>
              <span className="text-[13px] font-bold text-on-surface">
                {dato.hoy.count} {dato.hoy.count === 1 ? 'venta' : 'ventas'}
                <span className="font-medium text-on-surface-variant"> • cobrado {formatMxnExact(dato.hoy.amount_paid)}</span>
              </span>
              <span className="text-[12px] text-on-surface-variant">Hora de la Ciudad de México, sin ventas canceladas.</span>
            </div>

            <div className="flex flex-col gap-1 rounded-2xl bg-surface-container-lowest p-4 shadow-sm ring-1 ring-surface-variant/60">
              <span className={rotulo}>Por cobrar</span>
              <span className="font-headline text-[28px] font-bold leading-tight text-primary tabular-nums">{formatMxnExact(dato.porCobrar.balance)}</span>
              <span className="text-[13px] font-bold text-on-surface">
                {dato.porCobrar.customers === 0
                  ? 'Ningún cliente con saldo'
                  : `de ${dato.porCobrar.customers} ${dato.porCobrar.customers === 1 ? 'cliente' : 'clientes'} con saldo`}
              </span>
              {onVerSaldos && (
                <button type="button" onClick={onVerSaldos} className="mt-1 min-h-11 w-fit rounded-xl bg-surface-container-high px-3 text-[12px] font-bold text-primary">
                  Ver clientes y saldos
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-end justify-between gap-2">
              <h3 className="font-headline text-lg font-bold text-on-surface">Últimas 5 ventas</h3>
              {onVerHistorial && (
                <button type="button" onClick={onVerHistorial} className="min-h-11 rounded-xl px-2 text-[12px] font-bold text-primary underline-offset-2 hover:underline">
                  Ver historial
                </button>
              )}
            </div>
            {dato.ultimas.length === 0 ? (
              <Vacio icono="receipt_long" titulo="Todavía no hay ventas" texto="Cuando registres la primera con el botón Nueva venta, aparecerá aquí." />
            ) : (
              <ul className="divide-y divide-surface-variant/60 overflow-hidden rounded-2xl bg-surface-container-lowest ring-1 ring-surface-variant/60">
                {dato.ultimas.map((v) => {
                  const estilo = estiloEstatus(v)
                  return (
                    <li key={v.id} className="flex items-start justify-between gap-3 p-3.5">
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-bold text-on-surface">{v.items_summary || `Venta ${v.folio}`}</p>
                        <p className="text-[12px] text-on-surface-variant">
                          {v.customer.walk_in ? 'Mostrador' : v.customer.name} • {formatFechaHora(v.created_at)}
                        </p>
                        <p className="font-mono text-[11px] text-on-surface-variant">{v.folio}</p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span className="text-[14px] font-bold tabular-nums">{formatMxnExact(v.total)}</span>
                        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${estilo.clase}`}>
                          <Icon name={estilo.icono} className="text-[13px]" />
                          {textoEstatus(v)}
                        </span>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  )
}
