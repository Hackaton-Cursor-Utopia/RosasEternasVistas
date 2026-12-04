import { api } from './client'
import { cabeceraIdempotencia } from '../lib/idempotencia'
import { USE_MOCKS } from '../lib/env'
import {
  cancelarVentaDemo,
  consultarVentaDemo,
  crearCobroDemo,
  crearVentaDemo,
} from '../mocks/ventas.mock'
import { listarVentas } from './historial'
import { listarSaldos } from './clientes'
import type { ListaVentas } from './historial'
import type { ClienteVenta, Cobro, EntregaVenta, RenglonVenta, Venta } from '../types/models'

export interface NuevaVenta {
  channel: 'pos' | 'express'
  payment_plan: 'full' | 'deposit'
  deposit?: { type: 'percent' | 'amount'; value: number }
  items: RenglonVenta[]
  customer?: ClienteVenta
  charge: { method: 'qr' | 'push' | 'none' }
  delivery?: EntregaVenta
  expected_total?: string
  notes?: string
  /** Venta de vitrina que se entrega al pagarse: el servidor la pasa a "Listo". */
  immediate_delivery?: boolean
}

export interface VentaCreada {
  sale: Venta
  payment: Cobro | null
}

/** Registra la venta y, si se pide, crea el cobro en la misma operación. */
export async function crearVenta(body: NuevaVenta, clave: string): Promise<VentaCreada> {
  if (USE_MOCKS) return crearVentaDemo(body)
  return api.post<VentaCreada>('/sales', body, { headers: cabeceraIdempotencia(clave) })
}

export interface NuevoCobro {
  method: 'qr' | 'push'
  /** Sin monto, el servidor cobra el saldo. */
  amount?: string
  phone?: string
  force_new?: boolean
}

/** Cobro (QR o notificación) por el saldo o por un monto menor de una venta ya registrada. */
export async function crearCobro(
  ventaId: number,
  body: NuevoCobro,
  clave: string,
): Promise<{ sale: Venta; payment: Cobro }> {
  if (USE_MOCKS) return crearCobroDemo(ventaId, body)
  return api.post(`/sales/${ventaId}/payments`, body, { headers: cabeceraIdempotencia(clave) })
}

/** Resuelve un pago en revisión. Rechazarlo implica devolver el dinero por fuera. */
export async function revisarPago(cobroId: number, decision: 'accept' | 'reject'): Promise<void> {
  if (USE_MOCKS) throw new Error('No hay pagos en revisión en el modo demostración.')
  await api.post(`/payments/${cobroId}/review`, { decision })
  window.dispatchEvent(new Event('pedidos-updated'))
}

/** Cancela la venta: anula sus cobros pendientes y conserva los pagos recibidos. */
export async function cancelarVenta(id: number, reason: string): Promise<void> {
  if (USE_MOCKS) cancelarVentaDemo(id)
  else await api.post(`/sales/${id}/cancel`, { reason })
  window.dispatchEvent(new Event('pedidos-updated'))
}

export async function consultarVenta(id: number): Promise<Venta> {
  if (USE_MOCKS) return consultarVentaDemo(id)
  return api.get<Venta>(`/sales/${id}`)
}

export interface DatosInicio {
  /** Ventas de hoy (hora CDMX): el resumen lo calcula el servidor sobre todo el día. */
  hoy: ListaVentas['summary']
  /** Las 5 ventas más recientes, de cualquier día. */
  ultimas: Venta[]
  /** Total por cobrar a clientes con saldo, según el servidor. */
  porCobrar: { customers: number; balance: string }
}

/** Todo lo que muestra la pantalla de Inicio: `GET /api/sales?period=today`, `GET /api/sales?limit=5` y `GET /api/customers/balances`. */
export async function cargarInicio(): Promise<DatosInicio> {
  const [hoy, ultimas, saldos] = await Promise.all([
    listarVentas({ period: 'today' }, 0, 1),
    listarVentas({}, 0, 5),
    listarSaldos('pending', ''),
  ])
  return { hoy: hoy.summary, ultimas: ultimas.items, porCobrar: saldos.summary }
}

export interface DatosImpresionQr {
  payment_id: number
  folio: string
  amount: string
  sale_total: string
  balance: string
  qr_string: string
  items: Array<{ name: string; qty: number }>
  customer_name: string | null
}

/** Datos para imprimir el QR de un cobro pendiente y vigente (el servidor responde 409 si ya no sirve). */
export async function datosParaImprimirQr(cobroId: number): Promise<DatosImpresionQr> {
  if (USE_MOCKS) throw new Error('Imprimir el QR necesita el servidor.')
  return api.get<DatosImpresionQr>(`/payments/${cobroId}/print-data`)
}
