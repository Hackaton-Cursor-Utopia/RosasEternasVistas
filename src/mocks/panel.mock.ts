/**
 * Historial, clientes con saldo y QR imprimibles de demostración (VITE_USE_MOCKS=true).
 * Imitan las respuestas de GET /api/sales, /api/customers/* y /api/printable-qrs
 * (Backend/docs/API.md) a partir de las mismas ventas de ejemplo que usa el punto de venta.
 */
import { leerVentasDemo } from './ventas.mock'
import { diaCdmx } from './semilla.mock'
import { obtenerProductosMemoria } from '../api/products'
import type { FiltrosHistorial, ListaVentas } from '../api/historial'
import type { ClienteBasico, DetalleCliente, ListaSaldos, SaldoCliente } from '../api/clientes'
import type { QrImprimible } from '../api/qrImprimible'
import type { Venta } from '../types/models'

const centavos = (v: string) => Math.round(Number(v) * 100)
const texto = (c: number) => (c / 100).toFixed(2)
const soloDigitos = (t: string) => t.replace(/\D/g, '')
const sinAcentos = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

// --- Historial --------------------------------------------------------------------

/** Primer día (AAAA-MM-DD) del periodo, en hora de la Ciudad de México. */
function desdePeriodo(periodo: NonNullable<FiltrosHistorial['period']>): string {
  const hoy = diaCdmx(Date.now())
  if (periodo === 'today') return hoy
  const [a, m, d] = hoy.split('-').map(Number)
  if (periodo === 'month') return `${hoy.slice(0, 8)}01`
  // La semana empieza el lunes.
  const diaSemana = new Date(Date.UTC(a, m - 1, d)).getUTCDay()
  return new Date(Date.UTC(a, m - 1, d - ((diaSemana + 6) % 7))).toISOString().slice(0, 10)
}

function coincide(v: Venta, f: FiltrosHistorial): boolean {
  if (f.period && diaCdmx(v.created_at ? new Date(v.created_at) : 0) < desdePeriodo(f.period)) return false
  if (f.channel && v.channel !== f.channel) return false
  if (f.status === 'revisar') return v.payment_status === 'revisar'
  if (f.status && v.status !== f.status) return false
  return true
}

export function listarVentasDemo(f: FiltrosHistorial, offset: number, limit: number): ListaVentas {
  const todas = leerVentasDemo().map((r) => r.venta).filter((v) => coincide(v, f))
  // Como el servidor: los totales cubren todo el filtro y no suman canceladas.
  const vigentes = todas.filter((v) => v.status !== 'cancelled')
  const suma = (campo: 'total' | 'tax_total' | 'amount_paid' | 'balance') =>
    texto(vigentes.reduce((s, v) => s + centavos(v[campo]), 0))
  return {
    items: todas.slice(offset, offset + limit),
    total: todas.length,
    limit,
    offset,
    summary: { count: vigentes.length, total: suma('total'), tax_total: suma('tax_total'), amount_paid: suma('amount_paid'), balance: suma('balance') },
  }
}

// --- Clientes y saldos ------------------------------------------------------------

/** Ventas de cada cliente identificado, sin canceladas. */
function porCliente(): Map<number, Venta[]> {
  const mapa = new Map<number, Venta[]>()
  for (const { venta } of leerVentasDemo()) {
    if (venta.customer.walk_in || venta.customer.id === 0 || venta.status === 'cancelled') continue
    mapa.set(venta.customer.id, [...(mapa.get(venta.customer.id) ?? []), venta])
  }
  return mapa
}

const recibidos = (v: Venta) => v.payments.filter((p) => p.status === 'paid' && p.counted)

function saldoDe(ventas: Venta[]): SaldoCliente | null {
  // Solo aparecen clientes con algún pago recibido: un pedido sin pagar todavía no es deuda.
  const pagos = ventas.flatMap(recibidos)
  if (pagos.length === 0) return null
  const cliente = ventas[0].customer
  const total = ventas.reduce((s, v) => s + centavos(v.total), 0)
  const pagado = ventas.reduce((s, v) => s + centavos(v.amount_paid), 0)
  const abiertas = ventas.filter((v) => centavos(v.balance) > 0)
  const ultimoPago = pagos.map((p) => p.paid_at ?? '').sort().at(-1) ?? null
  const liquidado = abiertas.length === 0
  return {
    customer: { id: cliente.id, name: cliente.name, phone: cliente.phone },
    status: liquidado ? 'settled' : 'pending',
    status_label: liquidado ? 'Liquidado' : 'Anticipo pagado',
    sales: ventas.length,
    open_sales: abiertas.length,
    products: [...new Set(ventas.flatMap((v) => (v.items ?? []).map((i) => i.name)))],
    total: texto(total),
    amount_paid: texto(pagado),
    balance: texto(Math.max(0, total - pagado)),
    last_payment_at: ultimoPago,
    settled_at: liquidado ? (ventas.map((v) => v.settled_at ?? '').sort().at(-1) ?? ultimoPago) : null,
  }
}

function coincideBusqueda(c: ClienteBasico, q: string): boolean {
  const buscado = q.trim()
  if (!buscado) return true
  const digitos = soloDigitos(buscado)
  return sinAcentos(c.name).includes(sinAcentos(buscado)) || (digitos.length > 0 && soloDigitos(c.phone ?? '').includes(digitos))
}

export function listarSaldosDemo(status: 'pending' | 'settled', q: string): ListaSaldos {
  const items = [...porCliente().values()]
    .map(saldoDe)
    .filter((s): s is SaldoCliente => s !== null && s.status === status && coincideBusqueda(s.customer, q))
    .sort((a, b) => (b.last_payment_at ?? '').localeCompare(a.last_payment_at ?? ''))
  return {
    items,
    summary: { customers: items.length, balance: texto(items.reduce((s, i) => s + centavos(i.balance), 0)) },
  }
}

export function detalleClienteDemo(id: number): DetalleCliente {
  const ventas = porCliente().get(id)
  if (!ventas) throw new Error('Cliente de demostración no encontrado.')
  const total = ventas.reduce((s, v) => s + centavos(v.total), 0)
  const pagado = ventas.reduce((s, v) => s + centavos(v.amount_paid), 0)
  return {
    customer: { id, name: ventas[0].customer.name, phone: ventas[0].customer.phone, notes: null },
    sales: ventas,
    payments: ventas.flatMap((v) => v.payments.map((p) => ({ ...p, sale_id: v.id, folio: v.folio }))),
    totals: { total: texto(total), amount_paid: texto(pagado), balance: texto(Math.max(0, total - pagado)) },
  }
}

export function buscarClientesDemo(q: string): ClienteBasico[] {
  return [...porCliente().values()]
    .map((ventas) => ({ id: ventas[0].customer.id, name: ventas[0].customer.name, phone: ventas[0].customer.phone }))
    .filter((c) => coincideBusqueda(c, q))
    .slice(0, 5)
}

// --- QR imprimibles ---------------------------------------------------------------

const CLAVE_QR = 'de-demo-qr-imprimibles'

/** Texto de ejemplo: lo lee cualquier lector de QR, pero ningún banco lo acepta como cobro. */
const cadenaQr = (nombre: string, monto: string, ref: string) => `DEMOSTRACION-SIN-COBRO|${ref}|${monto}|${nombre}`

function qrIniciales(): QrImprimible[] {
  return obtenerProductosMemoria()
    .filter((p) => ['1', '2', '6'].includes(p.id))
    .map((p, i) => {
      const monto = (p.precioFinal ?? p.precioUnitario.toFixed(2)) as string
      const ref = String(9000000 + i)
      return {
        id: i + 1,
        product_id: Number(p.id),
        product_name: p.nombre,
        amount: monto,
        num_ref: ref,
        codi_qr_id: `DEMO-QR-${i + 1}`,
        qr_string: cadenaQr(p.nombre, monto, ref),
        is_active: true,
      }
    })
}

function leerQr(): QrImprimible[] {
  try {
    const crudo = localStorage.getItem(CLAVE_QR)
    if (crudo) return JSON.parse(crudo) as QrImprimible[]
  } catch {
    // se regenera abajo
  }
  const lista = qrIniciales()
  guardarQr(lista)
  return lista
}

function guardarQr(lista: QrImprimible[]): void {
  try {
    localStorage.setItem(CLAVE_QR, JSON.stringify(lista))
  } catch {
    // sin almacenamiento
  }
}

export function listarQrDemo(): QrImprimible[] {
  return leerQr().filter((q) => q.is_active)
}

export function crearQrDemo(productId: number, forceNew: boolean): QrImprimible {
  const lista = leerQr()
  const producto = obtenerProductosMemoria().find((p) => Number(p.id) === productId)
  if (!producto) throw new Error('Arreglo no encontrado.')
  const monto = (producto.precioFinal ?? producto.precioUnitario.toFixed(2)) as string
  const vigente = lista.find((q) => q.is_active && q.product_id === productId && q.amount === monto)
  if (vigente && !forceNew) return vigente
  const id = Math.max(0, ...lista.map((q) => q.id)) + 1
  const ref = String(9000000 + id - 1)
  const nuevo: QrImprimible = {
    id,
    product_id: productId,
    product_name: producto.nombre,
    amount: monto,
    num_ref: ref,
    codi_qr_id: `DEMO-QR-${id}`,
    qr_string: cadenaQr(producto.nombre, monto, ref),
    is_active: true,
  }
  guardarQr([nuevo, ...lista])
  return nuevo
}

export function desactivarQrDemo(id: number): void {
  guardarQr(leerQr().map((q) => (q.id === id ? { ...q, is_active: false } : q)))
}
