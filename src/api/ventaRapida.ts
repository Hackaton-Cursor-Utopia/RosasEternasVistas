import { api } from './client'
import { USE_MOCKS } from '../lib/env'
import { cabeceraIdempotencia, claveReutilizable, liberarClave } from '../lib/idempotencia'
import { actualizarProductoCatalogo, obtenerProductosMemoria } from './products'

/** Venta de vitrina de 1 pieza, pagada por otro medio (no CoDi) y entregada al momento. */
export async function registrarVentaOtroMedio(productoId: string): Promise<void> {
  if (USE_MOCKS) {
    const p = obtenerProductosMemoria().find((x) => x.id === productoId)
    if (!p || p.stock <= 0) throw new Error('Ese arreglo ya no tiene piezas.')
    const stock = p.stock - 1
    actualizarProductoCatalogo(productoId, { stock, ...(stock === 0 ? { estado: 'agotado', badge: 'Agotado' } : {}) })
    return
  }
  const body = {
    items: [{ product_id: Number(productoId), qty: 1 }],
    charge: { method: 'manual', manual_method: 'cash' },
    immediate_delivery: true,
  }
  const ambito = `venta-otro-medio-${productoId}`
  await api.post('/sales', body, { headers: cabeceraIdempotencia(claveReutilizable(ambito, body)) })
  liberarClave(ambito)
  window.dispatchEvent(new Event('catalogo-updated'))
}
