import { useCallback, useEffect, useState } from 'react'
import { cotizar } from '../api/shop'
import { mensajeError } from '../api/client'
import type { Cotizacion, RenglonVenta, TipoEntregaApi } from '../types/models'

type Resultado = { clave: string; datos: Cotizacion | null; error: string | null }

/**
 * Totales del servidor para los renglones dados. Mientras llega la respuesta de
 * la configuración actual, `cotizacion` es null (no se muestra un precio viejo).
 */
export function useCotizacion(items: RenglonVenta[] | null, entrega: TipoEntregaApi, tienda = false) {
  const clave = items && items.length > 0 ? JSON.stringify([items, entrega]) : ''
  const [resultado, setResultado] = useState<Resultado>({ clave: '', datos: null, error: null })
  const [version, setVersion] = useState(0)

  const recargar = useCallback(() => {
    setResultado({ clave: '', datos: null, error: null })
    setVersion((v) => v + 1)
  }, [])

  useEffect(() => {
    if (!clave) return
    let vigente = true
    const [renglones, tipo] = JSON.parse(clave) as [RenglonVenta[], TipoEntregaApi]
    // Pequeña espera para no pedir un total por cada toque seguido.
    const espera = setTimeout(() => {
      cotizar(renglones, tipo, tienda).then(
        (datos) => {
          if (vigente) setResultado({ clave, datos, error: null })
        },
        (err: unknown) => {
          if (vigente) {
            setResultado({ clave, datos: null, error: mensajeError(err, 'No se pudo calcular el total.') })
          }
        },
      )
    }, 300)
    return () => {
      vigente = false
      clearTimeout(espera)
    }
  }, [clave, version, tienda])

  const alDia = clave !== '' && resultado.clave === clave
  return {
    cotizacion: alDia ? resultado.datos : null,
    error: alDia ? resultado.error : null,
    cargando: clave !== '' && !alDia,
    recargar,
  }
}
