/**
 * Teñido de las capas del ramo. Las fotos de `public/ramo` están en escala de
 * grises (luminosidad mediana ~0.8 en rosas y ~0.75 en moño). Se tiñen
 * MULTIPLICANDO por el color: conserva el relieve y la tonalidad exacta.
 *
 * (Antes se usaba `mix-blend-mode: color`, que toma el brillo de la foto y no el
 * del color: un vino tinto #6b1d2f quedaba rosa claro y un negro, gris.)
 * Como multiplicar por una foto de brillo ~0.8 oscurece, el color se aclara en
 * esa proporción para que el tono visible coincida con la muestra del catálogo.
 */
const BRILLO_MEDIO_FOTO = 1 / 1.2

function canales(hex: string): [number, number, number] | null {
  const limpio = hex.trim().replace('#', '')
  const completo = limpio.length === 3 ? [...limpio].map((c) => c + c).join('') : limpio
  if (!/^[0-9a-f]{6}$/i.test(completo)) return null
  return [0, 2, 4].map((i) => parseInt(completo.slice(i, i + 2), 16)) as [number, number, number]
}

/** Blanco o casi blanco: la foto ya es clara y no se tiñe. */
export function esColorBlanco(hex?: string): boolean {
  if (!hex) return false
  const limpio = hex.trim().toLowerCase().replace('#', '')
  return ['ffffff', 'fff', 'f8fafc', 'f3f4f6', 'f5efe6'].includes(limpio)
}

/** Color por el que se multiplica la foto (aclarado sin pasarse de 255 en ningún canal). */
export function colorDeTinte(hex: string): string {
  const c = canales(hex)
  if (!c) return hex
  const k = Math.min(1 / BRILLO_MEDIO_FOTO, 255 / Math.max(...c, 1))
  return `rgb(${c.map((v) => Math.round(v * k)).join(', ')})`
}
