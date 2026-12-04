import { api } from './client'
import { USE_MOCKS } from '../lib/env'
import { COLORES_MONO, LISTONES, PAPELES, EXTRAS_LUJO, OCASIONES, COLECCIONES } from '../lib/atelier'

export interface ItemCatalogo {
  id: number
  categoria: string
  clave: string
  nombre: string
  valorhex?: string | null
  icono?: string | null
  valornumerico?: number | null
  precioextra: number
  orden: number
  activo: boolean
  image_url?: string | null
}

export type CatalogosAgrupados = {
  ColoresRosas?: ItemCatalogo[]
  Listones?: ItemCatalogo[]
  Papeles?: ItemCatalogo[]
  Extras?: ItemCatalogo[]
  Ocasiones?: ItemCatalogo[]
  Colecciones?: ItemCatalogo[]
  CapasRamo?: ItemCatalogo[]
  [key: string]: ItemCatalogo[] | undefined
}

// Datos de prueba: solo con VITE_USE_MOCKS=true
function getMockCatalogos(): CatalogosAgrupados {
  return {
    ColoresRosas: COLORES_MONO.map((c, i) => ({
      id: i + 1,
      categoria: 'ColoresRosas',
      clave: c.id,
      nombre: c.nombre,
      valorhex: c.hex,
      precioextra: 0,
      orden: i,
      activo: true,
    })),
    Listones: LISTONES.map((c, i) => ({
      id: i + 10,
      categoria: 'Listones',
      clave: c.id,
      nombre: c.nombre,
      valorhex: c.hex,
      precioextra: 0,
      orden: i,
      activo: true,
    })),
    Papeles: PAPELES.map((p, i) => ({
      id: i + 20,
      categoria: 'Papeles',
      clave: p.id,
      nombre: p.nombre,
      valorhex: p.hex,
      precioextra: 0,
      orden: i,
      activo: true,
    })),
    Extras: EXTRAS_LUJO.map((e, i) => ({
      id: i + 30,
      categoria: 'Extras',
      clave: e.id,
      nombre: e.label,
      precioextra: e.precio,
      icono: e.icon,
      orden: i,
      activo: true,
    })),
    Ocasiones: OCASIONES.map((o, i) => ({
      id: i + 40,
      categoria: 'Ocasiones',
      clave: o.id,
      nombre: o.label,
      icono: o.icon,
      precioextra: 0,
      orden: i,
      activo: true,
    })),
    Colecciones: COLECCIONES.map((c, i) => ({
      id: i + 50,
      categoria: 'Colecciones',
      clave: c.id,
      nombre: c.label,
      precioextra: 0,
      orden: i,
      activo: true,
    })),
  }
}

/**
 * `publico`: lo que ve la tienda, sin la sesión del panel. Esa petición (sin cookies) es la
 * única que el service worker guarda para verla sin conexión.
 */
export async function fetchCatalogos(publico = false): Promise<CatalogosAgrupados> {
  if (USE_MOCKS) {
    return getMockCatalogos()
  }
  return api.get<CatalogosAgrupados>('/catalogos', publico ? { credentials: 'omit' } : undefined)
}

/** Con sesión el servidor también manda las opciones pausadas: no se ofrecen. */
export function opcionesActivas(lista: ItemCatalogo[] | undefined): ItemCatalogo[] {
  return (lista ?? []).filter((item) => item.activo !== false)
}

function exigirServidor(): void {
  if (USE_MOCKS) throw new Error('La edición de catálogos no está disponible con datos de prueba.')
}

export async function crearItemCatalogo(
  categoria: string,
  data: {
    nombre: string
    clave?: string
    valorhex?: string
    icono?: string
    precioextra?: number
    orden?: number
  },
): Promise<ItemCatalogo> {
  exigirServidor()
  const res = await api.post<ItemCatalogo>(`/catalogos/${categoria}`, data)
  window.dispatchEvent(new Event('catalogos-updated'))
  return res
}

export async function actualizarItemCatalogo(
  itemId: number,
  data: Partial<ItemCatalogo>,
): Promise<ItemCatalogo> {
  exigirServidor()
  const res = await api.put<ItemCatalogo>(`/catalogos/items/${itemId}`, data)
  window.dispatchEvent(new Event('catalogos-updated'))
  return res
}
