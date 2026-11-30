/** Cuenta las pantallas de cobro abiertas: con alguna, las alertas se consultan más seguido. */
let abiertas = 0
const oyentes = new Set<() => void>()

export function hayCobroAbierto(): boolean {
  return abiertas > 0
}

export function marcarCobroAbierto(): () => void {
  abiertas += 1
  oyentes.forEach((avisar) => avisar())
  return () => {
    abiertas -= 1
    oyentes.forEach((avisar) => avisar())
  }
}

export function alCambiarCobros(avisar: () => void): () => void {
  oyentes.add(avisar)
  return () => {
    oyentes.delete(avisar)
  }
}
