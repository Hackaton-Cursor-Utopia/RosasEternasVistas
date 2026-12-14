// Los datos de prueba solo se usan si se piden de forma explícita.
export const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true'
export const WHATSAPP_NUMBER = import.meta.env.VITE_WHATSAPP || '522218634670'

/** Dominio del staging: ahí la tienda funciona como demo para el jurado (precios en centavos). */
const HOST_STAGING = 'rosas-eternas-staging.onrender.com'

/** True en el staging; en desarrollo local también con `?demo=1` para poder probar el aviso. */
export function esDemoJurado(): boolean {
  if (typeof window === 'undefined') return false
  if (window.location.hostname === HOST_STAGING) return true
  return import.meta.env.DEV && new URLSearchParams(window.location.search).get('demo') === '1'
}
