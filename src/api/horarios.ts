import { api } from './client'
import { USE_MOCKS } from '../lib/env'

/**
 * Horarios de entrega o recolección. Miguel atiende solo, así que cada horario
 * (bloque de 3 horas) admite un solo pedido, sea a domicilio o en el local.
 * El servidor es quien decide qué horarios están libres; aquí solo se muestran.
 */
export interface HorarioEntrega {
  /** Inicio del bloque, ISO con zona de la Ciudad de México. Es lo que se manda como `scheduled_at`. */
  start: string
  end: string
  /** Texto corto, p. ej. "10:00 – 13:00". */
  label: string
  available: boolean
}

export interface DiaEntrega {
  /** AAAA-MM-DD en hora de la Ciudad de México. */
  date: string
  slots: HorarioEntrega[]
}

export interface DisponibilidadEntrega {
  timezone: string
  days: DiaEntrega[]
}

/**
 * GET /api/shop/slots?days=N&made_to_order=0|1
 * `porEncargo`: el ramo se confecciona (Taller 3D o encargo) y necesita más días.
 */
export async function obtenerHorarios(porEncargo: boolean, dias = 21): Promise<DisponibilidadEntrega> {
  if (USE_MOCKS) return horariosDemo(porEncargo, dias)
  return api.get<DisponibilidadEntrega>(`/shop/slots?days=${dias}&made_to_order=${porEncargo ? 1 : 0}`)
}

// --- Modo demostración: mismos bloques que el servidor por omisión ---------------
const BLOQUES: [number, number][] = [
  [10, 13],
  [13, 16],
  [16, 19],
]

function horariosDemo(porEncargo: boolean, dias: number): DisponibilidadEntrega {
  const ahora = new Date()
  const primero = new Date(ahora)
  primero.setHours(0, 0, 0, 0)
  primero.setDate(primero.getDate() + (porEncargo ? 2 : 0))
  const pad = (n: number) => String(n).padStart(2, '0')
  const days: DiaEntrega[] = []
  for (let i = 0; i < dias; i++) {
    const dia = new Date(primero)
    dia.setDate(primero.getDate() + i)
    if (dia.getDay() === 0) continue // domingo cerrado
    const fecha = `${dia.getFullYear()}-${pad(dia.getMonth() + 1)}-${pad(dia.getDate())}`
    const slots = BLOQUES.map(([ini, fin], j) => {
      const inicio = new Date(dia)
      inicio.setHours(ini, 0, 0, 0)
      return {
        start: `${fecha}T${pad(ini)}:00:00-06:00`,
        end: `${fecha}T${pad(fin)}:00:00-06:00`,
        label: `${pad(ini)}:00 – ${pad(fin)}:00`,
        // Disponible si empieza en 3 h o más; uno de cada pocos aparece ocupado para ver el estado.
        available: inicio.getTime() - ahora.getTime() >= 3 * 3600_000 && (i + j) % 4 !== 1,
      }
    })
    days.push({ date: fecha, slots })
  }
  return { timezone: 'America/Mexico_City', days }
}

/** "lunes 15 de diciembre, 10:00 – 13:00" a partir del inicio ISO del horario. */
export function describirHorario(inicioIso: string | null | undefined): string {
  if (!inicioIso) return ''
  const inicio = new Date(inicioIso)
  if (Number.isNaN(inicio.getTime())) return ''
  const zona = 'America/Mexico_City'
  const dia = inicio.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', timeZone: zona })
  const hora = (d: Date) => d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: zona })
  const fin = new Date(inicio.getTime() + 3 * 3600_000)
  return `${dia}, ${hora(inicio)} – ${hora(fin)}`
}
