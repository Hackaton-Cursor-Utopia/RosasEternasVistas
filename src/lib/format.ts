/** Hora de la ciudad del atelier: un celular con otra zona no debe mostrar horas corridas. */
export const ZONA_MX = 'America/Mexico_City'

const mxn = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
  maximumFractionDigits: 0,
})

const mxnExact = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
  minimumFractionDigits: 2,
})

/** El servidor manda el dinero como número o como texto ("350.00"). */
export function formatMxn(valor: number | string): string {
  const numero = Number(valor)
  // Los centavos solo se omiten cuando son cero: nunca se redondea un cobro.
  return Number.isInteger(numero) ? mxn.format(numero) : mxnExact.format(numero)
}

export function formatMxnExact(valor: number | string): string {
  return `${mxnExact.format(Number(valor))} MXN`
}

export function formatHora(iso: string | null | undefined): string {
  if (!iso) return ''
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return ''
  return fecha.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', timeZone: ZONA_MX })
}

/** Devuelve los 10 dígitos de un celular mexicano, o null si no es válido. */
export function telefono10(valor: string | null | undefined): string | null {
  let digitos = (valor ?? '').replace(/\D/g, '')
  if (digitos.length === 12 && digitos.startsWith('52')) digitos = digitos.slice(2)
  else if (digitos.length === 13 && digitos.startsWith('521')) digitos = digitos.slice(3)
  return digitos.length === 10 ? digitos : null
}

export function formatFecha(iso: string | null | undefined): string {
  if (!iso) return '—'
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return '—'
  return fecha.toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric', timeZone: ZONA_MX })
}

export function formatFechaHora(iso: string | null | undefined): string {
  if (!iso) return '—'
  const hora = formatHora(iso)
  return hora ? `${formatFecha(iso)}, ${hora}` : '—'
}
