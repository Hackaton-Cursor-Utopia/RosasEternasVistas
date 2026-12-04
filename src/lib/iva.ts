/**
 * Vista previa del IVA para el formulario de arreglos. NO es el precio oficial: el
 * servidor valida y devuelve el suyo al guardar. Imita su regla (precio unitario con
 * IVA = neto x (1 + tasa) redondeado a centavos, mitad hacia arriba; IVA = final - neto)
 * con enteros en centavos, sin decimales binarios.
 */

/** Tasa de IVA que el servidor usa por omisión al dar de alta un arreglo. */
export const TASA_IVA_SERVIDOR = 16

/** "301.72" -> 30172. Devuelve null si no es un monto válido (máximo 2 decimales, mayor que cero). */
export function centavosDeTexto(texto: string): number | null {
  const limpio = texto.trim()
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(limpio)) return null
  const [enteros, decimales = ''] = limpio.split('.')
  const centavos = Number(enteros) * 100 + Number(decimales.padEnd(2, '0'))
  return centavos > 0 ? centavos : null
}

export function textoDeCentavos(centavos: number): string {
  const c = Math.abs(centavos)
  return `${Math.floor(c / 100)}.${String(c % 100).padStart(2, '0')}`
}

export interface VistaIva {
  neto: string
  iva: string
  total: string
  tasaPorcentaje: number
}

export function vistaPreviaIva(precioSinIva: string, tasaPorcentaje = TASA_IVA_SERVIDOR): VistaIva | null {
  const neto = centavosDeTexto(precioSinIva)
  if (neto === null) return null
  const total = Math.floor((neto * (100 + tasaPorcentaje) + 50) / 100)
  return {
    neto: textoDeCentavos(neto),
    iva: textoDeCentavos(total - neto),
    total: textoDeCentavos(total),
    tasaPorcentaje,
  }
}
