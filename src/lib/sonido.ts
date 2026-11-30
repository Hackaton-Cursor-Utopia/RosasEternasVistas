/** Los navegadores solo reproducen audio después de un toque del usuario. */
let contexto: AudioContext | null = null

export function sonidoListo(): boolean {
  return contexto?.state === 'running'
}

export async function activarSonido(): Promise<boolean> {
  try {
    contexto ??= new AudioContext()
    await contexto.resume()
    sonarAlerta()
    return sonidoListo()
  } catch {
    return false
  }
}

/** Vibra si el navegador ya permite hacerlo (requiere un toque previo). */
export function vibrar(): void {
  if (navigator.userActivation?.hasBeenActive === false) return
  navigator.vibrate?.([200, 100, 200])
}

/** Dos tonos cortos, sin archivos de audio. */
export function sonarAlerta(): void {
  if (!contexto || contexto.state !== 'running') return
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
}
