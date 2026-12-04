import type { Venta } from '../types/models'

const TEXTO_ESTATUS: Record<string, string> = {
  pending: 'Pendiente',
  paid: 'Pagada',
  expired: 'Vencida',
  cancelled: 'Cancelada',
}

/** Estado de una venta en palabras, solo con lo que responde el servidor. */
export function textoEstatus(v: Pick<Venta, 'status' | 'payment_status'>): string {
  if (v.payment_status === 'revisar') return 'En revisión'
  if (v.status === 'pending' && v.payment_status === 'partial') return 'Con anticipo'
  return TEXTO_ESTATUS[v.status] ?? v.status
}

/** Colores de la etiqueta (todas con contraste de al menos 4.5:1). El texto y el icono dicen lo mismo que el color. */
export function estiloEstatus(v: Pick<Venta, 'status' | 'payment_status'>): { clase: string; icono: string } {
  if (v.payment_status === 'revisar') return { clase: 'bg-amber-100 text-amber-950', icono: 'rule' }
  if (v.status === 'paid') return { clase: 'bg-emerald-100 text-emerald-900', icono: 'check_circle' }
  if (v.status === 'pending' && v.payment_status === 'partial') return { clase: 'bg-tertiary-fixed text-tertiary', icono: 'hourglass_top' }
  if (v.status === 'pending') return { clase: 'bg-amber-100 text-amber-950', icono: 'schedule' }
  return { clase: 'bg-error-container text-on-error-container', icono: v.status === 'cancelled' ? 'cancel' : 'timer_off' }
}
