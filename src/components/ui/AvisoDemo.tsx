import { USE_MOCKS } from '../../lib/env'
import { Icon } from './Icon'

/** Solo en modo demostración (VITE_USE_MOCKS=true): ninguna compra de la demo cobra dinero. */
export function AvisoDemo() {
  if (!USE_MOCKS) return null
  return (
    <p role="note" className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-[12px] font-semibold text-amber-900">
      <Icon name="science" className="mt-0.5 shrink-0 text-[18px]" />
      <span>Modo demostración: los precios son de ejemplo y no se hace ningún cobro real ni se genera un QR de pago.</span>
    </p>
  )
}
