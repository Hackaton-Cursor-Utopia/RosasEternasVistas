import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import type { Producto } from '../types/models'

/**
 * Carrito de la tienda pública. Solo guarda qué se eligió y cuántos: los precios,
 * el IVA, el envío y el total salen siempre de POST /api/shop/quote.
 */
const STORAGE_KEY = 'de-carrito-v1'
/** Tope por renglón y de renglones del servidor (`ShopItemIn`, `ShopOrderIn`). */
export const MAX_CANTIDAD = 20
export const MAX_RENGLONES = 20

export interface LineaCarrito {
  /** `id` del arreglo; los ramos del Taller llevan su propio id `custom-…`. */
  key: string
  product: Producto
  qty: number
}

type ResultadoAgregar = 'agregado' | 'lleno' | 'tope'

type CartContextValue = {
  lineas: LineaCarrito[]
  /** Piezas en total (suma de cantidades). */
  cuenta: number
  agregar: (product: Producto, qty?: number) => ResultadoAgregar
  cambiarCantidad: (key: string, qty: number) => void
  quitar: (key: string) => void
  vaciar: () => void
  cantidadDe: (id: string) => number
}

const CartContext = createContext<CartContextValue | null>(null)

function leer(): LineaCarrito[] {
  try {
    const crudo: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    if (!Array.isArray(crudo)) return []
    return crudo
      .filter(
        (l): l is LineaCarrito =>
          Boolean(l) &&
          typeof l.key === 'string' &&
          Boolean(l.product) &&
          typeof l.product.id === 'string' &&
          Number.isInteger(l.qty) &&
          l.qty >= 1,
      )
      .slice(0, MAX_RENGLONES)
      .map((l) => ({ ...l, qty: Math.min(l.qty, MAX_CANTIDAD) }))
  } catch {
    return []
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lineas, setLineas] = useState<LineaCarrito[]>(leer)

  const guardar = useCallback((siguiente: LineaCarrito[]) => {
    setLineas(siguiente)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(siguiente))
    } catch {
      // Sin almacenamiento el carrito dura mientras la pestaña siga abierta.
    }
  }, [])

  const agregar = useCallback<CartContextValue['agregar']>(
    (product, qty = 1) => {
      const existente = lineas.find((l) => l.key === product.id)
      if (existente) {
        if (existente.qty >= MAX_CANTIDAD) return 'tope'
        guardar(lineas.map((l) => (l.key === product.id ? { ...l, qty: Math.min(MAX_CANTIDAD, l.qty + qty) } : l)))
        return 'agregado'
      }
      if (lineas.length >= MAX_RENGLONES) return 'lleno'
      guardar([...lineas, { key: product.id, product, qty: Math.min(MAX_CANTIDAD, qty) }])
      return 'agregado'
    },
    [lineas, guardar],
  )

  const cambiarCantidad = useCallback(
    (key: string, qty: number) => {
      const valida = Math.max(1, Math.min(MAX_CANTIDAD, Math.round(qty)))
      guardar(lineas.map((l) => (l.key === key ? { ...l, qty: valida } : l)))
    },
    [lineas, guardar],
  )

  const quitar = useCallback((key: string) => guardar(lineas.filter((l) => l.key !== key)), [lineas, guardar])
  const vaciar = useCallback(() => guardar([]), [guardar])
  const cantidadDe = useCallback((id: string) => lineas.find((l) => l.key === id)?.qty ?? 0, [lineas])

  const value = useMemo<CartContextValue>(
    () => ({
      lineas,
      cuenta: lineas.reduce((suma, l) => suma + l.qty, 0),
      agregar,
      cambiarCantidad,
      quitar,
      vaciar,
      cantidadDe,
    }),
    [lineas, agregar, cambiarCantidad, quitar, vaciar, cantidadDe],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart debe usarse dentro de CartProvider')
  return ctx
}
