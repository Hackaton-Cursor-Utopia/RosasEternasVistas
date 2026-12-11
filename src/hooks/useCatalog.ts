import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { fetchCatalogoTienda } from '../api/shop'
import { isApiError, isNetworkError } from '../api/client'
import type { Producto } from '../types/models'

export function useCatalog() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [productos, setProductos] = useState<Producto[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Leemos filtros de la URL para permitir compartir y navegación con historial
  const ocasionPedida = searchParams.get('ocasion') || 'todas'

  const setOcasion = useCallback(
    (nuevaOcasion: string) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev)
        if (nuevaOcasion === 'todas') {
          next.delete('ocasion')
        } else {
          next.set('ocasion', nuevaOcasion)
        }
        return next
      })
    },
    [setSearchParams],
  )

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      // Solo arreglos activos y con existencias; la sesión del panel no cambia lo que ve la tienda.
      setProductos(await fetchCatalogoTienda())
    } catch (err) {
      if (isNetworkError(err) || isApiError(err)) {
        setError(err.message)
      } else {
        setError('No se pudo cargar el catálogo.')
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
    const handleUpdate = () => void load()
    window.addEventListener('catalogo-updated', handleUpdate)
    return () => window.removeEventListener('catalogo-updated', handleUpdate)
  }, [load])

  // Solo hay píldora para las ocasiones que tienen al menos un ramo en la lista cargada.
  const ocasionesConProductos = useMemo(
    () => new Set(productos.map((p) => p.ocasion).filter(Boolean)),
    [productos],
  )

  // Una ocasión de la URL sin productos equivale a "todas".
  const ocasionInvalida =
    !loading && !error && ocasionPedida !== 'todas' && !ocasionesConProductos.has(ocasionPedida)
  const ocasion = ocasionInvalida ? 'todas' : ocasionPedida

  // Se limpia el parámetro para que la URL refleje lo que se ve.
  useEffect(() => {
    if (!ocasionInvalida) return
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete('ocasion')
        return next
      },
      { replace: true },
    )
  }, [ocasionInvalida, setSearchParams])

  const filtrados = useMemo(
    () => (ocasion === 'todas' ? productos : productos.filter((item) => item.ocasion === ocasion)),
    [productos, ocasion],
  )

  return {
    productos,
    filtrados,
    loading,
    error,
    ocasion,
    setOcasion,
    ocasionesConProductos,
    recargar: load,
  }
}
