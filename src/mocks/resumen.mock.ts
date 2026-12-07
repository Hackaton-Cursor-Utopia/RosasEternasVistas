/**
 * Resumen del panel de demostración (VITE_USE_MOCKS=true): imita GET /api/dashboard con las
 * ventas, saldos y arreglos de ejemplo. Nunca se usa contra el servidor real.
 */
import { listarVentasDemo, listarSaldosDemo } from './panel.mock'
import { diaCdmx } from './semilla.mock'
import { leerVentasDemo } from './ventas.mock'
import { obtenerProductosMemoria } from '../api/products'
import type { EntregaProxima, PeriodoVentas, ResumenPanel } from '../api/dashboard'
import type { Venta } from '../types/models'

const centavos = (v: string) => Math.round(Number(v) * 100)
const texto = (c: number) => (c / 100).toFixed(2)
const UMBRAL = 3

function periodo(p: 'today' | 'week' | 'month', desde: string, hasta: string): PeriodoVentas {
  // En el servidor una "venta" ya recibió dinero; aquí se descartan las que no han pagado nada.
  const ventas = listarVentasDemo({ period: p }, 0, 1000).items.filter(
    (v) => v.status !== 'cancelled' && centavos(v.amount_paid) > 0,
  )
  const total = ventas.reduce((s, v) => s + centavos(v.total), 0)
  const cobrado = ventas.reduce((s, v) => s + centavos(v.amount_paid), 0)
  return {
    from: desde,
    to: hasta,
    count: ventas.length,
    total: texto(total),
    amount_paid: texto(cobrado),
    average_ticket: texto(ventas.length ? Math.round(total / ventas.length) : 0),
  }
}

export function resumenDemo(): ResumenPanel {
  const ahora = Date.now()
  const hoy = diaCdmx(ahora)
  const [a, m, d] = hoy.split('-').map(Number)
  const lunes = new Date(Date.UTC(a, m - 1, d - ((new Date(Date.UTC(a, m - 1, d)).getUTCDay() + 6) % 7))).toISOString().slice(0, 10)
  const mes = `${hoy.slice(0, 8)}01`

  const mesVentas = listarVentasDemo({ period: 'month' }, 0, 1000).items.filter(
    (v) => v.status !== 'cancelled' && centavos(v.amount_paid) > 0,
  )
  const saldos = listarSaldosDemo('pending', '').summary

  const registros = leerVentasDemo().map((r) => r.venta)
  const activas = registros.filter(
    (v: Venta) => centavos(v.amount_paid) > 0 && ['Pendiente', 'Taller', 'Listo', 'EnRuta'].includes(v.order_status),
  )
  const cuenta = (estado: string) => activas.filter((v) => v.order_status === estado).length

  const vendidos = new Map<string, { units: number; revenue: number }>()
  for (const v of mesVentas) {
    for (const i of v.items ?? []) {
      const previo = vendidos.get(i.name) ?? { units: 0, revenue: 0 }
      vendidos.set(i.name, { units: previo.units + i.qty, revenue: previo.revenue + centavos(i.line_total) })
    }
  }

  const productos = obtenerProductosMemoria().filter((p) => p.estado !== 'inactivo')
  const bajos = productos.filter((p) => p.stock > 0 && p.stock <= UMBRAL).sort((x, y) => x.stock - y.stock)

  const proximas: EntregaProxima[] = activas.slice(0, 3).map((v, i) => ({
    sale_id: v.id,
    folio: v.folio,
    customer: v.customer.walk_in ? 'Mostrador' : v.customer.name,
    delivery_at: new Date(ahora + (i + 1) * 86_400_000).toISOString(),
    delivery_type: i % 2 === 0 ? 'delivery' : 'pickup',
    order_status: v.order_status,
    balance: v.balance,
  }))

  const iva = mesVentas.reduce((s, v) => s + centavos(v.tax_total), 0)
  const cobradoMes = mesVentas.reduce((s, v) => s + centavos(v.amount_paid), 0)

  return {
    generated_at: new Date(ahora).toISOString(),
    today: hoy,
    sales: { today: periodo('today', hoy, hoy), week: periodo('week', lunes, hoy), month: periodo('month', mes, hoy) },
    receivable: saldos,
    tax_month: { from: mes, to: hoy, payments: mesVentas.length, base: texto(cobradoMes - iva), tax: texto(iva), collected: texto(cobradoMes) },
    reviews: { count: 0, items: [] },
    orders: {
      by_status: { pending: cuenta('Pendiente'), workshop: cuenta('Taller'), ready: cuenta('Listo'), en_route: cuenta('EnRuta') },
      total: activas.length,
      overdue_deliveries: 0,
      upcoming_deliveries: proximas,
    },
    inventory: {
      low_threshold: UMBRAL,
      out_of_stock: productos.filter((p) => p.stock <= 0).length,
      low_stock: bajos.length,
      attention_items: [...productos.filter((p) => p.stock <= 0), ...bajos]
        .slice(0, 6)
        .map((p) => ({ product_id: Number(p.id) || 0, sku: p.sku, name: p.nombre, stock: Math.max(p.stock, 0) })),
    },
    top_products_month: [...vendidos.entries()]
      .sort((x, y) => y[1].units - x[1].units || y[1].revenue - x[1].revenue)
      .slice(0, 5)
      .map(([name, v]) => ({ name, units: v.units, revenue: texto(v.revenue) })),
  }
}
