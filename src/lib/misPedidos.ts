import type { MetodoEntrega, ModalidadPago, PedidoTienda } from '../types/models'
import type { PedidoGuardado } from './ordersStorage'
import { ZONA_MX } from './format'

/**
 * Pedidos hechos desde este dispositivo. Solo guarda lo que el cliente capturó y
 * el token de seguimiento; montos y estados se consultan siempre al servidor.
 */
export interface PedidoDispositivo {
  token: string
  folio: string
  fecha: string
  clienteNombre: string
  /** 10 dígitos. */
  clienteTelefono: string
  clienteCorreo?: string
  productoNombre: string
  productoPiezas: number
  entrega: MetodoEntrega
  direccion?: string
  sucursalNombre?: string
  modalidad: ModalidadPago
  colorRosas?: string
  colorPapel?: string
  dedicatoriaPara?: string
  dedicatoriaDe?: string
  dedicatoriaMensaje?: string
  /** Momento en que se abrió WhatsApp o el correo para mandar el recibo. */
  reciboAbiertoWhatsApp?: string
  reciboAbiertoCorreo?: string
}

const CLAVE = 'de-mis-pedidos'

export function misPedidos(): PedidoDispositivo[] {
  try {
    const raw = localStorage.getItem(CLAVE)
    const lista: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(lista) ? (lista as PedidoDispositivo[]) : []
  } catch {
    return []
  }
}

export function guardarMiPedido(pedido: PedidoDispositivo): void {
  try {
    const resto = misPedidos().filter((p) => p.token !== pedido.token)
    localStorage.setItem(CLAVE, JSON.stringify([pedido, ...resto].slice(0, 30)))
  } catch {
    // Sin almacenamiento el pedido sigue disponible con el enlace de la página.
  }
}

export function buscarMiPedido(folio: string): PedidoDispositivo | undefined {
  const limpio = folio.replace('#', '').trim().toUpperCase()
  return misPedidos().find((p) => p.folio.toUpperCase() === limpio)
}

/** Une los datos locales con los montos del servidor para el ticket. */
export function comoTicket(
  pedido: PedidoTienda,
  local: PedidoDispositivo | undefined,
): PedidoGuardado {
  const total = Number(pedido.total)
  const pagado = Number(pedido.amount_paid)
  return {
    id: String(pedido.order_number),
    folio: pedido.folio,
    fecha:
      local?.fecha ??
      (pedido.created_at ? new Date(pedido.created_at).toLocaleDateString('es-MX', { timeZone: ZONA_MX }) : ''),
    // El servidor no devuelve datos del cliente: solo los conserva este navegador.
    clienteNombre: local?.clienteNombre ?? '',
    clienteTelefono: local ? `52${local.clienteTelefono}` : '',
    clienteCorreo: local?.clienteCorreo,
    productoNombre: pedido.items.map((i) => (i.qty > 1 ? `${i.name} x${i.qty}` : i.name)).join(', '),
    productoPiezas: local?.productoPiezas ?? 0,
    colorRosas: local?.colorRosas,
    colorPapel: local?.colorPapel,
    entrega: local?.entrega ?? (Number(pedido.shipping_cost) > 0 ? 'envio' : 'recoger'),
    direccion: local?.direccion,
    sucursalNombre: local?.sucursalNombre,
    modalidad: local?.modalidad ?? 'completo',
    total,
    pagadoHoy: pagado,
    saldoRestante: Number(pedido.balance),
    estado:
      pedido.order_status === 'Entregado'
        ? 'entregado'
        : pedido.order_status === 'EnRuta'
          ? 'envio'
          : pedido.order_status === 'Listo'
            ? 'listo'
            : 'taller',
    referencia: pedido.folio,
    estadoPago:
      pedido.payment_status === 'paid'
        ? 'pagado'
        : pedido.payment_status === 'revisar'
          ? 'verificando'
          : 'pendiente',
    dedicatoriaPara: local?.dedicatoriaPara,
    dedicatoriaDe: local?.dedicatoriaDe,
    dedicatoriaMensaje: local?.dedicatoriaMensaje,
  }
}
