import type { PedidoGuardado } from './ordersStorage'

/** Texto de la dirección para mostrar y para buscar en el mapa (sin interior ni referencias). */
export function direccionTexto(p: PedidoGuardado): string {
  const d = p.direccionDetalle
  if (!d) return p.direccion ?? ''
  const partes = [d.calle, d.colonia, d.alcaldia, d.cp ? `C.P. ${d.cp}` : null, 'CDMX']
  return partes.filter(Boolean).join(', ')
}

/** Resumen corto para la tarjeta: "A domicilio · Del Valle" o "Recoge en el local". */
export function entregaCorta(p: PedidoGuardado): string {
  if (p.entrega !== 'envio') return 'Recoge en el local'
  const lugar = p.direccionDetalle?.colonia || p.direccion || ''
  return lugar ? `A domicilio · ${lugar}` : 'A domicilio'
}
