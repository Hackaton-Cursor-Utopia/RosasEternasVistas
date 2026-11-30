import { api } from './client'
import { USE_MOCKS } from '../lib/env'

export interface Alerta {
  id: number
  kind: 'payment_received' | 'payment_review' | 'unmatched_payment'
  title: string
  message: string
  amount: string | null
  sale_id: number | null
  folio: string | null
  created_at: string
}

/** Alertas sin reconocer ("Recibiste $X"). */
export async function listarAlertas(): Promise<Alerta[]> {
  if (USE_MOCKS) return []
  const res = await api.get<{ items: Alerta[] }>('/alerts')
  return res.items
}

export async function reconocerAlertas(ids: number[]): Promise<void> {
  if (USE_MOCKS || ids.length === 0) return
  await api.post('/alerts/ack', { ids })
}
