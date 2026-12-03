import { useCallback, useRef } from 'react'

/** Clave nueva (UUID) para la cabecera `Idempotency-Key`. */
export function nuevaClave(): string {
  return crypto.randomUUID()
}

/**
 * Una clave por intento: se reutiliza mientras el cuerpo sea el mismo (reintento tras un
 * error) y se renueva al cambiar el cuerpo o al terminar bien. Así un doble toque o un
 * reintento nunca crea dos cobros, y un cambio de datos nunca choca con una clave vieja.
 */
export function useClaveIntento() {
  const actual = useRef<{ firma: string; clave: string } | null>(null)

  const obtener = useCallback((cuerpo: unknown): string => {
    const firma = JSON.stringify(cuerpo)
    if (!actual.current || actual.current.firma !== firma) {
      actual.current = { firma, clave: nuevaClave() }
    }
    return actual.current.clave
  }, [])

  const soltar = useCallback(() => {
    actual.current = null
  }, [])

  return { obtener, soltar }
}

export function cabeceraIdempotencia(clave: string): Record<string, string> {
  return { 'Idempotency-Key': clave }
}

const pendientes = new Map<string, { firma: string; clave: string }>()

/**
 * Versión para funciones de `api/` (sin estado de React): la clave se conserva por
 * `ambito` mientras el cuerpo sea el mismo, hasta que la operación termine bien.
 */
export function claveReutilizable(ambito: string, cuerpo: unknown): string {
  const firma = JSON.stringify(cuerpo)
  const previa = pendientes.get(ambito)
  if (previa && previa.firma === firma) return previa.clave
  const clave = nuevaClave()
  pendientes.set(ambito, { firma, clave })
  return clave
}

export function liberarClave(ambito: string): void {
  pendientes.delete(ambito)
}
