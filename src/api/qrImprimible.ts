import { api } from './client'
import { USE_MOCKS } from '../lib/env'
import { cabeceraIdempotencia } from '../lib/idempotencia'

export interface QrImprimible {
  id: number
  product_id: number
  product_name: string
  amount: string
  num_ref: string
  codi_qr_id: string
  qr_string: string | null
  is_active: boolean
}

const SIN_DEMO = 'El QR imprimible necesita el servidor: no está disponible en el modo demostración.'

export async function listarQrImprimibles(): Promise<QrImprimible[]> {
  if (USE_MOCKS) throw new Error(SIN_DEMO)
  const res = await api.get<{ items: QrImprimible[] }>('/printable-qrs', { query: { active: 1 } })
  return res.items
}

export async function crearQrImprimible(productId: number, clave: string, forceNew = false): Promise<QrImprimible> {
  if (USE_MOCKS) throw new Error(SIN_DEMO)
  return api.post<QrImprimible>(
    '/printable-qrs',
    { product_id: productId, force_new: forceNew || undefined },
    { headers: cabeceraIdempotencia(clave) },
  )
}

export async function desactivarQrImprimible(id: number): Promise<void> {
  if (USE_MOCKS) throw new Error(SIN_DEMO)
  await api.post(`/printable-qrs/${id}/deactivate`)
}
