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
import { diaCdmx, semillaVentas, type VentaDemo } from './semilla.mock'
import type { NuevaVenta, NuevoCobro, VentaCreada } from '../api/sales'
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

// v2: ahora trae ventas de ejemplo. Las de ejemplo se regeneran cada día para que "hoy" siempre tenga datos.
const CLAVE = 'de-demo-ventas-v2'
const MINUTOS_VIGENCIA = 15

type Almacen = { dia: string; lista: VentaDemo[] }

/** Datos de entrega que el servidor devuelve y la semilla no trae. */
type EntregaDemo = { scheduled_at?: string | null; delivery_type?: 'pickup' | 'delivery' }

const esSemilla = (r: VentaDemo) => r.token.startsWith('semilla-')

function leer(): VentaDemo[] {
  const hoy = diaCdmx(Date.now())
  let guardado: Almacen | null = null
  try {
    guardado = JSON.parse(localStorage.getItem(CLAVE) ?? 'null') as Almacen | null
  } catch {
    guardado = null
  }
  if (guardado && guardado.dia === hoy && Array.isArray(guardado.lista)) return guardado.lista
  // Día nuevo (o primera vez): ejemplos frescos más lo que se vendió en la demostración.
  const propias = guardado && Array.isArray(guardado.lista) ? guardado.lista.filter((r) => !esSemilla(r)) : []
  const lista = [...propias, ...semillaVentas()]
  guardar(lista)
  return lista
}

function guardar(lista: VentaDemo[]): void {
  try {
    localStorage.setItem(CLAVE, JSON.stringify({ dia: diaCdmx(Date.now()), lista } satisfies Almacen))
  } catch {
    // sin espacio o sin almacenamiento: la demostración sigue con lo que hay en memoria
  }
}

/** Todas las ventas de demostración, la más reciente primero. */
export function leerVentasDemo(): VentaDemo[] {
  return leer().toSorted((a, b) => (b.venta.created_at ?? '').localeCompare(a.venta.created_at ?? ''))
}

export function guardarVentasDemo(lista: VentaDemo[]): void {
  guardar(lista)
}

const dinero = (n: number) => n.toFixed(2)

// Dinero en centavos enteros y la misma regla del servidor (pricing.py): redondeo por renglón, mitad hacia arriba,
// IVA de 16 %. Los arreglos traen precio final (IVA incluido); `precioextra` de un extra es SIN IVA y el IVA se le suma.
const TASA_DEMO = 16
const aCentavos = (n: number) => Math.round(n * 100)
const deCentavos = (c: number) => (c / 100).toFixed(2)
/** Neto de un precio con IVA (net_price). */
const netoDe = (brutoC: number) => Math.floor((200 * brutoC + (100 + TASA_DEMO)) / (2 * (100 + TASA_DEMO)))
/** Precio con IVA de un neto (gross_price). */
const brutoDe = (netoC: number) => Math.floor((netoC * (100 + TASA_DEMO) + 50) / 100)

export function cotizarDemo(renglones: RenglonVenta[], entrega: TipoEntregaApi): Cotizacion {
  let subtotalC = 0 // renglones sin IVA
  let extrasSubtotalC = 0 // extras sin IVA
  let impuestoC = 0
  const items = renglones.map((r) => {
    const producto = obtenerProductosMemoria().find((p) => Number(p.id) === r.product_id)
    const ramo = RAMOS_EXPRESS.find((x) => x.rosas === r.custom?.roses)
    const unitarioC = aCentavos(producto?.precioUnitario ?? ramo?.precioUnitario ?? 0)
    const lineaC = unitarioC * r.qty
    const netoLineaC = netoDe(unitarioC) * r.qty
    subtotalC += netoLineaC
    impuestoC += lineaC - netoLineaC
    const extras = (r.extras ?? []).flatMap(({ key }) => {
      const extra = EXTRAS_LUJO.find((e) => e.id === key)
      if (!extra) return []
      const netoC = aCentavos(extra.precio) // sin IVA, como `precioextra` del servidor
      const totalExtraC = brutoDe(netoC) * r.qty
      extrasSubtotalC += netoC * r.qty
      impuestoC += totalExtraC - netoC * r.qty
      return [{ key, name: extra.label, qty: r.qty, line_total: deCentavos(totalExtraC) }]
    })
    return {
      name: producto?.nombre ?? `Ramo personalizado ${r.custom?.roses ?? 0} rosas`,
      qty: r.qty,
      unit_price: deCentavos(unitarioC),
      line_total: deCentavos(lineaC),
      extras,
    }
  })
  const envioC = entrega === 'delivery' ? aCentavos(ENVIO_CDMX.precio) : 0
  const totalC = subtotalC + extrasSubtotalC + impuestoC + envioC
  return {
    items,
    subtotal: deCentavos(subtotalC),
    extras_total: deCentavos(extrasSubtotalC),
    tax_total: deCentavos(impuestoC),
    shipping_cost: deCentavos(envioC),
    total: deCentavos(totalC),
    deposit_allowed: true,
    deposit_percent: '50',
    deposit_amount: deCentavos(Math.floor((totalC + 1) / 2)),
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
      // Un cliente con teléfono conserva el mismo id en la demostración para juntar sus compras.
      id: body.customer ? 100_000 + (Number(body.customer.phone.replace(/\D/g, '').slice(-6)) || 1) : 0,
      name: body.customer?.name ?? 'Cliente de mostrador',
      phone: body.customer?.phone ?? null,
      walk_in: !body.customer,
    },
    channel: 'channel' in body ? body.channel : 'shop',
    created_at: new Date(id).toISOString(),
    items_summary: cotizacion.items.map((i) => (i.qty > 1 ? `${i.name} x${i.qty}` : i.name)).join(', '),
    items: cotizacion.items.map((i, n) => ({
      id: id * 10 + n,
      product_id: null,
      name: i.name,
      qty: i.qty,
      unit_price: i.unit_price,
      line_total: i.line_total,
      description: null,
      image_url: body.items[n]?.express?.image_url ?? null,
    })),
    payments: metodo ? [nuevoCobro(metodo, monto, anticipo)] : [],
  }
  const registro: VentaDemo & EntregaDemo = {
    token: `demo-${id}`,
    scheduled_at: body.delivery?.scheduled_at ?? null,
    delivery_type: entrega,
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
    estado: 'channel' in body && body.immediate_delivery ? 'listo' : 'taller',
    referencia: folio,
    estadoPago: 'pendiente',
    // Venta del panel: aparece en Pedidos aunque no se haya cobrado. La de la tienda pide el código del cliente.
    tipoVenta: 'channel' in body ? (body.immediate_delivery ? 'existencia' : 'encargo') : undefined,
    canal: 'channel' in body ? (body.channel === 'express' ? 'express' : 'mostrador') : 'tienda',
    requiereCodigoEntrega: !('channel' in body),
    entregaProgramada: body.delivery?.scheduled_at ?? null,
    direccion: body.delivery?.address
      ? `${body.delivery.address.street}, ${body.delivery.address.neighborhood}`
      : undefined,
    direccionDetalle: body.delivery?.address
      ? {
          calle: body.delivery.address.street,
          interior: body.delivery.address.interior ?? null,
          colonia: body.delivery.address.neighborhood,
          alcaldia: null,
          cp: body.delivery.address.postal_code,
          referencias: body.delivery.address.references ?? null,
          recibe: null,
          telRecibe: null,
        }
      : null,
    lineas: cotizacion.items.map((i, n) => ({
      nombre: i.name,
      cantidad: i.qty,
      piezas: body.items[n]?.custom?.roses ?? null,
      precioUnitario: Number(i.unit_price),
      total: Number(i.line_total),
      personalizado: Boolean(body.items[n]?.custom),
      colorRosas: body.items[n]?.custom?.rose_color ?? null,
      colorRosas2: null,
      colorPapel: body.items[n]?.custom?.paper ?? null,
      colorPapel2: null,
      colorMono: body.items[n]?.custom?.ribbon ?? null,
      extras: i.extras.map((e) => e.name),
      imagenUrl: body.items[n]?.express?.image_url ?? null,
    })),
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
  const entregaDemo = registro as VentaDemo & EntregaDemo
  // Código de 4 dígitos derivado del folio; solo existe cuando ya hay algo pagado.
  const digitos = venta.folio.replace(/\D/g, '')
  const codigo = digitos.slice(-4).padStart(4, '0')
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
    payment_plan: venta.payment_plan,
    can_retry: !vigente && venta.status !== 'paid',
    delivery_code: Number(venta.amount_paid) > 0 ? codigo : null,
    scheduled_at: entregaDemo.scheduled_at ?? null,
    delivery_type: entregaDemo.delivery_type ?? 'pickup',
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
    const ahora = new Date().toISOString()
    // Se paga lo que pedían los cobros pendientes (el anticipo, si fue anticipo); sin cobro pendiente, todo el saldo.
    const pendienteC = venta.payments
      .filter((p) => p.status === 'pending')
      .reduce((suma, p) => suma + Math.round(Number(p.amount) * 100), 0)
    const totalC = Math.round(Number(venta.total) * 100)
    const pagadoC = Math.min(totalC, Math.round(Number(venta.amount_paid) * 100) + (pendienteC || totalC))
    const completo = pagadoC >= totalC
    venta.status = completo ? 'paid' : 'pending'
    venta.payment_status = completo ? 'paid' : 'partial'
    venta.amount_paid = deCentavos(pagadoC)
    venta.balance = deCentavos(totalC - pagadoC)
    if (completo) venta.settled_at = ahora
    // Solo se pagan los cobros que seguían pendientes; los vencidos o cancelados se quedan como estaban.
    venta.payments = venta.payments.map((p) =>
      p.status === 'pending' ? { ...p, status: 'paid', counted: true, paid_at: ahora, amount_received: p.amount } : p,
    )
    guardar(lista)
    if (!completo) return
    // Venta de mostrador "se lo lleva ahora": al liquidarse queda vendida y entregada.
    if (buscarPedidoLocal(folio)?.tipoVenta === 'existencia') venta.order_status = 'Entregado'
  }
  const liquidado = liquidarSaldoPedido(folio)
  if (liquidado?.tipoVenta === 'existencia' && liquidado.canal !== 'tienda') actualizarPedidoLocal(folio, { estado: 'entregado' })
}

/** "Cobrar saldo" o "Cobrar otro monto" de un cliente: deja un cobro pendiente sin QR (no hay dinero en la demostración). */
export function crearCobroDemo(ventaId: number, body: NuevoCobro): { sale: Venta; payment: Cobro } {
  const lista = leer()
  const registro = lista.find((r) => r.venta.id === ventaId)
  if (!registro) throw new Error('Venta de demostración no encontrada.')
  const { venta } = registro
  const saldo = Number(venta.balance)
  const monto = body.amount ? Number(body.amount) : saldo
  if (!(saldo > 0)) throw new Error('Esta venta ya no tiene saldo por cobrar.')
  if (!(monto > 0) || monto > saldo) throw new Error(`El monto no puede pasar de lo que falta (${dinero(saldo)}).`)
  const cobro: Cobro = {
    ...nuevoCobro(body.method, dinero(monto), false),
    id: Date.now(),
    kind: 'balance',
    push_phone_masked: body.method === 'push' ? `******${(body.phone ?? venta.customer.phone ?? '0000').slice(-4)}` : null,
  }
  venta.payments = [
    ...venta.payments.map((p) => (p.status === 'pending' ? { ...p, status: 'cancelled' as const } : p)),
    cobro,
  ]
  guardar(lista)
  return { sale: venta, payment: cobro }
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
