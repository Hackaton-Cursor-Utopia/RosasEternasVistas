import { api } from './client'
import { USE_MOCKS } from '../lib/env'
import {
  cancelarVentaDemo,
  consultarVentaDemo,
  crearVentaDemo,
  resumenDemo,
} from '../mocks/ventas.mock'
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
}

export interface VentaCreada {
  sale: Venta
  payment: Cobro | null
}

/** Registra la venta y, si se pide, crea el cobro en la misma operación. */
export async function crearVenta(body: NuevaVenta): Promise<VentaCreada> {
  if (USE_MOCKS) return crearVentaDemo(body)
  return api.post<VentaCreada>('/sales', body)
}

/** Avance operativo del taller; no cambia nada de dinero. */
export async function marcarVentaLista(id: number): Promise<void> {
  if (USE_MOCKS) return
  await api.patch(`/sales/${id}/status`, { status: 'listo' })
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

export interface ResumenPanel {
  ventas: { count: number; total: string; amount_paid: string }
  porCobrar: { customers: number; balance: string }
}

/** Totales calculados por el servidor para el panel. */
export async function resumenPanel(): Promise<ResumenPanel> {
  if (USE_MOCKS) return resumenDemo()
  const [ventas, saldos] = await Promise.all([
    api.get<{ summary: ResumenPanel['ventas'] }>('/sales', { query: { limit: 1 } }),
    api.get<{ summary: ResumenPanel['porCobrar'] }>('/customers/balances', {
      query: { status: 'pending' },
    }),
  ])
  return { ventas: ventas.summary, porCobrar: saldos.summary }
}
