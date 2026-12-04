import type { Producto, RenglonVenta } from '../types/models'

/** Un arreglo del catálogo viaja por su id; un ramo del Taller, con su configuración (el servidor lo cobra). */
export function renglonDe(product: Producto, qty = 1): RenglonVenta {
  const p = product.personalizacion
  if (!p) return { product_id: Number(product.id), qty }
  return {
    custom: {
      roses: p.rosas,
      name: product.nombre.slice(0, 150),
      rose_color: p.colorRosas,
      paper: p.papel,
      ribbon: p.liston,
    },
    qty,
    extras: p.extras.map((key) => ({ key })),
    dedication: p.dedicatoria,
  }
}

/** El bicolor y los textos del Taller no tienen campo propio: viajan como nota para el atelier. */
export function notaDePersonalizado(product: Producto): string | null {
  const p = product.personalizacion
  return p ? `Rosas: ${p.textoRosas} · Papel: ${p.textoPapel} · Moño: ${p.textoMono}` : null
}
