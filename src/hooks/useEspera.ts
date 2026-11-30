import { useCallback, useEffect, useState } from 'react'

/** Cuenta regresiva para respetar el `retry_after_seconds` del servidor. */
export function useEspera() {
  const [hasta, setHasta] = useState(0)
  const [ahora, setAhora] = useState(0)

  useEffect(() => {
    if (!hasta) return
    const reloj = setInterval(() => {
      setAhora(Date.now())
      if (Date.now() >= hasta) clearInterval(reloj)
    }, 1000)
    return () => clearInterval(reloj)
  }, [hasta])

  const iniciar = useCallback((segundos: number) => {
    if (segundos <= 0) return
    setAhora(Date.now())
    setHasta(Date.now() + segundos * 1000)
  }, [])

  const segundos = hasta ? Math.max(0, Math.ceil((hasta - ahora) / 1000)) : 0
  return {
    segundos,
    texto: segundos > 60 ? `${Math.ceil(segundos / 60)} min` : `${segundos} s`,
    iniciar,
  }
}
