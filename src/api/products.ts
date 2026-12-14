import { api, ApiError, EVENTO_SIN_SESION, NetworkError, mensajeDeError } from './client'
import { USE_MOCKS } from '../lib/env'
import { PRODUCTOS_MOCK } from '../mocks/products.mock'
import { vistaPreviaIva } from '../lib/iva'
import type { CrearProductoRequest, EstadoCatalogo, ListaRespuesta, Producto } from '../types/models'

// v2: la lista de demostración ya trae los 9 arreglos de ejemplo (la v1 quedó vacía en algunos equipos).
const STORAGE_KEY_PRODUCTOS = 'de-catalogo-productos-v2'

export function obtenerProductosMemoria(): Producto[] {
  if (typeof window === 'undefined') return [...PRODUCTOS_MOCK]
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PRODUCTOS)
    if (raw) {
      const parsed = JSON.parse(raw)
      // Una lista vacía también es válida: reescribirla dispararía recargas sin fin.
      if (Array.isArray(parsed)) {
        return parsed
      }
    }
  } catch (e) {
    console.warn('Error al leer productos de localStorage:', e)
  }
  return [...PRODUCTOS_MOCK]
}

export function guardarProductosMemoria(lista: Producto[]) {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(STORAGE_KEY_PRODUCTOS, JSON.stringify(lista))
    window.dispatchEvent(new Event('catalogo-updated'))
  } catch (e) {
    console.warn('Error al guardar productos en localStorage:', e)
  }
}

export function actualizarProductoCatalogo(id: string, updates: Partial<Producto>): Producto | null {
  const lista = obtenerProductosMemoria()
  const idx = lista.findIndex((p) => p.id === id)
  if (idx === -1) return null

  const actualizado = {
    ...lista[idx],
    ...updates,
    actualizadoEn: new Date().toISOString(),
  }
  lista[idx] = actualizado
  guardarProductosMemoria(lista)
  return actualizado
}

export type CambiosProducto = {
  stock?: number
  estado?: EstadoCatalogo
}

/** PUT parcial. Devuelve el producto tal como quedó en el servidor. */
export async function actualizarProducto(id: string, cambios: CambiosProducto): Promise<Producto> {
  if (USE_MOCKS) {
    const badge = cambios.estado === 'agotado' || cambios.stock === 0 ? 'Agotado' : undefined
    const local = actualizarProductoCatalogo(id, {
      ...cambios,
      ...(cambios.estado === 'agotado' ? { stock: 0 } : {}),
      badge,
    })
    if (!local) throw new Error('Producto no encontrado.')
    return local
  }
  const payload = await api.put<Record<string, unknown>>(`/products/${encodeURIComponent(id)}`, cambios)
  window.dispatchEvent(new Event('catalogo-updated'))
  return asProducto(payload)
}

export function asProducto(raw: Record<string, unknown>): Producto {
  const precio = Number(raw.precioUnitario ?? raw.precio_unitario ?? raw.precio ?? 0)
  const anticipo = Number(raw.montoAnticipo ?? raw.monto_anticipo ?? 0)
  return {
    id: String(raw.id ?? ''),
    sku: String(raw.sku ?? ''),
    nombre: String(raw.nombre ?? ''),
    descripcion: String(raw.descripcion ?? ''),
    tipo: raw.tipo === 'producto' ? 'producto' : 'arreglo',
    categoria: String(raw.categoria ?? 'Ramos'),
    ocasion: String(raw.ocasion || 'todas'),
    coleccion: String(raw.coleccion || ''),
    color: raw.color ? String(raw.color) : undefined,
    piezas: Number(raw.piezas ?? 12),
    stock: Number(raw.stock ?? 0),
    badge: raw.badge ? String(raw.badge) : undefined,
    image_url: raw.image_url ? String(raw.image_url) : raw.imagenUrl ? String(raw.imagenUrl) : null,
    estado: (raw.estado as Producto['estado']) ?? 'activo',
    precioUnitario: precio,
    montoAnticipo: anticipo,
    tasaIva: Number(raw.tasaIva ?? raw.tasa_iva ?? 0.16),
    ivaIncluido: Boolean(raw.ivaIncluido ?? raw.iva_incluido ?? true),
    creadoEn: String(raw.creadoEn ?? raw.created_at ?? ''),
    actualizadoEn: String(raw.actualizadoEn ?? raw.updated_at ?? ''),
    esTemporada: Boolean(raw.is_seasonal ?? raw.esTemporada ?? false),
    precioSinIva: typeof raw.price_net === 'string' ? raw.price_net : undefined,
    ivaMonto: typeof raw.tax_amount === 'string' ? raw.tax_amount : undefined,
    precioFinal: typeof raw.price_final === 'string' ? raw.price_final : undefined,
  }
}

/** Con sesión el servidor incluye los inactivos: las vistas deben filtrarlos. */
export async function fetchProductos(): Promise<Producto[]> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 60))
    return obtenerProductosMemoria()
  }

  const payload = await api.get<ListaRespuesta<Record<string, unknown>> | Record<string, unknown>[]>(
    '/products',
  )
  const rows = Array.isArray(payload) ? payload : (payload?.datos ?? [])
  return rows.map(asProducto)
}

export async function createProducto(body: CrearProductoRequest): Promise<Producto> {
  if (USE_MOCKS) {
    const isAgotado = body.estado === 'agotado' || body.stock === 0
    // En demostración este desglose lo hace el navegador imitando al servidor.
    const desglose = vistaPreviaIva(body.precioSinIva)
    if (!desglose) throw new Error('Escribe el precio sin IVA con hasta 2 decimales.')
    const nuevo: Producto = {
      id: String(Date.now()),
      sku: `DE-${Date.now()}`,
      nombre: body.nombre,
      descripcion: body.descripcion ?? '',
      tipo: 'arreglo',
      categoria: 'Ramos',
      ocasion: body.ocasion,
      coleccion: body.coleccion ?? 'clasicos',
      piezas: body.piezas,
      stock: isAgotado ? 0 : (body.stock ?? 1),
      image_url: body.image_url,
      estado: isAgotado ? 'agotado' : (body.estado ?? 'activo'),
      badge: isAgotado ? 'Agotado' : undefined,
      precioUnitario: Number(desglose.total),
      montoAnticipo: Number((Number(desglose.total) / 2).toFixed(2)),
      tasaIva: desglose.tasaPorcentaje / 100,
      ivaIncluido: true,
      creadoEn: new Date().toISOString(),
      actualizadoEn: new Date().toISOString(),
      esTemporada: Boolean(body.esTemporada),
      precioSinIva: desglose.neto,
      ivaMonto: desglose.iva,
      precioFinal: desglose.total,
    }
    const lista = obtenerProductosMemoria()
    lista.unshift(nuevo)
    guardarProductosMemoria(lista)
    return nuevo
  }

  // El servidor calcula el IVA y el precio final a partir del precio sin IVA.
  const payload = await api.post<Record<string, unknown>>('/products', {
    nombre: body.nombre,
    descripcion: body.descripcion,
    price_net: body.precioSinIva,
    piezas: body.piezas,
    ocasion: body.ocasion,
    coleccion: body.coleccion,
    image_url: body.image_url,
    is_seasonal: body.esTemporada ?? false,
    estado: body.estado,
    stock: body.stock,
  })
  window.dispatchEvent(new Event('catalogo-updated'))
  return asProducto(payload)
}

/** Edición completa desde el formulario: PUT /api/products/<id> con los mismos campos del alta. */
export async function editarProducto(id: string, body: CrearProductoRequest): Promise<Producto> {
  if (USE_MOCKS) {
    const desglose = vistaPreviaIva(body.precioSinIva)
    if (!desglose) throw new Error('Escribe el precio sin IVA con hasta 2 decimales.')
    const agotado = body.estado === 'agotado' || body.stock === 0
    const local = actualizarProductoCatalogo(id, {
      nombre: body.nombre,
      descripcion: body.descripcion ?? '',
      ocasion: body.ocasion,
      piezas: body.piezas,
      stock: agotado ? 0 : (body.stock ?? 1),
      image_url: body.image_url,
      estado: agotado ? 'agotado' : 'activo',
      badge: agotado ? 'Agotado' : undefined,
      precioUnitario: Number(desglose.total),
      montoAnticipo: Number((Number(desglose.total) / 2).toFixed(2)),
      esTemporada: Boolean(body.esTemporada),
      precioSinIva: desglose.neto,
      ivaMonto: desglose.iva,
      precioFinal: desglose.total,
    })
    if (!local) throw new Error('Producto no encontrado.')
    return local
  }
  const payload = await api.put<Record<string, unknown>>(`/products/${encodeURIComponent(id)}`, {
    nombre: body.nombre,
    descripcion: body.descripcion,
    price_net: body.precioSinIva,
    piezas: body.piezas,
    ocasion: body.ocasion,
    image_url: body.image_url,
    is_seasonal: body.esTemporada ?? false,
    estado: body.estado,
    stock: body.stock,
  })
  window.dispatchEvent(new Event('catalogo-updated'))
  return asProducto(payload)
}

/** Avance de la subida: 0 a 100, o null mientras el navegador aún no lo sabe. */
export type AlProgreso = (porcentaje: number | null) => void

/**
 * Sube la foto a POST /api/uploads/image. Usa XMLHttpRequest porque fetch no informa
 * del avance de una subida (`upload.onprogress`). Devuelve la URL pública de la imagen.
 */
export function uploadProductoImagen(file: File, alProgreso?: AlProgreso, senal?: AbortSignal): Promise<string> {
  if (USE_MOCKS) return subirImagenDemo(file, alProgreso, senal)

  return new Promise<string>((resolve, reject) => {
    const form = new FormData()
    form.append('imagen', file)
    const xhr = new XMLHttpRequest()
    xhr.open('POST', '/api/uploads/image')
    xhr.withCredentials = true
    xhr.setRequestHeader('Accept', 'application/json')

    xhr.upload.onprogress = (e) => alProgreso?.(e.lengthComputable ? Math.round((e.loaded / e.total) * 100) : null)
    xhr.upload.onload = () => alProgreso?.(100)
    xhr.onerror = () => reject(new NetworkError())
    xhr.onabort = () => reject(new DOMException('Subida cancelada', 'AbortError'))
    xhr.onload = () => {
      let payload: unknown = null
      try {
        payload = JSON.parse(xhr.responseText)
      } catch {
        // cuerpo no JSON (proxy caído, por ejemplo)
      }
      const dato = payload as { url?: unknown } | null
      if (xhr.status >= 200 && xhr.status < 300 && typeof dato?.url === 'string') {
        resolve(dato.url)
        return
      }
      // Mismo tratamiento que el resto de la API: sin códigos HTTP ni nombres de variables del servidor.
      const mensaje = mensajeDeError(
        payload,
        xhr.status >= 500
          ? 'El servidor no está disponible por ahora. Intenta de nuevo en un momento.'
          : 'No se pudo subir la foto. Intenta de nuevo.',
      )
      if (xhr.status === 401) window.dispatchEvent(new Event(EVENTO_SIN_SESION))
      reject(new ApiError(mensaje, xhr.status, payload))
    }
    senal?.addEventListener('abort', () => xhr.abort(), { once: true })
    xhr.send(form)
  })
}

/** Demostración: avanza la barra en pasos y devuelve una URL local de la foto elegida. */
function subirImagenDemo(file: File, alProgreso?: AlProgreso, senal?: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    let avance = 0
    alProgreso?.(0)
    const reloj = setInterval(() => {
      avance = Math.min(100, avance + 12 + Math.round(Math.random() * 10))
      alProgreso?.(avance)
      if (avance >= 100) {
        clearInterval(reloj)
        resolve(URL.createObjectURL(file))
      }
    }, 120)
    senal?.addEventListener(
      'abort',
      () => {
        clearInterval(reloj)
        reject(new DOMException('Subida cancelada', 'AbortError'))
      },
      { once: true },
    )
  })
}
