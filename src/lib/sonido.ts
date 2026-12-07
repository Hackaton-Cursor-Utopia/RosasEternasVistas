import { useSyncExternalStore } from 'react'

/**
 * Sonido de avisos con Web Audio, sin archivos.
 *
 * Los navegadores (sobre todo Safari y iOS) solo dejan sonar al AudioContext si se
 * crea o se reanuda DENTRO de un gesto del usuario; si no, queda `suspended`.
 * Por eso `instalarDesbloqueo()` reanuda el contexto con el primer toque, clic o
 * tecla del panel (por ejemplo, el de iniciar sesión o el de "Generar QR"), y
 * `sonarAlerta()` solo devuelve true si el sonido realmente se programó.
 *
 * En iPhone, el interruptor de silencio del lateral también calla el Web Audio
 * (no se fuerza `navigator.audioSession` para no saltarse la decisión de la persona):
 * hay que tenerlo en sonido o subir el volumen de medios.
 */
const CLAVE_PREFERENCIA = 'de-sonido-activado'
/** Una misma venta no suena dos veces en este intervalo (pantalla de cobro + aviso global). */
const VENTANA_DUPLICADO_MS = 20_000

let contexto: AudioContext | null = null
const oyentes = new Set<() => void>()
const sonadoPor = new Map<string, number>()

function avisar(): void {
  oyentes.forEach((f) => f())
}

function obtenerContexto(): AudioContext | null {
  if (contexto) return contexto
  if (typeof window === 'undefined' || typeof window.AudioContext === 'undefined') return null
  contexto = new AudioContext()
  // Safari lo suspende al ir a segundo plano o al bloquearse el teléfono ('interrupted').
  contexto.addEventListener('statechange', avisar)
  return contexto
}

export function sonidoListo(): boolean {
  return contexto?.state === 'running'
}

/** Hay Web Audio en este navegador. */
export function sonidoDisponible(): boolean {
  return typeof window !== 'undefined' && typeof window.AudioContext !== 'undefined'
}

/** Esta persona ya activó el sonido alguna vez en este navegador. */
export function sonidoYaActivado(): boolean {
  try {
    return localStorage.getItem(CLAVE_PREFERENCIA) === '1'
  } catch {
    return false
  }
}

export function enIphone(): boolean {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

/**
 * Crea o reanuda el contexto. Debe llamarse de forma síncrona dentro de un gesto:
 * `resume()` se invoca antes de cualquier `await`, y se reproduce un búfer mudo
 * (truco de iOS para terminar de desbloquear la salida).
 */
export function desbloquearAudio(): Promise<boolean> {
  const ctx = obtenerContexto()
  if (!ctx) return Promise.resolve(false)
  const reanudado = ctx.state === 'running' ? Promise.resolve() : ctx.resume()
  try {
    const fuente = ctx.createBufferSource()
    fuente.buffer = ctx.createBuffer(1, 1, 22050)
    fuente.connect(ctx.destination)
    fuente.start(0)
  } catch {
    // El búfer mudo es solo un refuerzo.
  }
  return reanudado.then(
    () => {
      const listo = ctx.state === 'running'
      if (listo) {
        try {
          localStorage.setItem(CLAVE_PREFERENCIA, '1')
        } catch {
          // Sin almacenamiento solo se pierde el recordatorio.
        }
      }
      avisar()
      return listo
    },
    () => false,
  )
}

/** Botón "Activar sonido": desbloquea y confirma con el tono. */
export async function activarSonido(): Promise<boolean> {
  const listo = await desbloquearAudio()
  if (listo) tonos()
  return listo
}

/**
 * Reanuda el audio con el primer gesto del usuario (toque, clic o tecla) y sigue
 * intentándolo mientras el navegador lo vuelva a suspender. Devuelve la limpieza.
 */
export function instalarDesbloqueo(): () => void {
  const eventos = ['pointerup', 'click', 'touchend', 'keydown'] as const
  const intentar = () => {
    if (contexto?.state !== 'running') void desbloquearAudio()
  }
  eventos.forEach((e) => document.addEventListener(e, intentar, { capture: true, passive: true }))
  // Al volver a la pestaña, Safari suele dejar el contexto en 'suspended' o 'interrupted'.
  const alVolver = () => {
    if (!document.hidden) avisar()
  }
  document.addEventListener('visibilitychange', alVolver)
  return () => {
    eventos.forEach((e) => document.removeEventListener(e, intentar, { capture: true }))
    document.removeEventListener('visibilitychange', alVolver)
  }
}

function suscribirse(f: () => void): () => void {
  oyentes.add(f)
  return () => {
    oyentes.delete(f)
  }
}

/** true cuando el sonido puede reproducirse ahora mismo. */
export function useSonidoListo(): boolean {
  return useSyncExternalStore(suscribirse, sonidoListo, () => false)
}

/** Vibra si el navegador ya permite hacerlo (requiere un toque previo). */
export function vibrar(): void {
  if (navigator.userActivation?.hasBeenActive === false) return
  navigator.vibrate?.([200, 100, 200])
}

/** Dos tonos cortos, sin archivos de audio. Devuelve true si se programaron. */
function tonos(): boolean {
  if (!contexto || contexto.state !== 'running') return false
  const inicio = contexto.currentTime
  for (const [indice, frecuencia] of [880, 1318].entries()) {
    const oscilador = contexto.createOscillator()
    const volumen = contexto.createGain()
    const t = inicio + indice * 0.18
    oscilador.frequency.value = frecuencia
    volumen.gain.setValueAtTime(0.0001, t)
    volumen.gain.exponentialRampToValueAtTime(0.35, t + 0.02)
    volumen.gain.exponentialRampToValueAtTime(0.0001, t + 0.35)
    oscilador.connect(volumen).connect(contexto.destination)
    oscilador.start(t)
    oscilador.stop(t + 0.4)
  }
  return true
}

/**
 * Suena el aviso de pago. `clave` identifica la venta: si ya sonó para ella hace
 * poco (otra pantalla lo dio), no se repite y se cuenta como sonado.
 * Devuelve true si sonó o ya había sonado; false si el audio está bloqueado
 * (en ese caso el aviso debe quedar pendiente).
 */
export function sonarAlerta(clave?: string): boolean {
  const ahora = Date.now()
  if (clave) {
    const antes = sonadoPor.get(clave)
    if (antes !== undefined && ahora - antes < VENTANA_DUPLICADO_MS) return true
  }
  if (!tonos()) {
    // Puede estar suspendido por Safari: se intenta reanudar por si aún hay activación vigente.
    if (contexto && navigator.userActivation?.isActive) void desbloquearAudio()
    return false
  }
  if (clave) sonadoPor.set(clave, ahora)
  return true
}
