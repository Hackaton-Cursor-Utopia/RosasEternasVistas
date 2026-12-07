import { useEffect, useState, type ReactNode } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Icon } from '../ui/Icon'
import { USE_MOCKS } from '../../lib/env'
import { formatHora, formatMxnExact } from '../../lib/format'
import type { EstadoCobro } from '../../lib/estadoCobro'

/** Segundos que faltan para `iso`, o null sin vencimiento. */
function useSegundosRestantes(iso: string | null | undefined): number | null {
  const [ahora, setAhora] = useState(() => Date.now())
  useEffect(() => {
    if (!iso) return
    const reloj = setInterval(() => setAhora(Date.now()), 1000)
    return () => clearInterval(reloj)
  }, [iso])
  if (!iso) return null
  return Math.max(0, Math.round((new Date(iso).getTime() - ahora) / 1000))
}

function reloj(segundos: number): string {
  const horas = Math.floor(segundos / 3600)
  const resto = `${String(Math.floor((segundos % 3600) / 60)).padStart(2, '0')}:${String(segundos % 60).padStart(2, '0')}`
  return horas > 0 ? `${horas}:${resto}` : resto
}

export type CobroPanelProps = {
  estado: EstadoCobro
  folio: string
  /** Monto del cobro vigente o último. */
  monto?: string | number | null
  /** Total de la venta, para decir lo que falta en un anticipo o saldo. */
  total?: string | number
  pagado: string | number
  saldo: string | number
  qrString?: string | null
  esPush?: boolean
  telefono?: string | null
  venceEn?: string | null
  pagadoEn?: string | null
  /** Botones para reintentar, cerrar, etc. */
  children?: ReactNode
}

/** Estado de un cobro CoDi. Solo muestra "pagado" cuando el servidor lo confirma. */
export function CobroPanel({
  estado,
  folio,
  monto,
  total,
  pagado,
  saldo,
  qrString,
  esPush = false,
  telefono,
  venceEn,
  pagadoEn,
  children,
}: CobroPanelProps) {
  const segundos = useSegundosRestantes(estado === 'esperando' ? venceEn : null)
  const haySaldo = Number(saldo) > 0
  const abonado = Number(pagado) > 0
  // En centavos para no arrastrar errores de punto flotante.
  const quedara = (Math.round(Number(saldo) * 100) - Math.round(Number(monto ?? saldo) * 100)) / 100
  const parcial = total !== undefined && (abonado || quedara > 0)

  return (
    <div className="flex flex-col items-center gap-2 text-center" aria-live="polite">
      {estado === 'esperando' && (
        <>
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
              Monto de este cobro • Folio {folio}
            </span>
            <p className="font-headline text-[1.75rem] font-bold leading-tight text-primary">{formatMxnExact(monto ?? saldo)}</p>
            {parcial && (
              <p className="text-[11px] font-semibold text-on-surface-variant">
                Total {formatMxnExact(total)} • Pagado {formatMxnExact(pagado)} •{' '}
                {quedara > 0 ? `Después faltarán ${formatMxnExact(quedara)}` : 'Con este pago queda liquidado'}
              </p>
            )}
          </div>

          {qrString ? (
            <div className="max-w-full rounded-2xl bg-white p-1 shadow-md ring-1 ring-black/10">
              {/* El texto de pey va tal cual en el QR (nivel M, borde blanco de 4 módulos).
                  Crece o se encoge con la altura de la ventana, pero nunca baja de 280 px. */}
              <QRCodeSVG
                value={qrString}
                level="M"
                size={320}
                marginSize={4}
                title={`Código QR CoDi del pedido ${folio}`}
                className="block h-auto w-[clamp(280px,calc(100dvh-420px),340px)] min-w-[280px] max-w-none"
              />
            </div>
          ) : esPush ? (
            <div className="flex w-full flex-col items-center gap-2 rounded-2xl border border-surface-variant/60 bg-surface-container-lowest p-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-primary/10 text-primary">
                <Icon name="notifications_active" className="text-[34px]" />
              </div>
              {USE_MOCKS ? (
                <p className="text-[13px] font-bold text-on-surface">
                  Modo demostración: no se envió ninguna notificación.
                </p>
              ) : (
                <>
                  <p className="text-[13px] font-bold text-on-surface">
                    Notificación CoDi enviada{telefono ? ` al celular ${telefono}` : ''}
                  </p>
                  <p className="text-[12px] text-on-surface-variant">
                    Ábrela en tu app bancaria y autoriza el pago con tu huella, rostro o NIP.
                  </p>
                </>
              )}
            </div>
          ) : (
            <p className="rounded-xl bg-surface-container p-3 text-[12px] font-semibold text-on-surface-variant">
              {USE_MOCKS
                ? 'Modo demostración: no se genera un QR real.'
                : 'El servidor no envió un código QR para este cobro.'}
            </p>
          )}

          <div className="flex w-full items-center justify-center gap-2 rounded-xl bg-secondary-container/20 px-3 py-1 text-[12px] font-semibold text-primary">
            <span aria-hidden="true" className="h-2.5 w-2.5 animate-ping rounded-full bg-primary" />
            <span>
              Esperando el pago
              {/* El reloj cambia cada segundo: no se anuncia a lectores de pantalla. */}
              <span aria-live="off">
                {segundos === null
                  ? ''
                  : segundos > 0
                    ? ` • vence en ${reloj(segundos)} (${formatHora(venceEn)})`
                    : ' • verificando vencimiento'}
              </span>
            </span>
          </div>
          {qrString && (
            <p className="text-[11px] leading-tight text-on-surface-variant">
              Escanéalo con la app de tu banco (CoDi).
            </p>
          )}
        </>
      )}

      {estado === 'pagado' && (
        <div className="w-full rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
          <div className="mb-2 inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-700 text-white shadow-sm">
            <Icon name="check_circle" className="text-[28px]" />
          </div>
          <h4 className="font-headline text-lg font-bold text-emerald-950">Pago confirmado</h4>
          <p className="mt-1 text-[12px] text-emerald-800">
            Folio {folio}: recibido {formatMxnExact(pagado)}
            {pagadoEn ? ` (${formatHora(pagadoEn)})` : ''}.
            {haySaldo ? ` Saldo pendiente: ${formatMxnExact(saldo)}.` : ' Pedido liquidado.'}
          </p>
        </div>
      )}

      {estado === 'revision' && (
        <div className="w-full rounded-2xl border border-amber-300 bg-amber-50 p-4">
          <Icon name="manage_search" className="text-[32px] text-amber-700" />
          <h4 className="font-headline text-lg font-bold text-amber-950">Pago en revisión</h4>
          <p className="mt-1 text-[12px] text-amber-900">
            Llegó un aviso de pago del folio {folio} que el atelier debe revisar. Abonado hasta ahora:{' '}
            {formatMxnExact(pagado)}.
          </p>
        </div>
      )}

      {(estado === 'vencido' || estado === 'sin_cobro') && (
        <div className="w-full rounded-2xl border border-surface-variant bg-surface-container-lowest p-4">
          <Icon
            name={estado === 'vencido' ? 'timer_off' : 'hourglass_empty'}
            className="text-[32px] text-on-surface-variant"
          />
          <h4 className="font-headline text-lg font-bold text-on-surface">
            {estado === 'vencido' ? 'El cobro venció' : 'Sin cobro vigente'}
          </h4>
          <p className="mt-1 text-[12px] text-on-surface-variant">
            {abonado ? `Abonado: ${formatMxnExact(pagado)}. ` : 'No se ha recibido el pago. '}
            Saldo pendiente: {formatMxnExact(saldo)}.
          </p>
        </div>
      )}

      {estado === 'cancelado' && (
        <div className="w-full rounded-2xl bg-error-container p-4 text-on-error-container">
          <Icon name="cancel" className="text-[32px]" />
          <h4 className="font-headline text-lg font-bold">Pedido cancelado</h4>
          <p className="mt-1 text-[12px]">El folio {folio} ya no admite pagos.</p>
        </div>
      )}

      {children}
    </div>
  )
}
