import { capaLocal, type CapaRamo } from './imagenes'
import { colorDeTinte, esColorBlanco } from './tinteRamo'

/** Mismos desplazamientos del moño que el lienzo del Taller (fracción del alto). */
const DESPLAZAMIENTO_MONO: Record<number, number> = { 6: 0.25, 12: 0.075, 24: 0.105, 50: 0.135 }

const ANCHO = 240
const ALTO = 320

function cargar(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`No se pudo cargar ${src}`))
    img.src = src
  })
}

function lienzo(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = ANCHO
  canvas.height = ALTO
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Sin canvas 2D')
  return [canvas, ctx]
}

/** Capa teñida (multiplicando) con la transparencia original de la foto. */
function capaTenida(img: HTMLImageElement, color?: string): HTMLCanvasElement {
  const [canvas, ctx] = lienzo()
  ctx.drawImage(img, 0, 0, ANCHO, ALTO)
  if (color && !esColorBlanco(color)) {
    ctx.globalCompositeOperation = 'multiply'
    ctx.fillStyle = colorDeTinte(color)
    ctx.fillRect(0, 0, ANCHO, ALTO)
    ctx.globalCompositeOperation = 'destination-in'
    ctx.drawImage(img, 0, 0, ANCHO, ALTO)
  }
  return canvas
}

export interface ColoresRamo {
  rosas: 6 | 12 | 24 | 50
  rosaColor: string
  papelColor: string
  monoColor: string
}

/**
 * Miniatura (JPEG, data URL) del ramo del Taller con sus colores, componiendo las
 * mismas capas que el lienzo. Devuelve null si el navegador no puede generarla;
 * quien llama usa entonces la foto neutra.
 */
export async function crearMiniaturaRamo({ rosas, rosaColor, papelColor, monoColor }: ColoresRamo): Promise<string | null> {
  try {
    const capas: CapaRamo[] = ['papel', 'mono', 'rosas']
    const [papel, mono, rosasImg] = await Promise.all(capas.map((c) => cargar(capaLocal(rosas, c))))
    const [canvas, ctx] = lienzo()
    const fondo = ctx.createRadialGradient(ANCHO / 2, ALTO * 0.32, 0, ANCHO / 2, ALTO * 0.32, ALTO * 0.75)
    fondo.addColorStop(0, '#ffffff')
    fondo.addColorStop(0.55, '#f9f6f0')
    fondo.addColorStop(1, '#ece5da')
    ctx.fillStyle = fondo
    ctx.fillRect(0, 0, ANCHO, ALTO)

    const dibujoPapel = capaTenida(papel, papelColor)
    const dibujoMono = capaTenida(mono, monoColor)
    const dibujoRosas = capaTenida(rosasImg, rosaColor)
    const desplazamiento = (DESPLAZAMIENTO_MONO[rosas] ?? 0) * ALTO
    ctx.drawImage(dibujoPapel, 0, 0)
    // En 6 rosas el moño va al frente; en el resto, entre el papel y las rosas.
    if (rosas === 6) {
      ctx.drawImage(dibujoRosas, 0, 0)
      ctx.drawImage(dibujoMono, 0, desplazamiento)
    } else {
      ctx.drawImage(dibujoMono, 0, desplazamiento)
      ctx.drawImage(dibujoRosas, 0, 0)
    }
    const url = canvas.toDataURL('image/jpeg', 0.82)
    return url.startsWith('data:image/jpeg') ? url : null
  } catch {
    return null
  }
}
