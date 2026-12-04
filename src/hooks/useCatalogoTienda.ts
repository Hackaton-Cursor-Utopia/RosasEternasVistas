import { useCallback, useEffect, useState } from 'react'
import { fetchCatalogoTienda } from '../api/shop'
import { mensajeError } from '../api/client'
import type { Producto } from '../types/models'

/** Arreglos que hoy se pueden comprar (activos y con existencias). `null` mientras carga. */
export function useCatalogoTienda() {
  const [productos, setProductos] = useState<Producto[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)
  const recargar = useCallback(() => {
    setError(null)
    setVersion((v) => v + 1)
  }, [])

  useEffect(() => {
    let vigente = true
    fetchCatalogoTienda().then(
      (lista) => {
        if (vigente) setProductos(lista)
      },
      (err: unknown) => {
        if (vigente) setError(mensajeError(err, 'No se pudo revisar la disponibilidad.'))
      },
    )
    return () => {
      vigente = false
    }
  }, [version])

  return { productos, error, recargar }
}
