import { useEnLinea } from '../../hooks/useEnLinea'
import { Icon } from './Icon'

/** Aviso fijo mientras no hay red: el catálogo guardado se puede ver, pero pagar y consultar pagos no. */
export function AvisoSinConexion() {
  const enLinea = useEnLinea()
  if (enLinea) return null
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 md:bottom-4"
    >
      <p className="pointer-events-auto flex max-w-md items-start gap-2 rounded-2xl bg-inverse-surface px-4 py-3 text-[12px] font-semibold text-white shadow-lg">
        <Icon name="cloud_off" className="mt-0.5 shrink-0 text-[18px]" />
        <span>
          Sin conexión. Puedes ver el catálogo guardado; para pagar o ver el estado de un pago necesitas internet.
        </span>
      </p>
    </div>
  )
}
