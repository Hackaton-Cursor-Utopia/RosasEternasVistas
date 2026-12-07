import { useEnLinea } from '../../hooks/useEnLinea'
import { Icon } from './Icon'

const TEXTO = {
  tienda: 'Sin conexión. Puedes ver el catálogo guardado; para pagar o ver el estado de un pago necesitas internet.',
  equipo:
    'Sin conexión. No se pueden registrar ventas ni ver pagos hasta que vuelva internet. Un QR ya impreso sigue sirviendo para que el cliente pague.',
} as const

/** Aviso fijo mientras no hay red. En la tienda el catálogo guardado se puede ver; en el panel del equipo, no se vende ni se ven pagos. */
export function AvisoSinConexion({ contexto = 'tienda' }: { contexto?: keyof typeof TEXTO }) {
  const enLinea = useEnLinea()
  if (enLinea) return null
  return (
    <div
      role="status"
      className={`pointer-events-none fixed inset-x-0 z-50 flex justify-center px-4 ${
        contexto === 'equipo'
          ? 'bottom-[max(1rem,env(safe-area-inset-bottom))]'
          : 'bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] md:bottom-4'
      }`}
    >
      <p className="pointer-events-auto flex max-w-md items-start gap-2 rounded-2xl bg-inverse-surface px-4 py-3 text-[12px] font-semibold text-white shadow-lg">
        <Icon name="cloud_off" className="mt-0.5 shrink-0 text-[18px]" />
        <span>{TEXTO[contexto]}</span>
      </p>
    </div>
  )
}
