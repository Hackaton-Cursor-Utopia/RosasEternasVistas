import { useRef, useState } from 'react'
import { Icon } from '../ui/Icon'
import { consultarVenta, revisarPago } from '../../api/sales'
import { mensajeError } from '../../api/client'
import { formatMxnExact } from '../../lib/format'
import { useConsulta } from '../../hooks/useConsulta'

const MOTIVOS: Record<string, string> = {
  amount_mismatch: 'El monto recibido no coincide con el cobrado.',
  qr_paid_twice: 'El mismo QR se pagó dos veces.',
  exceeds_balance: 'El pago supera el saldo pendiente (posible pago doble).',
  paid_after_cancel: 'Se pagó después de cancelar la venta.',
  insufficient_stock: 'Se pagó, pero no había existencias suficientes.',
  printed_qr_inactive: 'Se pagó un QR impreso que ya estaba desactivado.',
}

type RevisionPagosProps = {
  ventaId: number
  onResuelto: () => void
}

/** Pagos que el vendedor debe aceptar o rechazar antes de volver a cobrar. */
export function RevisionPagos({ ventaId, onResuelto }: RevisionPagosProps) {
  const { dato: venta, error, refrescar } = useConsulta(
    `revision-${ventaId}`,
    () => consultarVenta(ventaId),
    () => null,
  )
  const [ocupado, setOcupado] = useState(false)
  const [errorAccion, setErrorAccion] = useState<string | null>(null)
  const enCurso = useRef(false)

  const resolver = async (cobroId: number, decision: 'accept' | 'reject', monto: string) => {
    if (enCurso.current) return
    const pregunta =
      decision === 'accept'
        ? `¿Confirmaste en tu banco que recibiste ${formatMxnExact(monto)}? El pago se abonará a la venta.`
        : `¿Rechazar el pago de ${formatMxnExact(monto)}? No se abonará: si lo recibiste, devuélvelo por fuera del sistema.`
    if (!window.confirm(pregunta)) return
    enCurso.current = true
    setOcupado(true)
    setErrorAccion(null)
    try {
      await revisarPago(cobroId, decision)
      refrescar()
      onResuelto()
    } catch (err) {
      setErrorAccion(mensajeError(err, 'No se pudo resolver la revisión.'))
      refrescar()
    } finally {
      enCurso.current = false
      setOcupado(false)
    }
  }

  const pendientes = (venta?.payments ?? []).filter((p) => p.review_reason && !p.review_resolution)

  return (
    <div className="w-full rounded-2xl border border-amber-300 bg-amber-50 p-3 text-left text-[12px] text-amber-950">
      <p className="flex items-center gap-1.5 font-bold">
        <Icon name="manage_search" className="text-[17px]" />
        Pago en revisión: no se puede cobrar de nuevo hasta resolverlo.
      </p>
      {(errorAccion || error) && (
        <p role="alert" className="mt-2 rounded-lg bg-error-container p-2 font-semibold text-on-error-container">
          {errorAccion ?? error}{' '}
          <button type="button" onClick={refrescar} className="underline">
            Reintentar
          </button>
        </p>
      )}
      {!venta && !error && <p className="mt-2">Consultando los pagos...</p>}
      {pendientes.map((pago) => {
        const monto = pago.amount_received ?? pago.amount
        return (
          <div key={pago.id} className="mt-2 rounded-xl bg-white/80 p-3">
            <p className="font-headline text-base font-bold">{formatMxnExact(monto)}</p>
            <p>{MOTIVOS[pago.review_reason ?? ''] ?? pago.review_reason}</p>
            <div className="mt-2 flex gap-2">
              {venta?.status !== 'cancelled' && (
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => resolver(pago.id, 'accept', monto)}
                  className="flex-1 rounded-lg bg-emerald-700 px-3 py-2 font-bold text-white disabled:opacity-60"
                >
                  Aceptar
                </button>
              )}
              <button
                type="button"
                disabled={ocupado}
                onClick={() => resolver(pago.id, 'reject', monto)}
                className="flex-1 rounded-lg bg-surface-container-high px-3 py-2 font-bold text-on-surface disabled:opacity-60"
              >
                Rechazar
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
