import { Icon } from '../ui/Icon'
import type { PedidoGuardado } from '../../lib/ordersStorage'
import type { EstadoOperativo } from '../../api/orders'

const ESTADOS: Array<{ id: EstadoOperativo; texto: string; icono: string }> = [
  { id: 'taller', texto: 'Taller', icono: 'content_cut' },
  { id: 'listo', texto: 'Listo', icono: 'inventory_2' },
  { id: 'envio', texto: 'En ruta', icono: 'local_shipping' },
  { id: 'entregado', texto: 'Entregado', icono: 'task_alt' },
]

interface Props {
  pedido: PedidoGuardado
  onElegir: (estado: EstadoOperativo) => void
  deshabilitado?: boolean
  /** Más alto, con ícono: para el detalle. */
  grande?: boolean
}

/**
 * Estado del pedido en un toque. "En ruta" no aplica a lo que se recoge en el local.
 * Un pedido entregado ya no se cambia: no muestra controles.
 */
export function EstadoPedidoControl({ pedido, onElegir, deshabilitado = false, grande = false }: Props) {
  if (pedido.estado === 'entregado') return null
  const apagado = deshabilitado || pedido.activo === false
  return (
    <div role="group" aria-label={`Estado del pedido ${pedido.folio}`} className="grid grid-cols-4 gap-1 rounded-xl bg-surface-container-low p-1">
      {ESTADOS.map((e) => {
        const activo = pedido.estado === e.id
        const noAplica = e.id === 'envio' && pedido.entrega === 'recoger'
        return (
          <button
            key={e.id}
            type="button"
            aria-pressed={activo}
            disabled={apagado || noAplica}
            title={noAplica ? 'Se recoge en el local: no va en ruta' : undefined}
            onClick={(ev) => {
              ev.stopPropagation()
              onElegir(e.id)
            }}
            className={`flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-center text-[11px] font-bold leading-tight transition-all disabled:cursor-not-allowed disabled:opacity-40 ${
              e.id === 'entregado' && !activo ? 'text-emerald-800' : ''
            } ${activo ? 'bg-primary text-on-primary shadow-sm' : 'bg-transparent text-on-surface hover:bg-surface-variant/60'}`}
          >
            {grande && <Icon name={e.icono} className="text-[18px]" />}
            <span>{e.texto}</span>
          </button>
        )
      })}
    </div>
  )
}
