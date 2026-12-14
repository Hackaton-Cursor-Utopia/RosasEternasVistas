import type { MetodoEntrega, ModalidadPago } from '../types/models'
import { formatMxn, formatMxnExact, ZONA_MX } from './format'
import { PEDIDOS_MOCK } from '../mocks/sales.mock'

// v3: los pedidos de ejemplo traen entrega, horario y renglones.
const STORAGE_KEY = 'de-pedidos-dispositivo-v3'

export type EstadoPago = 'pendiente' | 'verificando' | 'pagado' | 'rechazado'

/** Un renglón del pedido (null = el servidor no lo sabe). */
export interface LineaPedido {
  nombre: string
  cantidad: number
  piezas: number | null
  precioUnitario: number | null
  total: number | null
  personalizado: boolean
  colorRosas: string | null
  colorRosas2: string | null
  colorPapel: string | null
  colorPapel2: string | null
  colorMono: string | null
  extras: string[]
  imagenUrl: string | null
}

export interface DireccionDetalle {
  calle: string | null
  interior: string | null
  colonia: string | null
  alcaldia: string | null
  cp: string | null
  referencias: string | null
  recibe: string | null
  telRecibe: string | null
}

export interface PedidoGuardado {
  id: string
  folio: string
  fecha: string
  clienteNombre: string
  clienteTelefono: string
  clienteCorreo?: string
  productoNombre: string
  productoPiezas: number
  colorRosas?: string
  colorPapel?: string
  colorMono?: string
  entrega: MetodoEntrega
  direccion?: string
  sucursalNombre?: string
  modalidad: ModalidadPago
  total: number
  pagadoHoy: number
  saldoRestante: number
  estado: 'taller' | 'listo' | 'envio' | 'entregado'
  referencia: string
  estadoPago?: EstadoPago
  fechaPago?: string
  /** Campos del servidor: lo ya pagado y lo que toca cobrar ahora. */
  montoPagado?: number
  montoPorPagar?: number
  reciboEnviadoWhatsApp?: string
  reciboEnviadoCorreo?: string
  // Nuevos campos para taller y vendedor
  tipoVenta?: 'existencia' | 'encargo'
  notaInterna?: string
  dedicatoriaPara?: string
  dedicatoriaDe?: string
  dedicatoriaMensaje?: string
  activo?: boolean
  /** Del servidor: de dónde vino el pedido. */
  canal?: 'tienda' | 'mostrador' | 'express'
  /** Inicio ISO del horario de entrega o recolección elegido. */
  entregaProgramada?: string | null
  /** Pedido de la tienda: para entregarlo hace falta el código del cliente (o un motivo). */
  requiereCodigoEntrega?: boolean
  direccionDetalle?: DireccionDetalle | null
  lineas?: LineaPedido[]
}

/** Inicio ISO (hora de CDMX) de un horario dentro de `dias` días, p. ej. 10 → 10:00. */
function horarioEnDias(dias: number, hora: number): string {
  const d = new Date(Date.now() + dias * 86_400_000)
  const fecha = d.toLocaleDateString('en-CA', { timeZone: ZONA_MX })
  return `${fecha}T${String(hora).padStart(2, '0')}:00:00-06:00`
}

const LINEA_BASE: LineaPedido = {
  nombre: '',
  cantidad: 1,
  piezas: null,
  precioUnitario: null,
  total: null,
  personalizado: false,
  colorRosas: null,
  colorRosas2: null,
  colorPapel: null,
  colorPapel2: null,
  colorMono: null,
  extras: [],
  imagenUrl: null,
}

/** Datos extra de los pedidos de ejemplo, para ver entrega, horario y renglones en la demostración. */
function detalleDemo(id: string): Partial<PedidoGuardado> {
  switch (id) {
    case '9002':
      return {
        canal: 'mostrador',
        entregaProgramada: horarioEnDias(1, 13),
        direccionDetalle: null,
        lineas: [
          { ...LINEA_BASE, nombre: 'Ramo Noche y Pasión', piezas: 12, precioUnitario: 383, total: 383, colorRosas: 'Rojo pasión', colorPapel: 'Negro' },
        ],
      }
    case '9003':
      return {
        canal: 'express',
        lineas: [{ ...LINEA_BASE, nombre: 'Ramo por encargo (venta express)', precioUnitario: 450, total: 450 }],
      }
    case '9006':
      return {
        canal: 'tienda',
        requiereCodigoEntrega: true,
        entregaProgramada: horarioEnDias(2, 16),
        direccionDetalle: {
          calle: 'Av. Universidad 1200',
          interior: '4',
          colonia: 'Del Valle',
          alcaldia: 'Benito Juárez',
          cp: '03100',
          referencias: 'Portón negro, tocar el timbre 4.',
          recibe: 'Carlos Hernández',
          telRecibe: '5543218765',
        },
        dedicatoriaPara: 'Ana',
        dedicatoriaDe: 'Carlos',
        dedicatoriaMensaje: 'Feliz aniversario, te quiero siempre.',
        lineas: [
          {
            ...LINEA_BASE,
            nombre: 'Ramo Personalizado 24 Rosas',
            piezas: 24,
            precioUnitario: 464,
            total: 464,
            personalizado: true,
            colorRosas: 'Azul océano',
            colorRosas2: 'Blanco',
            colorPapel: 'Azul marino',
            colorPapel2: 'Crema',
            colorMono: 'Plata',
            extras: ['Listón de seda', 'Mariposas'],
          },
        ],
      }
    default:
      return {}
  }
}

// Convertir pedidos mock iniciales a PedidoGuardado si está vacío
function getInitialOrders(): PedidoGuardado[] {
  return PEDIDOS_MOCK.map((m) => {
    const estado = m.estados.includes('envio')
      ? 'envio'
      : m.badgeTone === 'listo'
        ? 'listo'
        : 'taller'
    return {
      id: m.id,
      folio: m.folio.replace('#', ''),
      fecha: 'Hoy',
      clienteNombre: m.clienteNombre,
      clienteTelefono: m.clienteTelefono,
      productoNombre: m.descripcion,
      productoPiezas: 12,
      entrega: /env[ií]o/i.test(m.entregaEtiqueta) || m.entregaEtiqueta.toLowerCase().includes('roma') || m.entregaEtiqueta.toLowerCase().includes('camioneta') ? 'envio' : 'recoger',
      direccion: m.entregaEtiqueta,
      sucursalNombre: 'Local Dulce Eternidad (UPIICSA)',
      modalidad: m.saldoPendiente > 0 ? 'anticipo' : 'completo',
      total: m.total,
      pagadoHoy: m.montoCobrado,
      saldoRestante: m.saldoPendiente,
      estado,
      referencia: `HBE-${m.folio.replace(/\D/g, '')}`,
      estadoPago: m.saldoPendiente === 0 ? 'pagado' : 'pendiente',
      tipoVenta: m.id === '9006' ? undefined : 'encargo', // 9006 simula un pedido de la tienda
      notaInterna: m.nota,
      activo: true,
      ...detalleDemo(m.id),
    }
  })
}

export function guardarPedidoLocal(pedido: PedidoGuardado): void {
  try {
    const list = obtenerPedidosLocales()
    const cleanPedido = {
      ...pedido,
      folio: pedido.folio.replace('#', '').toUpperCase(),
      activo: pedido.activo !== false,
    }
    const updated = [cleanPedido, ...list.filter((p) => p.folio.toUpperCase() !== cleanPedido.folio)]
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
    window.dispatchEvent(new Event('pedidos-updated'))
  } catch {
    // storage not available
  }
}

export function obtenerPedidosLocales(): PedidoGuardado[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      const initial = getInitialOrders()
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initial))
      return initial
    }
    const list: PedidoGuardado[] = JSON.parse(raw)
    return list
  } catch {
    return []
  }
}

export function buscarPedidoLocal(folio: string): PedidoGuardado | undefined {
  const list = obtenerPedidosLocales()
  const clean = folio.replace('#', '').trim().toLowerCase()
  return list.find((p) => p.folio.replace('#', '').trim().toLowerCase() === clean)
}

export function actualizarPedidoLocal(
  folio: string,
  updates: Partial<PedidoGuardado>
): PedidoGuardado | undefined {
  try {
    const list = obtenerPedidosLocales()
    const clean = folio.replace('#', '').trim().toLowerCase()
    const index = list.findIndex((p) => p.folio.replace('#', '').trim().toLowerCase() === clean)
    if (index === -1) return undefined
    const updated = { ...list[index], ...updates }
    list[index] = updated
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
    window.dispatchEvent(new Event('pedidos-updated'))
    return updated
  } catch {
    return undefined
  }
}

export function cambiarEstadoPedido(
  folio: string,
  nuevoEstado: 'taller' | 'listo' | 'envio' | 'entregado'
): PedidoGuardado | undefined {
  return actualizarPedidoLocal(folio, { estado: nuevoEstado })
}

export function liquidarSaldoPedido(folio: string): PedidoGuardado | undefined {
  const actual = buscarPedidoLocal(folio)
  if (!actual) return undefined
  return actualizarPedidoLocal(folio, {
    saldoRestante: 0,
    pagadoHoy: actual.total,
    estadoPago: 'pagado',
    fechaPago: new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', timeZone: ZONA_MX }),
  })
}

/**
 * Genera el formato de texto oficial del Ticket / Recibo Digital de Dulce Eternidad Atelier
 */
export function generarTextoTicket(pedido: PedidoGuardado): string {
  const entregaTexto =
    pedido.entrega === 'envio'
      ? `🚗 Domicilio CDMX: ${pedido.direccion || 'Dirección registrada'}`
      : `🏪 Pick-up: ${pedido.sucursalNombre || 'Local Dulce Eternidad (UPIICSA)'}`

  const estadoPagoTexto =
    pedido.estadoPago === 'pagado'
      ? '✅ PAGADO Y ACREDITADO'
      : '🟡 PENDIENTE DE VALIDACIÓN'

  return `━━━━━━━━━━━━━━━━━━━━━━━━━
🌸 *DULCE ETERNIDAD ATELIER CDMX* 🌸
     *Comprobante Oficial de Encargo*
━━━━━━━━━━━━━━━━━━━━━━━━━
📄 *Folio de Pedido:* ${pedido.folio}
📅 *Fecha:* ${pedido.fecha}
${pedido.clienteNombre ? `👤 *Cliente:* ${pedido.clienteNombre}\n` : ''}${pedido.clienteTelefono ? `📱 *Teléfono:* +${pedido.clienteTelefono}\n` : ''}${pedido.clienteCorreo ? `✉️ *Correo:* ${pedido.clienteCorreo}\n` : ''}
📍 *Modalidad de Entrega:*
${entregaTexto}

💐 *Detalle del Ramo:*
• ${pedido.productoNombre}${pedido.productoPiezas > 0 ? ` (${pedido.productoPiezas} Rosas)` : ''}
${pedido.colorRosas ? `• Tono Rosas: ${pedido.colorRosas}\n` : ''}${pedido.colorPapel ? `• Papel: ${pedido.colorPapel}\n` : ''}${pedido.dedicatoriaMensaje ? `💌 *Dedicatoria:* "${pedido.dedicatoriaMensaje}"\n` : ''}
💰 *Desglose de Pago:*
• Total: ${formatMxn(pedido.total)} MXN
• Abonado: ${formatMxnExact(pedido.pagadoHoy)}
${pedido.saldoRestante > 0 ? `• Saldo Pendiente: ${formatMxn(pedido.saldoRestante)} MXN` : '• Saldo Pendiente: $0.00 MXN (100% Liquidado)'}
• Estatus: ${estadoPagoTexto}
━━━━━━━━━━━━━━━━━━━━━━━━━`
}
