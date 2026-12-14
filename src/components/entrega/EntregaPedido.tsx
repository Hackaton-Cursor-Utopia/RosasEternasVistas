import { useState } from 'react'
import { describirHorario } from '../../api/horarios'
import { Icon } from '../ui/Icon'
import type { PedidoTienda } from '../../types/models'

/**
 * Fecha y horario de entrega del pedido y, ya pagado, el código que la persona
 * le da a quien le entrega el ramo. No pinta nada si el servidor no manda ninguno.
 */
export function EntregaPedido({ pedido }: { pedido: Pick<PedidoTienda, 'scheduled_at' | 'delivery_type' | 'delivery_code'> }) {
  const [copiado, setCopiado] = useState(false)
  const horario = describirHorario(pedido.scheduled_at)
  const codigo = pedido.delivery_code

  const copiar = () => {
    if (!codigo) return
    navigator.clipboard
      .writeText(codigo)
      .then(() => {
        setCopiado(true)
        setTimeout(() => setCopiado(false), 2000)
      })
      .catch(() => {})
  }

  if (!horario && !codigo) return null

  return (
    <div className="flex flex-col gap-3">
      {horario && (
        <div className="flex items-start gap-2.5 rounded-2xl bg-surface-container-low p-4 ring-1 ring-surface-variant/60">
          <Icon name={pedido.delivery_type === 'pickup' ? 'storefront' : 'local_shipping'} className="text-[20px] text-primary" />
          <p className="text-[13px] text-on-surface">
            <span className="font-bold">{pedido.delivery_type === 'pickup' ? 'Recoges: ' : 'Entrega: '}</span>
            {horario}
          </p>
        </div>
      )}
      {codigo && (
        <div className="rounded-2xl bg-tertiary-fixed/40 p-5 text-center ring-1 ring-tertiary/30">
          <p className="text-[12px] font-bold uppercase tracking-wider text-tertiary">Tu código de entrega</p>
          <p className="my-1 font-mono text-4xl font-bold tracking-[0.3em] text-on-surface" aria-label={`Código ${codigo.split('').join(' ')}`}>
            {codigo}
          </p>
          <p className="text-[12px] text-on-surface-variant">
            Dáselo a Miguel cuando recibas tu ramo; así confirmamos que te llegó.
          </p>
          <button
            type="button"
            onClick={copiar}
            className="mt-3 inline-flex items-center gap-1 rounded-lg bg-surface-container-lowest px-3 py-1.5 text-[11px] font-bold text-primary shadow-xs active:scale-95"
          >
            <Icon name={copiado ? 'check' : 'content_copy'} className="text-[14px]" />
            {copiado ? '¡Copiado!' : 'Copiar código'}
          </button>
        </div>
      )}
    </div>
  )
}
