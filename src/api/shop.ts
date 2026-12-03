import { api } from './client'
import { cabeceraIdempotencia, claveReutilizable, liberarClave } from '../lib/idempotencia'
import { USE_MOCKS } from '../lib/env'
import {
  consultarPedidoDemo,
  cotizarDemo,
  crearPedidoTiendaDemo,
  reintentarPagoDemo,
} from '../mocks/ventas.mock'
import type {
  ClienteVenta,
  CobroTienda,
  Cotizacion,
  EntregaVenta,
  PedidoTienda,
  RenglonVenta,
  TipoEntregaApi,
} from '../types/models'

export type MetodoTienda = 'qr' | 'push'

/**
 * Totales del servidor sin crear nada. En la tienda (`tienda`) se pide sin la
 * cookie del panel: con sesión el servidor ofrecería anticipo y /shop/orders lo
 * rechazaría.
 */
export async function cotizar(
  items: RenglonVenta[],
  entrega: TipoEntregaApi,
  tienda = false,
): Promise<Cotizacion> {
  if (USE_MOCKS) {
    const demo = cotizarDemo(items, entrega)
    return tienda ? { ...demo, deposit_allowed: false, deposit_amount: null } : demo
  }
  return api.post<Cotizacion>(
    '/shop/quote',
    {
      // La tienda rechaza campos que no usa para cotizar.
      items: items.map(({ product_id, express, custom, qty, extras }) => ({
        product_id,
        express,
        custom,
        qty,
        extras,
      })),
      delivery_type: entrega,
    },
    tienda ? { credentials: 'omit' } : undefined,
  )
}

export interface NuevoPedidoTienda {
  items: RenglonVenta[]
  customer: ClienteVenta
  delivery: EntregaVenta
  pay_method: MetodoTienda
  payment_plan: 'full' | 'deposit'
  expected_total?: string
  notes?: string
}

export interface PedidoTiendaCreado {
  order_token: string
  folio: string
  total: string
  shipping_cost: string
  payment: CobroTienda | null
}

export async function crearPedidoTienda(body: NuevoPedidoTienda): Promise<PedidoTiendaCreado> {
  if (USE_MOCKS) return crearPedidoTiendaDemo(body)
  const ambito = 'shop-order'
  const res = await api.post<PedidoTiendaCreado>('/shop/orders', body, {
    headers: cabeceraIdempotencia(claveReutilizable(ambito, body)),
  })
  liberarClave(ambito)
  return res
}

export async function consultarPedidoTienda(token: string): Promise<PedidoTienda> {
  if (USE_MOCKS) return consultarPedidoDemo(token)
  return api.get<PedidoTienda>(`/shop/orders/${encodeURIComponent(token)}`)
}

/** Solo procede cuando no hay un cobro vigente. */
export async function reintentarPagoTienda(token: string, metodo: MetodoTienda): Promise<void> {
  if (USE_MOCKS) return reintentarPagoDemo(token, metodo)
  const ambito = `shop-pay-${token}`
  const cuerpo = { pay_method: metodo }
  await api.post(`/shop/orders/${encodeURIComponent(token)}/payments`, cuerpo, {
    headers: cabeceraIdempotencia(claveReutilizable(ambito, cuerpo)),
  })
  liberarClave(ambito)
}
