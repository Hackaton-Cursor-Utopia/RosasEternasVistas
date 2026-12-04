/**
 * Ventas, cobros y clientes de ejemplo para VITE_USE_MOCKS=true, basados en el contrato de
 * Backend/docs/API.md. Las fechas se calculan respecto a hoy (hora de la Ciudad de México)
 * para que "Hoy" y "Esta semana" siempre tengan datos. Nunca se usa contra el servidor real.
 */
import type { Cobro, EstadoPagoVenta, EstadoVenta, PedidoTienda, RenglonVentaServidor, Venta, CanalVenta } from '../types/models'

export type VentaDemo = { token: string; venta: Venta; items: PedidoTienda['items'] }

const CDMX_UTC = 6 * 3600_000 // México no tiene horario de verano desde 2022

/** "AAAA-MM-DD" de un instante, en hora de la Ciudad de México. */
export function diaCdmx(instante: number | Date): string {
  return new Date(new Date(instante).getTime() - CDMX_UTC).toISOString().slice(0, 10)
}

/** Medianoche de hoy (CDMX) menos `dias` días, como instante UTC. */
function medianoche(dias: number, ahora: number): number {
  const [a, m, d] = diaCdmx(ahora).split('-').map(Number)
  return Date.UTC(a, m - 1, d - dias) + CDMX_UTC
}

const c2 = (centavos: number) => (centavos / 100).toFixed(2)
const aCentavos = (n: number) => Math.round(n * 100)

type Linea = { nombre: string; qty: number; unit: number; productoId?: number }
type Pago = {
  kind: Cobro['kind']
  method: Cobro['method']
  monto: number
  estado: Cobro['status']
  /** minutos después de crearse la venta */
  min?: number
  contado?: boolean
  revision?: string
  recibido?: number
}
type Definicion = {
  id: number
  canal: CanalVenta
  /** Instante de creación */
  creada: number
  cliente: { id: number; nombre: string; telefono: string } | null
  lineas: Linea[]
  plan?: 'full' | 'deposit'
  pagos: Pago[]
  cancelada?: boolean
  vencida?: boolean
  orden: string
  /** El pago pendiente sigue vigente (sin QR: no se inventa uno) */
  vigente?: boolean
}

function construir(d: Definicion, ahora: number): VentaDemo {
  const renglones: RenglonVentaServidor[] = d.lineas.map((l, i) => ({
    id: d.id * 10 + i,
    product_id: l.productoId ?? null,
    name: l.nombre,
    qty: l.qty,
    unit_price: c2(aCentavos(l.unit)),
    line_total: c2(aCentavos(l.unit) * l.qty),
    description: null,
  }))
  const total = d.lineas.reduce((s, l) => s + aCentavos(l.unit) * l.qty, 0)
  // IVA por renglón, como el servidor: neto unitario redondeado y el resto es IVA.
  const iva = d.lineas.reduce((s, l) => {
    const neto = Math.round((aCentavos(l.unit) * 100) / 116)
    return s + (aCentavos(l.unit) - neto) * l.qty
  }, 0)

  const pagos: Cobro[] = d.pagos.map((p, i) => {
    const creado = d.creada + (p.min ?? 0) * 60_000
    const pagado = p.estado === 'paid'
    return {
      id: d.id * 10 + i,
      kind: p.kind,
      method: p.method,
      status: p.estado,
      amount: c2(aCentavos(p.monto)),
      amount_received: pagado ? c2(aCentavos(p.recibido ?? p.monto)) : null,
      qr_string: null, // sin QR falso: no hay dinero en la demostración
      push_phone_masked: p.method === 'codi_push' && d.cliente ? `******${d.cliente.telefono.slice(-4)}` : null,
      expires_at: p.estado === 'pending' ? new Date(ahora + 12 * 60_000).toISOString() : new Date(creado + 15 * 60_000).toISOString(),
      paid_at: pagado ? new Date(creado + 60_000).toISOString() : null,
      created_at: new Date(creado).toISOString(),
      counted: pagado ? p.contado !== false : false,
      review_reason: p.revision ?? null,
      review_resolution: null,
    }
  })

  const pagado = pagos.filter((p) => p.status === 'paid' && p.counted).reduce((s, p) => s + aCentavos(Number(p.amount_received ?? p.amount)), 0)
  const enRevision = pagos.some((p) => p.review_reason && !p.counted)
  const liquidada = total > 0 && pagado >= total
  const status: EstadoVenta = d.cancelada ? 'cancelled' : d.vencida ? 'expired' : liquidada ? 'paid' : 'pending'
  const estadoPago: EstadoPagoVenta = enRevision ? 'revisar' : liquidada ? 'paid' : pagado > 0 ? 'partial' : 'pending'
  const ultimoPago = pagos.filter((p) => p.paid_at).map((p) => p.paid_at as string).sort().at(-1) ?? null

  const venta: Venta = {
    id: d.id,
    folio: `DE-DEMO-${d.id}`,
    channel: d.canal,
    created_at: new Date(d.creada).toISOString(),
    items: renglones,
    items_summary: d.lineas.map((l) => (l.qty > 1 ? `${l.nombre} x${l.qty}` : l.nombre)).join(', '),
    notes: null,
    settled_at: liquidada ? ultimoPago : null,
    status,
    order_status: d.cancelada ? 'Cancelado' : d.orden,
    payment_status: estadoPago,
    payment_plan: d.plan ?? 'full',
    total: c2(total),
    shipping_cost: '0.00',
    tax_total: c2(iva),
    amount_paid: c2(pagado),
    balance: c2(Math.max(0, total - pagado)),
    customer: d.cliente
      ? { id: d.cliente.id, name: d.cliente.nombre, phone: d.cliente.telefono, walk_in: false }
      : { id: 0, name: 'Cliente de mostrador', phone: null, walk_in: true },
    payments: pagos,
  }
  return {
    token: `semilla-${d.id}`,
    venta,
    items: d.lineas.map((l) => ({ name: l.nombre, qty: l.qty, unit_price: c2(aCentavos(l.unit)), extras: [] })),
  }
}

const LAURA = { id: 101, nombre: 'Laura Pérez', telefono: '5512345678' }
const MARIANA = { id: 102, nombre: 'Mariana López', telefono: '5587654321' }
const CARLOS = { id: 103, nombre: 'Carlos Hernández', telefono: '5543218765' }
const ANA = { id: 104, nombre: 'Ana Torres', telefono: '5598761234' }
const LUIS = { id: 105, nombre: 'Luis Ramírez', telefono: '5534567890' }
const PATRICIA = { id: 106, nombre: 'Patricia Gómez', telefono: '5576543210' }
const JORGE = { id: 107, nombre: 'Jorge Silva', telefono: '5511223344' }

/** Ventas de ejemplo: unas de hoy (con cobro pagado, anticipo, pendiente y en revisión) y otras de días anteriores. */
export function semillaVentas(ahora = Date.now()): VentaDemo[] {
  // Las de hoy se reparten entre la medianoche y este momento, para que nunca caigan en ayer.
  const hoy = (fraccion: number) => medianoche(0, ahora) + Math.max(60_000, (ahora - medianoche(0, ahora)) * fraccion)
  const dia = (dias: number, hora: number, minutos = 0) => medianoche(dias, ahora) + (hora * 60 + minutos) * 60_000

  const defs: Definicion[] = [
    { id: 9001, canal: 'pos', creada: hoy(0.15), cliente: null, lineas: [{ nombre: 'Ramo Bosque Encantado', qty: 1, unit: 348, productoId: 2 }], pagos: [{ kind: 'full', method: 'codi_qr', monto: 348, estado: 'paid', min: 2 }], orden: 'Entregado' },
    { id: 9002, canal: 'pos', creada: hoy(0.3), cliente: LAURA, plan: 'deposit', lineas: [{ nombre: 'Ramo Noche y Pasión', qty: 1, unit: 383, productoId: 1 }], pagos: [{ kind: 'deposit', method: 'codi_qr', monto: 114.9, estado: 'paid', min: 3 }], orden: 'Taller' },
    { id: 9003, canal: 'express', creada: hoy(0.45), cliente: null, lineas: [{ nombre: 'Ramo por encargo (venta express)', qty: 1, unit: 450 }], pagos: [{ kind: 'full', method: 'codi_qr', monto: 450, estado: 'paid', min: 2 }], orden: 'Listo' },
    { id: 9004, canal: 'shop', creada: hoy(0.6), cliente: MARIANA, lineas: [{ nombre: 'Ramo Dulce Cereza', qty: 1, unit: 696, productoId: 5 }], pagos: [{ kind: 'full', method: 'codi_qr', monto: 696, estado: 'pending' }], orden: 'Pendiente', vigente: true },
    { id: 9005, canal: 'pos', creada: hoy(0.75), cliente: null, lineas: [{ nombre: 'Ramo Lavanda Silvestre', qty: 2, unit: 348, productoId: 3 }], pagos: [{ kind: 'full', method: 'codi_qr', monto: 696, estado: 'paid', min: 4, contado: false, revision: 'amount_mismatch', recibido: 600 }], orden: 'Pendiente' },
    { id: 9006, canal: 'pos', creada: dia(1, 18, 10), cliente: CARLOS, plan: 'deposit', lineas: [{ nombre: 'Ramo Océano de Ensueño', qty: 1, unit: 464, productoId: 4 }], pagos: [{ kind: 'deposit', method: 'codi_qr', monto: 232, estado: 'paid', min: 3 }], orden: 'EnRuta' },
    { id: 9011, canal: 'shop', creada: dia(1, 12, 40), cliente: JORGE, lineas: [{ nombre: 'Ramo Bosque Encantado', qty: 1, unit: 348, productoId: 2 }], pagos: [{ kind: 'full', method: 'codi_qr', monto: 348, estado: 'expired' }], orden: 'Pendiente', vencida: true },
    { id: 9007, canal: 'pos', creada: dia(2, 13, 5), cliente: ANA, plan: 'deposit', lineas: [{ nombre: 'Ramo Destello Amaranto', qty: 1, unit: 348, productoId: 9 }], pagos: [{ kind: 'deposit', method: 'codi_qr', monto: 174, estado: 'paid', min: 2 }, { kind: 'balance', method: 'codi_push', monto: 174, estado: 'paid', min: 1500 }], orden: 'Entregado' },
    { id: 9008, canal: 'shop', creada: dia(3, 16, 20), cliente: LUIS, lineas: [{ nombre: 'Ramo Atardecer Rosa', qty: 1, unit: 696, productoId: 7 }], pagos: [{ kind: 'full', method: 'codi_qr', monto: 696, estado: 'cancelled' }], orden: 'Pendiente', cancelada: true },
    { id: 9009, canal: 'printed_qr', creada: dia(4, 11, 30), cliente: null, lineas: [{ nombre: 'Ramo Sol de Oro', qty: 1, unit: 348, productoId: 8 }], pagos: [{ kind: 'full', method: 'printed_qr', monto: 348, estado: 'paid', min: 0 }], orden: 'Entregado' },
    { id: 9012, canal: 'pos', creada: dia(5, 10, 15), cliente: LAURA, lineas: [{ nombre: 'Ramo Café Toffee', qty: 1, unit: 348, productoId: 6 }], pagos: [{ kind: 'full', method: 'codi_qr', monto: 348, estado: 'paid', min: 1 }], orden: 'Entregado' },
    { id: 9010, canal: 'shop', creada: dia(6, 17, 45), cliente: PATRICIA, lineas: [{ nombre: 'Ramo Café Toffee', qty: 1, unit: 348, productoId: 6 }], pagos: [{ kind: 'full', method: 'codi_qr', monto: 348, estado: 'paid', min: 5 }], orden: 'Entregado' },
  ]
  return defs.map((d) => construir(d, ahora))
}
