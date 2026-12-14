import { RESPONSABLE, RESPONSABLE_COMPLETO } from '../../lib/responsable'

/**
 * Aviso de privacidad simplificado (responsable, datos, finalidades y enlace al aviso integral).
 * Se muestra antes de pedir cualquier dato. El enlace abre en otra pestaña para no perder el carrito.
 */
export function AvisoSimplificado({ className = '' }: { className?: string }) {
  return (
    <div className={`rounded-xl bg-surface-container-low p-3.5 text-[12px] leading-5 text-on-surface-variant ring-1 ring-surface-variant/60 ${className}`}>
      <p className="font-bold text-on-surface">Aviso de privacidad</p>
      <p className="mt-1">
        {RESPONSABLE_COMPLETO && RESPONSABLE.nombre && RESPONSABLE.nombre !== RESPONSABLE.nombreComercial ? (
          <>
            <strong className="text-on-surface">{RESPONSABLE.nombre}</strong> ({RESPONSABLE.nombreComercial}) es responsable de tus datos personales.
          </>
        ) : (
          <>
            <strong className="text-on-surface">{RESPONSABLE.nombreComercial}</strong> es responsable de tus datos personales.
          </>
        )}{' '}
        Pedimos tu nombre, celular, correo (opcional), dirección de entrega, dedicatoria y notas del pedido, y los datos del cobro CoDi.
        Los usamos solo para tomar y entregar tu pedido, cobrarlo, contactarte sobre él y llevar nuestra contabilidad. No usamos tus datos para publicidad ni los vendemos.
        Para cobrar los compartimos con pey, el proveedor de CoDi. No pedimos datos personales sensibles; evita escribirlos en la dedicatoria o las notas.
      </p>
      <p className="mt-1.5">
        <a
          href="/privacidad"
          target="_blank"
          rel="noopener noreferrer"
          className="font-bold text-primary underline underline-offset-2"
        >
          Leer el aviso de privacidad completo (se abre en otra pestaña)
        </a>
      </p>
    </div>
  )
}
