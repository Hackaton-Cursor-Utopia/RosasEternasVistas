import { api } from './client'
import { USE_MOCKS } from '../lib/env'
import { resumenDemo } from '../mocks/resumen.mock'

export interface PeriodoVentas {
  from: string
  to: string
  count: number
  /** Total vendido (con IVA) de las ventas con dinero recibido, sin canceladas. */
  total: string
  /** Lo que ya se cobró de esas ventas. */
  amount_paid: string
  /** total / count, calculado por el servidor. */
  average_ticket: string
}

export interface PagoEnRevision {
  payment_id: number
  sale_id: number
  folio: string
  customer: string
  expected: string
  received: string
  reason: string | null
  paid_at: string | null
}

export interface EntregaProxima {
  sale_id: number
  folio: string
  customer: string
  delivery_at: string | null
  delivery_type: 'delivery' | 'pickup'
  order_status: string
  balance: string
}

export interface ResumenPanel {
  generated_at: string
  /** Fecha de hoy en hora de la Ciudad de México (AAAA-MM-DD). */
  today: string
  sales: { today: PeriodoVentas; week: PeriodoVentas; month: PeriodoVentas }
  receivable: { customers: number; balance: string }
  tax_month: { from: string; to: string; payments: number; base: string; tax: string; collected: string }
  reviews: { count: number; items: PagoEnRevision[] }
  orders: {
    by_status: { pending: number; workshop: number; ready: number; en_route: number }
    total: number
    overdue_deliveries: number
    upcoming_deliveries: EntregaProxima[]
  }
  inventory: {
    low_threshold: number
    out_of_stock: number
    low_stock: number
    /** Agotados primero, luego stock bajo. */
    attention_items: Array<{ product_id: number; sku: string; name: string; stock: number }>
  }
  top_products_month: Array<{ name: string; units: number; revenue: string }>
}

/** Todo el Resumen del panel sale de `GET /api/dashboard` (cálculo del servidor, hora de CDMX). */
export async function cargarResumen(): Promise<ResumenPanel> {
  if (USE_MOCKS) return resumenDemo()
  return api.get<ResumenPanel>('/dashboard')
}
