import { useState } from 'react'
import type { Cotizacion } from '../types/models'
import type { NuevaVenta } from '../api/sales'

type Anticipo = '30' | '50' | 'otro'

/** En centavos enteros para no arrastrar errores de punto flotante. */
export const centavos = (v: string | number) => Math.round(Number(v) * 100)
export const pesosDe = (c: number) => (c / 100).toFixed(2)

/**
 * Plan de pago de una venta del panel. Si el cliente se lo lleva ahora solo hay
 * pago completo; con entrega posterior se puede dejar un anticipo.
 */
export function usePlanPago(cotizacion: Cotizacion | null, seLoLlevaAhora: boolean) {
  const [elegida, setModalidad] = useState<'full' | 'deposit'>('full')
  const [anticipo, setAnticipo] = useState<Anticipo>('30')
  const [otroMonto, setOtroMonto] = useState('')

  const modalidad: 'full' | 'deposit' = seLoLlevaAhora ? 'full' : elegida
  const totalC = cotizacion ? centavos(cotizacion.total) : null
  // 30 % y 50 %: el monto lo calcula el servidor; solo "otro monto" se resta aquí para mostrar el saldo.
  const opcionServidor = cotizacion?.deposit_options?.find((o) => String(o.percent) === anticipo)
  const anticipoC =
    totalC === null ? null : anticipo === 'otro' ? centavos(otroMonto || 0) : opcionServidor ? centavos(opcionServidor.amount) : null
  const anticipoValido = anticipoC !== null && totalC !== null && anticipoC > 0 && anticipoC < totalC

  const deposito: NuevaVenta['deposit'] =
    modalidad === 'deposit'
      ? anticipo === 'otro'
        ? { type: 'amount', value: Number(pesosDe(anticipoC ?? 0)) }
        : { type: 'percent', value: Number(anticipo) }
      : undefined

  const reiniciar = () => {
    setModalidad('full')
    setAnticipo('30')
    setOtroMonto('')
  }

  return { modalidad, setModalidad, anticipo, setAnticipo, otroMonto, setOtroMonto, totalC, anticipoC, anticipoValido, deposito, seLoLlevaAhora, cotizacion, reiniciar }
}

export type PlanPago = ReturnType<typeof usePlanPago>

