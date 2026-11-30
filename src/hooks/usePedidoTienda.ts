import { consultarPedidoTienda } from '../api/shop'
import { estadoPedidoTienda } from '../lib/estadoCobro'
import { useConsulta } from './useConsulta'

/** Estado de un pedido de la tienda, consultado cada 2.5 s mientras se espera el pago. */
export function usePedidoTienda(token: string | null | undefined) {
  const { dato, error, refrescar } = useConsulta(
    token || null,
    () => consultarPedidoTienda(token!),
    (pedido) => {
      const estado = estadoPedidoTienda(pedido)
      if (estado === 'cancelado') return null
      if (estado === 'pagado') return null
      // Sin cobro vigente aún puede llegar un pago tardío: se consulta más despacio.
      return estado === 'esperando' ? 2500 : 10000
    },
  )
  return { pedido: dato, error, refrescar }
}
