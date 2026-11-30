/**
 * Único lugar con rutas fijas de imágenes. Las URLs llegan por la API
 * (`image_url` de productos y el catálogo `CapasRamo`); esto es el respaldo de
 * las capas del ramo, copiado de `CloudFlareR2/Prueba/imagenes_ramo_r2.csv`
 * (bucket de desarrollo). En producción mandan las URLs de la base.
 */
const R2_DESARROLLO = 'https://pub-ea21f8c5aabf4d3fadc2ae764e7a3c06.r2.dev'

export type CapaRamo = 'papel' | 'rosas' | 'mono'

function claveCapa(rosas: number, capa: CapaRamo): string {
  return `${String(rosas).padStart(2, '0')}_${capa}`
}

/**
 * Copia local (`public/ramo`) idéntica byte a byte a la de R2. Se usa como
 * máscara del teñido: CSS exige mismo origen o CORS y el bucket no envía CORS.
 */
export function capaLocal(rosas: number, capa: CapaRamo): string {
  return `/ramo/${claveCapa(rosas, capa)}.png`
}

/** URL de la capa: la del catálogo del servidor o, si no ha llegado, la de R2. */
export function capaRamo(
  rosas: number,
  capa: CapaRamo,
  catalogo?: Array<{ clave: string; image_url?: string | null }>,
): string {
  const clave = claveCapa(rosas, capa)
  return (
    catalogo?.find((item) => item.clave === clave)?.image_url || `${R2_DESARROLLO}/ramo/${clave}.png`
  )
}
