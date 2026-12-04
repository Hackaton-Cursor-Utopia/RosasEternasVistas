import { useCallback, useEffect, useState } from 'react'
import { fetchCatalogos, type CatalogosAgrupados } from '../api/catalogos'
import { mensajeError } from '../api/client'

/** `publico`: la tienda pide las opciones sin sesión (y el navegador puede guardarlas para verlas sin red). */
export function useCatalogos(publico = false) {
  const [catalogos, setCatalogos] = useState<CatalogosAgrupados | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)

  const recargar = useCallback(() => setVersion((v) => v + 1), [])

  useEffect(() => {
    let vigente = true
    fetchCatalogos(publico).then(
      (datos) => {
        if (!vigente) return
        setCatalogos(datos)
        setError(null)
      },
      (err: unknown) => {
        if (vigente) setError(mensajeError(err, 'No se pudieron cargar las opciones.'))
      },
    )
    return () => {
      vigente = false
    }
  }, [version, publico])

  useEffect(() => {
    window.addEventListener('catalogos-updated', recargar)
    return () => window.removeEventListener('catalogos-updated', recargar)
  }, [recargar])

  return { catalogos, cargando: catalogos === null && !error, error, recargar }
}
