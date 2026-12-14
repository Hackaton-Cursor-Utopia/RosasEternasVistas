import { SUCURSALES } from './atelier'
import type { EntregaVenta } from '../types/models'

/** Cómo recibe el cliente lo que compró en el panel. */
export type ModoEntrega = 'ahora' | 'local' | 'domicilio'

export interface DatosEntrega {
  modo: ModoEntrega
  calle: string
  interior: string
  colonia: string
  cp: string
  referencias: string
  /** Inicio ISO del horario elegido. */
  horario: string | null
}

export const ENTREGA_VACIA: DatosEntrega = { modo: 'ahora', calle: '', interior: '', colonia: '', cp: '', referencias: '', horario: null }

/** Qué falta para poder registrar la entrega (null = todo bien). */
export function validarEntrega(d: DatosEntrega): string | null {
  if (d.modo === 'ahora') return null
  if (d.modo === 'domicilio') {
    if (!d.calle.trim()) return 'Escribe la calle y el número de la entrega.'
    if (!d.colonia.trim()) return 'Escribe la colonia o alcaldía.'
    if (!/^[0-9]{5}$/.test(d.cp.trim())) return 'El código postal debe tener 5 dígitos.'
  }
  if (!d.horario) return d.modo === 'domicilio' ? 'Elige cuándo se entrega.' : 'Elige cuándo pasa por él.'
  return null
}

/** El `delivery` que recibe POST /api/sales. */
export function entregaParaVenta(d: DatosEntrega): EntregaVenta {
  if (d.modo === 'domicilio') {
    return {
      type: 'delivery',
      scheduled_at: d.horario ?? undefined,
      address: {
        street: d.calle.trim(),
        interior: d.interior.trim() || undefined,
        neighborhood: d.colonia.trim(),
        postal_code: d.cp.trim(),
        references: d.referencias.trim() || undefined,
      },
    }
  }
  return {
    type: 'pickup',
    branch_name: SUCURSALES[0].nombre,
    scheduled_at: d.modo === 'local' ? (d.horario ?? undefined) : undefined,
  }
}
