import { useCallback, useEffect, useRef, useState } from 'react'
import { isApiError, mensajeError } from '../api/client'

type Estado<T> = { clave: string; dato: T | null; error: string | null }

/**
 * Consulta periódica. `siguiente` devuelve los milisegundos hasta la próxima
 * consulta, o null para detenerse. Un fallo conserva el último dato y reintenta.
 */
export function useConsulta<T>(
  clave: string | null,
  consultar: () => Promise<T>,
  siguiente: (dato: T) => number | null,
) {
  const [estado, setEstado] = useState<Estado<T>>({ clave: '', dato: null, error: null })
  const [version, setVersion] = useState(0)
  const funciones = useRef({ consultar, siguiente })

  useEffect(() => {
    funciones.current = { consultar, siguiente }
  })

  const refrescar = useCallback(() => setVersion((v) => v + 1), [])

  useEffect(() => {
    if (!clave) return
    let vigente = true
    let temporizador: ReturnType<typeof setTimeout> | undefined

    const ciclo = async () => {
      let espera: number | null
      try {
        const dato = await funciones.current.consultar()
        if (!vigente) return
        setEstado({ clave, dato, error: null })
        espera = funciones.current.siguiente(dato)
      } catch (err) {
        if (!vigente) return
        setEstado((previo) => ({
          clave,
          dato: previo.clave === clave ? previo.dato : null,
          error: mensajeError(err, 'No se pudo consultar el estado.'),
        }))
        const status = isApiError(err) ? err.status : 0
        espera = status === 401 || status === 404 ? null : status === 429 ? 15000 : 5000
      }
      if (espera !== null) temporizador = setTimeout(ciclo, espera)
    }

    void ciclo()
    return () => {
      vigente = false
      clearTimeout(temporizador)
    }
  }, [clave, version])

  const alDia = estado.clave === clave
  return { dato: alDia ? estado.dato : null, error: alDia ? estado.error : null, refrescar }
}
