import { useEffect } from 'react'
import { useConsulta } from './useConsulta'

/**
 * Lista del servidor que se vuelve a pedir sola cada `cada` ms y en cuanto el panel
 * avisa de un pago nuevo (evento `pedidos-updated`), para que las filas se muevan
 * sin recargar.
 */
export function useListaViva<T>(clave: string, consultar: () => Promise<T>, cada = 20000) {
  const resultado = useConsulta<T>(clave, consultar, () => cada)
  const { refrescar } = resultado
  useEffect(() => {
    window.addEventListener('pedidos-updated', refrescar)
    return () => window.removeEventListener('pedidos-updated', refrescar)
  }, [refrescar])
  return resultado
}
