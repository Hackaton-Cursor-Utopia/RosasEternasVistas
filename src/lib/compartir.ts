export type DatosCompartir = {
  titulo: string
  texto: string
  /** Ruta ("/ramo/abc") o dirección completa; las rutas se vuelven absolutas con el origen del sitio. */
  url: string
}

/** 'compartido': se usó el menú nativo; 'cancelado': la persona lo cerró; 'alterno': hay que mostrar el menú propio. */
export type ResultadoCompartir = 'compartido' | 'cancelado' | 'alterno'

export function urlAbsoluta(url: string): string {
  return url.startsWith('/') ? `${window.location.origin}${url}` : url
}

/**
 * En el teléfono abre el menú nativo (contactos, WhatsApp, Facebook, Instagram, Messenger, Mensajes…).
 * Donde no existe Web Share (escritorio) devuelve 'alterno' para mostrar el menú propio.
 */
export async function compartir({ titulo, texto, url }: DatosCompartir): Promise<ResultadoCompartir> {
  const datos = { title: titulo, text: texto, url: urlAbsoluta(url) }
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return 'alterno'
  if (navigator.canShare && navigator.canShare({ url: datos.url }) === false) return 'alterno'
  try {
    await navigator.share(datos)
    return 'compartido'
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return 'cancelado'
    return 'alterno'
  }
}

export async function copiarTexto(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto)
    return true
  } catch {
    return false
  }
}

/** WhatsApp sin número: la persona elige a qué contacto o grupo se lo manda. */
export function waCompartirUrl(texto: string, url: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${texto}\n${url}`)}`
}

export function facebookCompartirUrl(url: string): string {
  return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`
}
