import { RESPONSABLE, RESPONSABLE_COMPLETO } from '../../lib/responsable'
import { Icon } from '../ui/Icon'

/**
 * Aviso de privacidad simplificado (responsable, datos, finalidades y enlace al aviso integral).
 * Se muestra antes de pedir cualquier dato. El enlace abre en otra pestaña para no perder el carrito.
 */
export function AvisoSimplificado({ className = '' }: { className?: string }) {
  const responsable =
    RESPONSABLE_COMPLETO && RESPONSABLE.nombre && RESPONSABLE.nombre !== RESPONSABLE.nombreComercial
      ? `${RESPONSABLE.nombre} (${RESPONSABLE.nombreComercial})`
      : RESPONSABLE.nombreComercial
  return (
    <div className={`flex gap-2.5 rounded-xl bg-surface-container-low p-3 text-[12px] leading-5 text-on-surface-variant ring-1 ring-surface-variant/60 ${className}`}>
      <Icon name="lock" className="mt-0.5 shrink-0 text-[18px] text-primary" />
      <p>
        <strong className="text-on-surface">Aviso de privacidad.</strong> {responsable} es responsable de tus datos. Pedimos
        nombre, celular, correo (opcional), dirección y dedicatoria solo para preparar, cobrar (CoDi vía pey) y entregar tu
        pedido; te escribimos por WhatsApp solo sobre tu pedido (preparación, pago y entrega). No los vendemos ni los usamos para publicidad; no escribas datos sensibles en la dedicatoria.{' '}
        <a href="/privacidad" target="_blank" rel="noopener noreferrer" className="font-bold text-primary underline underline-offset-2">
          Leer el aviso completo
        </a>
      </p>
    </div>
  )
}
