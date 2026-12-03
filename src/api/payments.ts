import { apiRequest } from './client'
import { cabeceraIdempotencia, claveReutilizable, liberarClave } from '../lib/idempotencia'
import { USE_MOCKS } from '../lib/env'
import { cobrarPorFolioDemo } from '../mocks/ventas.mock'

/**
 * Cobros de un pedido ya registrado. El monto lo decide el servidor (anticipo o
 * saldo). No hay respuestas de respaldo: si pey falla, el error llega a la pantalla.
 */
export interface CobroSolicitado {
  ok: boolean
  paymentId: number
  montoCobrado: number
  expiresAt: string
  mensaje?: string
}

export async function solicitarCobroPushCodi(
  folio: string,
  telefono: string,
): Promise<CobroSolicitado> {
  if (USE_MOCKS) return cobrarPorFolioDemo(folio, 'push')
  const ambito = `push-${folio}`
  const body = { folio, telefono: telefono.replace(/\D/g, '') }
  const res = await apiRequest<CobroSolicitado>('pagos/solicitar-codi', {
    method: 'POST',
    body,
    headers: cabeceraIdempotencia(claveReutilizable(ambito, body)),
  })
  liberarClave(ambito)
  return res
}

/** Requiere sesión. Si ya hay un QR vigente por el mismo monto, el servidor lo reutiliza. */
export async function solicitarQrCobroCodi(folio: string): Promise<CobroSolicitado> {
  if (USE_MOCKS) return cobrarPorFolioDemo(folio, 'qr')
  const ambito = `qr-${folio}`
  const body = { folio }
  const res = await apiRequest<CobroSolicitado>('pagos/solicitar-qr', {
    method: 'POST',
    body,
    headers: cabeceraIdempotencia(claveReutilizable(ambito, body)),
  })
  liberarClave(ambito)
  return res
}
