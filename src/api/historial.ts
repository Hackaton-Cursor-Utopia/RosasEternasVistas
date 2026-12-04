import { api, ApiError, NetworkError } from './client'
import { USE_MOCKS } from '../lib/env'
import { listarVentasDemo } from '../mocks/panel.mock'
import type { CanalVenta, EstadoVenta, Venta } from '../types/models'

export interface FiltrosHistorial {
  /** Rango en hora de la Ciudad de México, calculado por el servidor. */
  period?: 'today' | 'week' | 'month'
  status?: EstadoVenta | 'revisar' | ''
  channel?: CanalVenta | ''
}

export interface ListaVentas {
  items: Venta[]
  total: number
  limit: number
  offset: number
  summary: { count: number; total: string; tax_total: string; amount_paid: string; balance: string }
}

const NOMBRE_PERIODO: Record<string, string> = { today: 'hoy', week: 'semana', month: 'mes' }

function consulta(f: FiltrosHistorial) {
  return {
    period: f.period || undefined,
    status: f.status || undefined,
    channel: f.channel || undefined,
  }
}

export async function listarVentas(f: FiltrosHistorial, offset = 0, limit = 25): Promise<ListaVentas> {
  if (USE_MOCKS) return listarVentasDemo(f, offset, limit)
  return api.get<ListaVentas>('/sales', { query: { ...consulta(f), limit, offset } })
}

/** Descarga el CSV con los mismos filtros de la lista. `payment`: una fila por pago recibido. */
export async function exportarCsv(f: FiltrosHistorial, por: 'payment' | 'sale'): Promise<void> {
  if (USE_MOCKS) throw new Error('Exportar el CSV necesita el servidor: en la demostración no hay archivo que descargar.')
  const url = new URL('/api/sales/export.csv', window.location.origin)
  for (const [k, v] of Object.entries({ ...consulta(f), by: por })) {
    if (v) url.searchParams.set(k, String(v))
  }
  let res: Response
  try {
    res = await fetch(url, { credentials: 'include' })
  } catch {
    throw new NetworkError()
  }
  if (!res.ok) {
    let payload: unknown = null
    try {
      payload = await res.json()
    } catch {
      // cuerpo no JSON
    }
    const mensaje = (payload as { error?: string } | null)?.error
    throw new ApiError(mensaje ?? `No se pudo exportar (${res.status}).`, res.status, payload)
  }
  const blob = await res.blob()
  const enlace = document.createElement('a')
  enlace.href = URL.createObjectURL(blob)
  enlace.download = `ventas-${NOMBRE_PERIODO[f.period ?? ''] ?? 'todas'}-${por === 'payment' ? 'pagos' : 'ventas'}.csv`
  document.body.append(enlace)
  enlace.click()
  enlace.remove()
  setTimeout(() => URL.revokeObjectURL(enlace.href), 1000)
}
