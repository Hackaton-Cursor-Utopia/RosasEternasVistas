import { api, ApiError } from './client'
import { cabeceraIdempotencia, claveReutilizable, liberarClave } from '../lib/idempotencia'
import { USE_MOCKS } from '../lib/env'
import { formatMxn } from '../lib/format'
import {
  obtenerPedidosLocales,
  cambiarEstadoPedido,
  liquidarSaldoPedido,
  type PedidoGuardado,
} from '../lib/ordersStorage'

/*
 * Libro de pedidos (requiere sesión). Con el servidor real no se guarda copia en
 * el navegador: los datos de clientes no deben quedar en el dispositivo y un
 * fallo se muestra, no se disimula.
 */

export type EstadoOperativo = 'taller' | 'listo' | 'envio' | 'entregado'

export async function fetchPedidos(): Promise<PedidoGuardado[]> {
  if (USE_MOCKS) {
    // Igual que el servidor: un pedido de la tienda aparece hasta que tiene algún pago.
    return obtenerPedidosLocales().filter(
      (p) => p.tipoVenta || (p.montoPagado ?? p.pagadoHoy) > 0 || p.estadoPago === 'verificando',
    )
  }
  return api.get<PedidoGuardado[]>('/pedidos')
}

/** Cobro CoDi del saldo que el servidor envía solo al marcar entregado un pedido de la tienda. */
export interface CobroSaldoAuto {
  enviado: boolean
  monto: number
  mensaje: string
}

export interface ResultadoEstadoPedido {
  pedido: PedidoGuardado
  cobroSaldo: CobroSaldoAuto | null
}

/** Código que la demostración acepta como "el código del cliente". */
export const CODIGO_ENTREGA_DEMO = '1234'

export interface OpcionesEstado {
  /** Los 4 dígitos que tiene el cliente (pedidos de la tienda al marcar entregado). */
  codigoEntrega?: string
  /** Sin código: por qué se entrega igual (5 a 300 caracteres). */
  sinCodigoMotivo?: string
}

function errorDemo(mensaje: string, status: number, code: string): ApiError {
  return new ApiError(mensaje, status, { code })
}

export async function updateEstadoPedido(
  folio: string,
  nuevoEstado: EstadoOperativo,
  opciones: OpcionesEstado = {},
): Promise<ResultadoEstadoPedido> {
  if (USE_MOCKS) {
    const antes = obtenerPedidosLocales().find((p) => p.folio === folio)
    if (!antes) throw new Error('Pedido no encontrado.')
    // Mismas reglas que el servidor.
    if (antes.estado === 'entregado') throw errorDemo('El pedido ya fue entregado y no se puede cambiar.', 409, 'INVALID_TRANSITION')
    if (nuevoEstado === 'envio' && antes.entrega === 'recoger') {
      throw errorDemo('Un pedido para recoger en el local no puede ir en ruta.', 400, 'INVALID_TRANSITION')
    }
    if (nuevoEstado === 'entregado' && antes.requiereCodigoEntrega) {
      const motivo = opciones.sinCodigoMotivo?.trim() ?? ''
      if (opciones.codigoEntrega) {
        if (opciones.codigoEntrega !== CODIGO_ENTREGA_DEMO) {
          throw errorDemo('El código no es correcto. Pídeselo de nuevo al cliente.', 400, 'DELIVERY_CODE_INVALID')
        }
      } else if (motivo.length < 5 || motivo.length > 300) {
        throw errorDemo('Pide el código al cliente o escribe el motivo (5 a 300 caracteres).', 400, 'DELIVERY_CODE_REQUIRED')
      }
    }
    const local = cambiarEstadoPedido(folio, nuevoEstado)
    if (!local) throw new Error('Pedido no encontrado.')
    const cobra =
      nuevoEstado === 'entregado' &&
      !antes.tipoVenta &&
      antes.saldoRestante > 0 &&
      (antes.montoPagado ?? antes.pagadoHoy) > 0
    return {
      pedido: local,
      cobroSaldo: cobra
        ? {
            enviado: true,
            monto: antes.saldoRestante,
            mensaje: `Te enviamos la notificación de cobro CoDi por ${formatMxn(antes.saldoRestante)} MXN al celular del cliente.`,
          }
        : null,
    }
  }
  const cuerpo: Record<string, string> = { estado: nuevoEstado }
  if (opciones.codigoEntrega) cuerpo.codigoEntrega = opciones.codigoEntrega
  else if (opciones.sinCodigoMotivo) cuerpo.sinCodigoMotivo = opciones.sinCodigoMotivo.trim()
  const res = await api.patch<{ ok: boolean; pedido: PedidoGuardado; cobroSaldo?: CobroSaldoAuto | null }>(
    `/pedidos/${encodeURIComponent(folio)}/estado`,
    cuerpo,
  )
  window.dispatchEvent(new Event('pedidos-updated'))
  return { pedido: res.pedido, cobroSaldo: res.cobroSaldo ?? null }
}

/** Registra el saldo como pago MANUAL (efectivo o transferencia). No es un cobro CoDi. */
export async function liquidarSaldoPedidoApi(
  folio: string,
  metodo: 'efectivo' | 'transferencia',
): Promise<PedidoGuardado> {
  if (USE_MOCKS) {
    const local = liquidarSaldoPedido(folio)
    if (!local) throw new Error('Pedido no encontrado.')
    return local
  }
  const ambito = `liquidar-${folio}`
  const cuerpo = { metodo }
  const res = await api.post<{ ok: boolean; pedido: PedidoGuardado }>(
    `/pedidos/${encodeURIComponent(folio)}/liquidar`,
    cuerpo,
    { headers: cabeceraIdempotencia(claveReutilizable(ambito, cuerpo)) },
  )
  liberarClave(ambito)
  window.dispatchEvent(new Event('pedidos-updated'))
  return res.pedido
}
