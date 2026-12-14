/**
 * Contrato Dulce Eternidad.
 * Montos (`precioUnitario`, `montoAnticipo`, `total`, `montoCobrado`,
 * `saldoPendiente`, `montoATransferir`) los calcula el servidor.
 * `image_url` es la URL pública de R2 (`products/<UUID>.webp`).
 */

export type TipoCatalogo = 'producto' | 'arreglo'
export type EstadoCatalogo = 'activo' | 'inactivo' | 'agotado'
export type MetodoEntrega = 'envio' | 'recoger'
export type ModalidadPago = 'completo' | 'anticipo'
export type EstadoPedido = 'taller' | 'envio' | 'liquidar' | 'entregado' | 'cancelado'

export interface ListaRespuesta<T> {
  datos: T[]
  total: number
}

export interface Producto {
  id: string
  sku: string
  nombre: string
  descripcion: string
  tipo: TipoCatalogo
  categoria: string
  ocasion: string
  coleccion: string
  color?: string
  piezas: number
  stock: number
  badge?: string
  image_url: string | null
  estado: EstadoCatalogo
  precioUnitario: number
  montoAnticipo: number
  tasaIva: number
  ivaIncluido: boolean
  creadoEn: string
  actualizadoEn: string
  /** Etiqueta de temporada del servidor (`is_seasonal`). */
  esTemporada?: boolean
  /** Desglose que calcula el servidor (texto con 2 decimales): precio sin IVA, IVA y precio final. */
  precioSinIva?: string
  ivaMonto?: string
  precioFinal?: string
  /** Solo en ramos diseñados en el Taller: lo que se manda al servidor para cobrarlo. */
  personalizacion?: Personalizacion
}

export interface Dedicatoria {
  to?: string
  from?: string
  message?: string
}

export interface Personalizacion {
  rosas: number
  /** Claves de los catálogos del servidor. */
  colorRosas?: string
  papel?: string
  liston?: string
  extras: string[]
  dedicatoria?: Dedicatoria
  /** Textos para mostrar (incluyen el bicolor, que el servidor guarda como nota). */
  textoRosas: string
  textoPapel: string
  textoMono: string
}

export interface Arreglo extends Producto {
  tipo: 'arreglo'
}

export interface Sucursal {
  id: string
  nombre: string
  direccion: string
  horario: string
}

export interface CotizacionPago {
  referencia: string
  precioProducto: number
  envio: number
  total: number
  montoAnticipo: number
  montoCompleto: number
  montoATransferir: number
  modalidad: ModalidadPago
}

export interface CheckoutDraft {
  productId: string
  entrega: MetodoEntrega
  sucursalId?: string
  direccion?: string
  modalidad: ModalidadPago
}

export interface PedidoOperativo {
  id: string
  folio: string
  clienteNombre: string
  clienteTelefono: string
  descripcion: string
  entregaEtiqueta: string
  hora: string
  estados: EstadoPedido[]
  badge: string
  badgeTone: 'taller' | 'listo' | 'pendiente'
  total: number
  montoCobrado: number
  saldoPendiente: number
  nota: string
}

export interface DashboardMetricas {
  ventasMes: number
  ventasMesDelta: string
  ramosTaller: number
  porCobrar: number
  anticiposAbiertos: number
  enviosHoy: number
  demanda: Array<{ etiqueta: string; porcentaje: number; pedidos: number; color: string }>
  mesasActivas: number
  mesasTotales: number
}

export interface ConfeccionExpressInput {
  rosas: 6 | 12 | 24 | 50
  liston: string
  papel: string
  clienteNombre: string
  clienteTelefono: string
  fechaEntrega: string
  entrega: MetodoEntrega
  modalidad: ModalidadPago
}

export interface TarjetaCobro {
  titulo: string
  liston: string
  papel: string
  fechaEntrega: string
  servicioEnvio: string
  precioRamo: number
  total: number
  montoATransferir: number
  referencia: string
}

export interface CrearProductoRequest {
  nombre: string
  descripcion?: string
  /** Precio sin IVA en texto ("301.72"); el servidor calcula el IVA y el precio final. */
  precioSinIva: string
  esTemporada?: boolean
  piezas: number
  ocasion: string
  coleccion?: string
  image_url: string | null
  stock?: number
  estado?: EstadoCatalogo
}

export interface UploadImageResponse {
  url: string
}

export interface ErrorRespuesta {
  error?: string
  mensaje?: string
}

// --- Contrato de ventas y cobros (Backend/docs/API.md). Dinero como texto. ---

export interface RenglonVenta {
  product_id?: number
  /** Venta express: precio SIN IVA escrito por el vendedor; el servidor calcula IVA y total. */
  express?: { name: string; unit_price_net: string; save_to_inventory?: boolean; /** Foto opcional (URL de POST /api/uploads/image). */ image_url?: string }
  custom?: {
    roses: number
    name?: string
    ribbon?: string
    paper?: string
    rose_color?: string
  }
  qty: number
  extras?: Array<{ key: string }>
  dedication?: Dedicatoria
  description?: string
  made_to_order?: boolean
}

export type TipoEntregaApi = 'pickup' | 'delivery'

export interface EntregaVenta {
  type: TipoEntregaApi
  branch_name?: string
  /** Inicio del horario elegido (ISO con zona). Ver api/horarios.ts. */
  scheduled_at?: string
  address?: {
    street: string
    interior?: string
    neighborhood: string
    postal_code: string
    references?: string
  }
}

export interface ClienteVenta {
  name: string
  phone: string
  email?: string
  accepts_whatsapp?: boolean
}

export interface Cotizacion {
  items: Array<{
    name: string
    qty: number
    unit_price: string
    line_total: string
    extras: Array<{ key: string; name: string; qty: number; line_total: string }>
  }>
  subtotal: string
  extras_total: string
  tax_total: string
  shipping_cost: string
  total: string
  deposit_allowed: boolean
  deposit_percent: string
  deposit_amount: string | null
  /** Botones 30 % / 50 % con el monto que calcula el servidor (vacío si no hay anticipo). */
  deposit_options?: Array<{ percent: number; amount: string }>
}

export type MetodoCobro = 'codi_qr' | 'codi_push' | 'printed_qr' | 'manual'
export type EstadoVenta = 'pending' | 'paid' | 'expired' | 'cancelled'
export type EstadoPagoVenta = 'pending' | 'partial' | 'paid' | 'revisar'

export interface Cobro {
  id: number
  kind: 'deposit' | 'balance' | 'full'
  method: MetodoCobro
  status: 'pending' | 'paid' | 'expired' | 'cancelled'
  amount: string
  amount_received?: string | null
  qr_string: string | null
  push_phone_masked: string | null
  expires_at: string | null
  paid_at: string | null
  created_at?: string | null
  counted: boolean
  review_reason: string | null
  review_resolution: string | null
}

export interface RenglonVentaServidor {
  id: number
  product_id: number | null
  name: string
  qty: number
  unit_price: string
  line_total: string
  description: string | null
  /** Foto del renglón (la de la venta express o la del producto). */
  image_url?: string | null
}

export type CanalVenta = 'pos' | 'express' | 'shop' | 'printed_qr'

export interface Venta {
  id: number
  folio: string
  channel?: CanalVenta
  created_at?: string
  items?: RenglonVentaServidor[]
  items_summary?: string
  notes?: string | null
  settled_at?: string | null
  status: EstadoVenta
  order_status: string
  payment_status: EstadoPagoVenta
  payment_plan: 'full' | 'deposit'
  total: string
  shipping_cost: string
  tax_total: string
  amount_paid: string
  balance: string
  customer: { id: number; name: string; phone: string | null; walk_in: boolean }
  payments: Cobro[]
}

export interface CobroTienda {
  method: MetodoCobro
  status: Cobro['status']
  amount: string
  qr_string: string | null
  push_phone_masked: string | null
  expires_at: string | null
}

export interface PedidoTienda {
  order_number: number
  folio: string
  status: EstadoVenta
  payment_status: EstadoPagoVenta
  order_status: string
  total: string
  shipping_cost: string
  amount_paid: string
  balance: string
  items: Array<{ name: string; qty: number; unit_price: string; extras: string[] }>
  payment: CobroTienda | null
  /** "deposit": anticipo; el resto se cobra al entregar. */
  payment_plan?: 'full' | 'deposit'
  can_retry: boolean
  created_at?: string
  /** Código de 4 dígitos para quien entrega; solo existe una vez que hay algo pagado. */
  delivery_code?: string | null
  /** Inicio ISO del horario de entrega o recolección. */
  scheduled_at?: string | null
  delivery_type?: TipoEntregaApi
}
