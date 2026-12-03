import { api } from './client'
import { USE_MOCKS } from '../lib/env'
import type { Cobro, Venta } from '../types/models'

const SIN_DEMO = 'Esta pantalla necesita el servidor: no está disponible en el modo demostración.'

export interface ClienteBasico {
  id: number
  name: string
  phone: string | null
}

export interface SaldoCliente {
  customer: ClienteBasico
  status: 'pending' | 'settled'
  status_label: string
  sales: number
  open_sales: number
  products: string[]
  total: string
  amount_paid: string
  balance: string
  last_payment_at: string | null
  settled_at: string | null
}

export interface ListaSaldos {
  items: SaldoCliente[]
  summary: { customers: number; balance: string }
}

export async function listarSaldos(status: 'pending' | 'settled', q: string): Promise<ListaSaldos> {
  if (USE_MOCKS) throw new Error(SIN_DEMO)
  return api.get<ListaSaldos>('/customers/balances', { query: { status, q: q.trim() || undefined } })
}

export interface DetalleCliente {
  customer: ClienteBasico & { notes?: string | null }
  sales: Venta[]
  payments: Array<Cobro & { sale_id?: number; folio?: string }>
  totals: Record<string, string>
}

export async function detalleCliente(id: number): Promise<DetalleCliente> {
  if (USE_MOCKS) throw new Error(SIN_DEMO)
  return api.get<DetalleCliente>(`/customers/${id}`)
}

/** Autocompletar por nombre o teléfono. */
export async function buscarClientes(texto: string): Promise<ClienteBasico[]> {
  if (USE_MOCKS) return []
  // El servidor busca `q` en nombre o teléfono (también con espacios o guiones).
  const res = await api.get<{ items: ClienteBasico[] }>('/customers', { query: { q: texto.trim(), limit: 5 } })
  return res.items
}
