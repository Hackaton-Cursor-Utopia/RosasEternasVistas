import type { Cobro, PedidoTienda, Venta } from '../types/models'

export type EstadoCobro = 'esperando' | 'pagado' | 'vencido' | 'sin_cobro' | 'revision' | 'cancelado'

/** Estado de la página del cliente, solo con lo que responde el servidor. */
export function estadoPedidoTienda(pedido: PedidoTienda): EstadoCobro {
  if (pedido.status === 'cancelled') return 'cancelado'
  if (pedido.payment_status === 'revisar') return 'revision'
  if (pedido.status === 'paid') return 'pagado'
  // El servidor solo manda `payment` mientras el cobro sigue vigente.
  if (pedido.payment?.status === 'pending') return 'esperando'
  return Number(pedido.amount_paid) > 0 ? 'sin_cobro' : 'vencido'
}

/** Estado de un cobro concreto de una venta, para la pantalla del vendedor. */
export function estadoCobroVenta(venta: Venta, cobro: Cobro | undefined): EstadoCobro {
  if (venta.status === 'cancelled') return 'cancelado'
  if (venta.payment_status === 'revisar') return 'revision'
  if (venta.status === 'paid') return 'pagado'
  if (!cobro) return 'sin_cobro'
  // Un cobro rechazado en revisión conserva status 'paid', pero no abona a la venta.
  if (cobro.status === 'paid') return cobro.counted ? 'pagado' : 'sin_cobro'
  if (cobro.status === 'expired') return 'vencido'
  if (cobro.status === 'cancelled') return 'sin_cobro'
  // Pendiente: el servidor oculta el QR en cuanto vence.
  if (cobro.method === 'codi_qr' && !cobro.qr_string) {
    return cobro.expires_at && new Date(cobro.expires_at).getTime() <= Date.now()
      ? 'vencido'
      : 'esperando'
  }
  if (cobro.method === 'codi_push' && cobro.expires_at) {
    return new Date(cobro.expires_at).getTime() <= Date.now() ? 'vencido' : 'esperando'
  }
  return 'esperando'
}
