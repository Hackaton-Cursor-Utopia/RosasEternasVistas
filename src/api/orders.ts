import { api } from './client'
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

export async function updateEstadoPedido(
  folio: string,
  nuevoEstado: EstadoOperativo,
): Promise<ResultadoEstadoPedido> {
  if (USE_MOCKS) {
    const antes = obtenerPedidosLocales().find((p) => p.folio === folio)
    const local = cambiarEstadoPedido(folio, nuevoEstado)
    if (!local) throw new Error('Pedido no encontrado.')
    const cobra =
      nuevoEstado === 'entregado' &&
      antes &&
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
  const res = await api.patch<{ ok: boolean; pedido: PedidoGuardado; cobroSaldo?: CobroSaldoAuto | null }>(
    `/pedidos/${encodeURIComponent(folio)}/estado`,
    { estado: nuevoEstado },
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
