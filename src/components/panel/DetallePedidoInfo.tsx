import { Icon } from '../ui/Icon'
import { describirHorario } from '../../api/horarios'
import { formatMxn } from '../../lib/format'
import type { LineaPedido, PedidoGuardado } from '../../lib/ordersStorage'
import { direccionTexto } from '../../lib/direccionPedido'

const LOCAL_CORTO = 'Av. Té 950, Iztacalco'

/** "Verde + Blanco" cuando hay un segundo color distinto. */
const combinado = (a: string | null | undefined, b: string | null | undefined) => (a && b && a !== b ? `${a} + ${b}` : (a ?? null))

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string | null | undefined }) {
  if (!valor) return null
  return (
    <div>
      {etiqueta}: <strong className="text-on-surface">{valor}</strong>
    </div>
  )
}

function Linea({ l }: { l: LineaPedido }) {
  const rosas = combinado(l.colorRosas, l.colorRosas2)
  const papel = combinado(l.colorPapel, l.colorPapel2)
  return (
    <li className="flex gap-3 py-2.5 first:pt-0 last:pb-0">
      {l.imagenUrl ? (
        <img src={l.imagenUrl} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
      ) : (
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-surface-container text-on-surface-variant">
          <Icon name="local_florist" className="text-[26px]" />
        </span>
      )}
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-start justify-between gap-2">
          <p className="text-[13px] font-bold leading-tight text-on-surface">
            {l.nombre}
            {l.cantidad > 1 ? ` ×${l.cantidad}` : ''}
          </p>
          {l.total !== null && <p className="shrink-0 text-[12px] font-bold tabular-nums">{formatMxn(l.total)}</p>}
        </div>
        {l.piezas ? <p className="text-[11px] text-on-surface-variant">{l.piezas} rosas por ramo</p> : null}
        {l.personalizado && (
          <>
            <span className="inline-flex items-center gap-1 rounded-full bg-secondary-container/40 px-2 py-0.5 text-[10px] font-bold text-primary">
              <Icon name="palette" className="text-[12px]" /> Taller 3D
            </span>
            <ul className="space-y-0.5 text-[12px] text-on-surface-variant">
              <li>Rosas: <strong className="text-on-surface">{rosas ?? 'No indicado'}</strong></li>
              <li>Papel: <strong className="text-on-surface">{papel ?? 'No indicado'}</strong></li>
              <li>Moño: <strong className="text-on-surface">{l.colorMono ?? 'No indicado'}</strong></li>
              <li>Extras: <strong className="text-on-surface">{l.extras.length ? l.extras.join(', ') : 'Ninguno'}</strong></li>
            </ul>
          </>
        )}
        {!l.personalizado && l.extras.length > 0 && (
          <p className="text-[12px] text-on-surface-variant">Extras: <strong className="text-on-surface">{l.extras.join(', ')}</strong></p>
        )}
      </div>
    </li>
  )
}

/** Qué lleva el pedido: renglón por renglón, o el resumen de siempre si el servidor no manda renglones. */
export function LineasPedido({ pedido }: { pedido: PedidoGuardado }) {
  const lineas = pedido.lineas ?? []
  return (
    <div className="rounded-2xl border border-surface-variant/60 p-4 text-[12px]">
      <p className="mb-2 text-[10px] font-bold uppercase text-on-surface-variant">Lo que lleva el pedido</p>
      {lineas.length > 0 ? (
        <ul className="divide-y divide-surface-variant/50">
          {lineas.map((l, i) => (
            <Linea key={`${l.nombre}-${i}`} l={l} />
          ))}
        </ul>
      ) : (
        <div className="space-y-1">
          <p className="text-[13px] font-bold text-on-surface">
            {pedido.productoNombre}
            {pedido.productoPiezas > 0 ? ` (${pedido.productoPiezas} rosas)` : ''}
          </p>
          <div className="space-y-0.5 text-on-surface-variant">
            <Dato etiqueta="Rosas" valor={pedido.colorRosas} />
            <Dato etiqueta="Papel" valor={pedido.colorPapel} />
            <Dato etiqueta="Moño" valor={pedido.colorMono} />
          </div>
        </div>
      )}
    </div>
  )
}

/** Dónde y cuándo se entrega. */
export function EntregaPedido({ pedido }: { pedido: PedidoGuardado }) {
  const domicilio = pedido.entrega === 'envio'
  const d = pedido.direccionDetalle
  const texto = direccionTexto(pedido)
  const cuando = describirHorario(pedido.entregaProgramada)
  return (
    <div className="space-y-1.5 rounded-2xl border border-surface-variant/60 p-4 text-[12px]">
      <p className="text-[10px] font-bold uppercase text-on-surface-variant">Entrega</p>
      <p className="flex items-center gap-1.5 font-bold text-on-surface">
        <Icon name={domicilio ? 'local_shipping' : 'storefront'} className="text-[16px] text-primary" />
        {domicilio ? 'A domicilio' : `Se recoge en el local (${LOCAL_CORTO})`}
      </p>
      {cuando ? (
        <p className="flex items-center gap-1.5 font-semibold text-primary">
          <Icon name="event" className="text-[15px]" />
          <span className="first-letter:uppercase">{cuando}</span>
        </p>
      ) : (
        <p className="text-[11px] text-on-surface-variant">Sin horario programado.</p>
      )}
      {domicilio && (
        <div className="space-y-0.5 text-on-surface-variant">
          {d ? (
            <>
              <p className="text-on-surface">
                {[d.calle, d.interior ? `Int. ${d.interior}` : null].filter(Boolean).join(', ')}
              </p>
              <p className="text-on-surface">
                {[d.colonia, d.alcaldia, d.cp ? `C.P. ${d.cp}` : null].filter(Boolean).join(', ')}
              </p>
              {d.referencias && <p>Referencias: {d.referencias}</p>}
              {(d.recibe || d.telRecibe) && (
                <p>
                  Recibe: <strong className="text-on-surface">{[d.recibe, d.telRecibe].filter(Boolean).join(' · ')}</strong>
                </p>
              )}
            </>
          ) : (
            <p className="text-on-surface">{pedido.direccion || 'Dirección por confirmar'}</p>
          )}
          {texto && (
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(texto)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex min-h-11 items-center gap-1 rounded-lg bg-primary/10 px-3 text-[12px] font-bold text-primary hover:bg-primary/15"
            >
              <Icon name="open_in_new" className="text-[15px]" /> Abrir en Google Maps
            </a>
          )}
        </div>
      )}
    </div>
  )
}
