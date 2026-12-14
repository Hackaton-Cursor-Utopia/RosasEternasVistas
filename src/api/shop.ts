import { api } from './client'
import { cabeceraIdempotencia, claveReutilizable, liberarClave } from '../lib/idempotencia'
import { USE_MOCKS } from '../lib/env'
import { asProducto, obtenerProductosMemoria } from './products'
import {
  consultarPedidoDemo,
  cotizarDemo,
  crearPedidoTiendaDemo,
  reintentarPagoDemo,
} from '../mocks/ventas.mock'
import type {
  ClienteVenta,
  CobroTienda,
  Cotizacion,
  EntregaVenta,
  PedidoTienda,
  Producto,
  RenglonVenta,
  TipoEntregaApi,
} from '../types/models'

export type MetodoTienda = 'qr' | 'push'

/**
 * Totales del servidor sin crear nada. En la tienda (`tienda`) se pide sin la
 * cookie del panel: con sesión el servidor ofrecería anticipo y /shop/orders lo
 * rechazaría.
 */
export async function cotizar(
  items: RenglonVenta[],
  entrega: TipoEntregaApi,
  tienda = false,
): Promise<Cotizacion> {
  if (USE_MOCKS) {
    // La tienda también acepta anticipo (SHOP_ALLOW_DEPOSIT del servidor).
    void tienda
    return cotizarDemo(items, entrega)
  }
  return api.post<Cotizacion>(
    '/shop/quote',
    {
      // La tienda rechaza campos que no usa para cotizar.
      items: items.map(({ product_id, express, custom, qty, extras }) => ({
        product_id,
        express,
        custom,
        qty,
        extras,
      })),
      delivery_type: entrega,
    },
    tienda ? { credentials: 'omit' } : undefined,
  )
}

export interface NuevoPedidoTienda {
  items: RenglonVenta[]
  customer: ClienteVenta
  delivery: EntregaVenta
  pay_method: MetodoTienda
  payment_plan: 'full' | 'deposit'
  expected_total?: string
  notes?: string
  /** Casilla del aviso de privacidad: el servidor rechaza el pedido sin ella. */
  acepta_privacidad: boolean
}

export interface PedidoTiendaCreado {
  order_token: string
  folio: string
  total: string
  shipping_cost: string
  payment: CobroTienda | null
}

export async function crearPedidoTienda(body: NuevoPedidoTienda): Promise<PedidoTiendaCreado> {
  if (USE_MOCKS) return crearPedidoTiendaDemo(body)
  const ambito = 'shop-order'
  const res = await api.post<PedidoTiendaCreado>('/shop/orders', body, {
    headers: cabeceraIdempotencia(claveReutilizable(ambito, body)),
  })
  liberarClave(ambito)
  return res
}

export async function consultarPedidoTienda(token: string): Promise<PedidoTienda> {
  if (USE_MOCKS) return consultarPedidoDemo(token)
  return api.get<PedidoTienda>(`/shop/orders/${encodeURIComponent(token)}`)
}

/** Solo procede cuando no hay un cobro vigente. */
export async function reintentarPagoTienda(token: string, metodo: MetodoTienda): Promise<void> {
  if (USE_MOCKS) return reintentarPagoDemo(token, metodo)
  const ambito = `shop-pay-${token}`
  const cuerpo = { pay_method: metodo }
  await api.post(`/shop/orders/${encodeURIComponent(token)}/payments`, cuerpo, {
    headers: cabeceraIdempotencia(claveReutilizable(ambito, cuerpo)),
  })
  liberarClave(ambito)
}

interface ProductoTiendaApi {
  id: number
  name: string
  description: string
  category: string
  /** Clave de la ocasión (p. ej. "san-valentin") o null. */
  occasion?: string | null
  pieces: number
  color: string | null
  badge: string | null
  image_url: string | null
  price: string
  is_seasonal: boolean
  available: boolean
}

/**
 * Catálogo público: solo arreglos activos y con existencias (`GET /api/shop/products`).
 * La ocasión viene en cada item (`occasion`); si no viene, y para SKU, colección, IVA y
 * existencias, se toma de `GET /api/products` (público, sin sesión). Si esa segunda consulta
 * falla, el catálogo se muestra igual. Ambas peticiones van sin cookies para que el service
 * worker pueda guardarlas sin mezclar datos de una sesión del panel.
 */
export async function fetchCatalogoTienda(): Promise<Producto[]> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 60))
    return obtenerProductosMemoria().filter((p) => p.estado === 'activo' && p.stock > 0)
  }
  const sinSesion = { credentials: 'omit' } as const
  const [tienda, meta] = await Promise.all([
    api.get<{ items: ProductoTiendaApi[] }>('/shop/products', sinSesion),
    api
      .get<unknown>('/products', sinSesion)
      .then((r) => {
        const filas = Array.isArray(r) ? r : ((r as { datos?: unknown[] } | null)?.datos ?? [])
        return filas.map((f) => asProducto(f as Record<string, unknown>))
      })
      .catch(() => [] as Producto[]),
  ])
  const extra = new Map(meta.map((p) => [p.id, p]))
  return tienda.items
    .filter((i) => i.available !== false)
    .map((i) => {
      const e = extra.get(String(i.id))
      return {
        id: String(i.id),
        sku: e?.sku ?? '',
        nombre: i.name,
        descripcion: i.description,
        tipo: 'arreglo' as const,
        categoria: i.category,
        ocasion: i.occasion ?? e?.ocasion ?? '',
        coleccion: e?.coleccion ?? '',
        color: i.color ?? undefined,
        piezas: i.pieces,
        // El servidor solo dice "hay"; la cifra exacta (para "últimas piezas") viene del inventario público.
        stock: e && e.stock > 0 ? e.stock : 10,
        badge: i.badge ?? undefined,
        image_url: i.image_url,
        estado: 'activo' as const,
        precioUnitario: Number(i.price),
        montoAnticipo: 0,
        tasaIva: e?.tasaIva ?? 0.16,
        ivaIncluido: true,
        creadoEn: e?.creadoEn ?? '',
        actualizadoEn: e?.actualizadoEn ?? '',
        esTemporada: i.is_seasonal,
      }
    })
}
