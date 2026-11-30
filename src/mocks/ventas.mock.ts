/**
 * Ventas y cobros de mentira para VITE_USE_MOCKS=true. Nunca se usan contra el
 * servidor real y las pantallas las identifican como demostración: no hay QR ni
 * dinero.
 */
import { obtenerProductosMemoria } from '../api/products'
import { ENVIO_CDMX, EXTRAS_LUJO, RAMOS_EXPRESS } from '../lib/atelier'
import {
  actualizarPedidoLocal,
  buscarPedidoLocal,
  guardarPedidoLocal,
  liquidarSaldoPedido,
  obtenerPedidosLocales,
} from '../lib/ordersStorage'
import type { NuevaVenta, ResumenPanel, VentaCreada } from '../api/sales'
import type { MetodoTienda, NuevoPedidoTienda, PedidoTiendaCreado } from '../api/shop'
import type { CobroSolicitado } from '../api/payments'
import type {
  Cobro,
  Cotizacion,
  PedidoTienda,
  RenglonVenta,
  TipoEntregaApi,
  Venta,
} from '../types/models'

const CLAVE = 'de-demo-ventas'
const MINUTOS_VIGENCIA = 15

type VentaDemo = { token: string; venta: Venta; items: PedidoTienda['items'] }

function leer(): VentaDemo[] {
  try {
    return JSON.parse(localStorage.getItem(CLAVE) ?? '[]') as VentaDemo[]
  } catch {
    return []
  }
}

function guardar(lista: VentaDemo[]): void {
  localStorage.setItem(CLAVE, JSON.stringify(lista))
}

const dinero = (n: number) => n.toFixed(2)

export function cotizarDemo(renglones: RenglonVenta[], entrega: TipoEntregaApi): Cotizacion {
  const items = renglones.map((r) => {
    const producto = obtenerProductosMemoria().find((p) => Number(p.id) === r.product_id)
    const ramo = RAMOS_EXPRESS.find((x) => x.rosas === r.custom?.roses)
    const unitario = producto?.precioUnitario ?? ramo?.precioUnitario ?? 0
    const extras = (r.extras ?? []).flatMap(({ key }) => {
      const extra = EXTRAS_LUJO.find((e) => e.id === key)
      return extra
        ? [{ key, name: extra.label, qty: r.qty, line_total: dinero(extra.precio * r.qty) }]
        : []
    })
    return {
      name: producto?.nombre ?? `Ramo personalizado ${r.custom?.roses ?? 0} rosas`,
      qty: r.qty,
      unit_price: dinero(unitario),
      line_total: dinero(unitario * r.qty),
      extras,
    }
  })
  const renglonesTotal = items.reduce(
    (suma, i) => suma + Number(i.line_total) + i.extras.reduce((s, e) => s + Number(e.line_total), 0),
    0,
  )
  const envio = entrega === 'delivery' ? ENVIO_CDMX.precio : 0
  const total = renglonesTotal + envio
  return {
    items,
    subtotal: dinero(renglonesTotal / 1.16),
    extras_total: dinero(0),
    tax_total: dinero(renglonesTotal - renglonesTotal / 1.16),
    shipping_cost: dinero(envio),
    total: dinero(total),
    deposit_allowed: true,
    deposit_percent: '50',
    deposit_amount: dinero(total / 2),
  }
}

function nuevoCobro(metodo: MetodoTienda, monto: string, anticipo: boolean): Cobro {
  return {
    id: Date.now(),
    kind: anticipo ? 'deposit' : 'full',
    method: metodo === 'qr' ? 'codi_qr' : 'codi_push',
    status: 'pending',
    amount: monto,
    qr_string: null, // sin QR falso
    push_phone_masked: null,
    expires_at: new Date(Date.now() + MINUTOS_VIGENCIA * 60_000).toISOString(),
    paid_at: null,
    counted: false,
    review_reason: null,
    review_resolution: null,
  }
}

function registrar(
  body: NuevaVenta | NuevoPedidoTienda,
  metodo: MetodoTienda | null,
): VentaDemo {
  const entrega = body.delivery?.type ?? 'pickup'
  const cotizacion = cotizarDemo(body.items, entrega)
  const id = Date.now()
  const folio = `DEMO-${String(id).slice(-6)}`
  const anticipo = body.payment_plan === 'deposit'
  const monto = anticipo ? (cotizacion.deposit_amount ?? cotizacion.total) : cotizacion.total
  const venta: Venta = {
    id,
    folio,
    status: 'pending',
    order_status: 'Pendiente',
    payment_status: 'pending',
    payment_plan: body.payment_plan,
    total: cotizacion.total,
    shipping_cost: cotizacion.shipping_cost,
    tax_total: cotizacion.tax_total,
    amount_paid: dinero(0),
    balance: cotizacion.total,
    customer: {
      id: 0,
      name: body.customer?.name ?? 'Cliente de mostrador',
      phone: body.customer?.phone ?? null,
      walk_in: !body.customer,
    },
    payments: metodo ? [nuevoCobro(metodo, monto, anticipo)] : [],
  }
  const registro: VentaDemo = {
    token: `demo-${id}`,
    venta,
    items: cotizacion.items.map((i) => ({
      name: i.name,
      qty: i.qty,
      unit_price: i.unit_price,
      extras: i.extras.map((e) => e.name),
    })),
  }
  guardar([registro, ...leer()])
  guardarPedidoLocal({
    id: String(id),
    folio,
    fecha: 'Hoy',
    clienteNombre: venta.customer.name,
    clienteTelefono: venta.customer.phone ?? '',
    productoNombre: cotizacion.items.map((i) => i.name).join(', '),
    productoPiezas: body.items[0]?.custom?.roses ?? 0,
    entrega: entrega === 'delivery' ? 'envio' : 'recoger',
    modalidad: anticipo ? 'anticipo' : 'completo',
    total: Number(venta.total),
    pagadoHoy: 0,
    saldoRestante: Number(venta.total),
    estado: 'taller',
    referencia: folio,
    estadoPago: 'pendiente',
  })
  return registro
}

export function crearVentaDemo(body: NuevaVenta): VentaCreada {
  const metodo = body.charge.method === 'none' ? null : body.charge.method
  const { venta } = registrar(body, metodo)
  return { sale: venta, payment: venta.payments[0] ?? null }
}

export function consultarVentaDemo(id: number): Venta {
  const registro = leer().find((r) => r.venta.id === id)
  if (registro) return registro.venta
  // Pedidos de demostración que ya estaban en el libro local.
  const local = obtenerPedidosLocales().find((p) => Number(p.id) === id)
  if (!local) throw new Error('Venta de demostración no encontrada.')
  return {
    id,
    folio: local.folio,
    status: local.saldoRestante <= 0 ? 'paid' : 'pending',
    order_status: 'Pendiente',
    payment_status: local.saldoRestante <= 0 ? 'paid' : 'pending',
    payment_plan: 'full',
    total: dinero(local.total),
    shipping_cost: dinero(0),
    tax_total: dinero(0),
    amount_paid: dinero(local.pagadoHoy),
    balance: dinero(local.saldoRestante),
    customer: { id: 0, name: local.clienteNombre, phone: local.clienteTelefono, walk_in: false },
    payments: [],
  }
}

export function cobrarPorFolioDemo(folio: string, metodo: MetodoTienda): CobroSolicitado {
  const lista = leer()
  const registro = lista.find((r) => r.venta.folio === folio.toUpperCase())
  const saldo = registro?.venta.balance ?? dinero(buscarPedidoLocal(folio)?.saldoRestante ?? 0)
  const cobro = nuevoCobro(metodo, saldo, false)
  if (registro) {
    registro.venta.payments = [...registro.venta.payments, cobro]
    guardar(lista)
  }
  return { ok: true, paymentId: cobro.id, montoCobrado: Number(saldo), expiresAt: cobro.expires_at! }
}

export function crearPedidoTiendaDemo(body: NuevoPedidoTienda): PedidoTiendaCreado {
  const { token, venta } = registrar(body, body.pay_method)
  const cobro = venta.payments[0]
  return {
    order_token: token,
    folio: venta.folio,
    total: venta.total,
    shipping_cost: venta.shipping_cost,
    payment: cobro,
  }
}

export function consultarPedidoDemo(token: string): PedidoTienda {
  const registro = leer().find((r) => r.token === token)
  if (!registro) throw new Error('Pedido de demostración no encontrado.')
  const { venta, items } = registro
  const vigente = venta.payments.findLast((p) => p.status === 'pending') ?? null
  return {
    order_number: venta.id,
    folio: venta.folio,
    status: venta.status,
    payment_status: venta.payment_status,
    order_status: venta.order_status,
    total: venta.total,
    shipping_cost: venta.shipping_cost,
    amount_paid: venta.amount_paid,
    balance: venta.balance,
    items,
    payment: vigente,
    can_retry: !vigente && venta.status !== 'paid',
  }
}

export function reintentarPagoDemo(token: string, metodo: MetodoTienda): void {
  const registro = leer().find((r) => r.token === token)
  if (registro) cobrarPorFolioDemo(registro.venta.folio, metodo)
}

/** Botón "Simular pago" visible solo en modo demostración. */
export function simularPagoDemo(folio: string): void {
  const lista = leer()
  const registro = lista.find((r) => r.venta.folio === folio.toUpperCase())
  if (registro) {
    const { venta } = registro
    venta.status = 'paid'
    venta.payment_status = 'paid'
    venta.amount_paid = venta.total
    venta.balance = dinero(0)
    venta.payments = venta.payments.map((p) => ({ ...p, status: 'paid', counted: true }))
    guardar(lista)
  }
  liquidarSaldoPedido(folio)
}

export function cancelarVentaDemo(id: number): void {
  const lista = leer()
  const registro = lista.find((r) => r.venta.id === id)
  if (registro) {
    registro.venta.status = 'cancelled'
    registro.venta.order_status = 'Cancelado'
    guardar(lista)
  }
  const local = obtenerPedidosLocales().find((p) => Number(p.id) === id)
  if (local) actualizarPedidoLocal(local.folio, { activo: false })
}

export function resumenDemo(): ResumenPanel {
  const pedidos = obtenerPedidosLocales().filter((p) => p.activo !== false)
  const conSaldo = pedidos.filter((p) => p.saldoRestante > 0)
  return {
    ventas: {
      count: pedidos.length,
      total: dinero(pedidos.reduce((s, p) => s + p.total, 0)),
      amount_paid: dinero(pedidos.reduce((s, p) => s + p.pagadoHoy, 0)),
    },
    porCobrar: {
      customers: conSaldo.length,
      balance: dinero(conSaldo.reduce((s, p) => s + p.saldoRestante, 0)),
    },
  }
}
