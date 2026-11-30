import { useRef, useState } from 'react'
import { cancelarVenta } from '../../api/sales'
import { mensajeError } from '../../api/client'

type CancelarVentaProps = {
  ventaId: number
  folio: string
  onCancelada: () => void
}

/** Cancela la venta (y sus cobros pendientes). Pide motivo como confirmación. */
export function CancelarVenta({ ventaId, folio, onCancelada }: CancelarVentaProps) {
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const enCurso = useRef(false)

  const cancelar = async () => {
    if (enCurso.current) return
    const motivo = window.prompt(
      `Vas a CANCELAR la venta ${folio}. Los pagos ya recibidos se conservan y se devuelven por fuera del sistema; un QR ya mostrado todavía podría pagarse y quedaría en revisión.\n\nEscribe el motivo:`,
    )
    if (motivo === null) return
    if (!motivo.trim()) {
      setError('Escribe el motivo para cancelar.')
      return
    }
    enCurso.current = true
    setOcupado(true)
    setError(null)
    try {
      await cancelarVenta(ventaId, motivo.trim().slice(0, 500))
      onCancelada()
    } catch (err) {
      setError(mensajeError(err, 'No se pudo cancelar la venta.'))
    } finally {
      enCurso.current = false
      setOcupado(false)
    }
  }

  return (
    <div className="flex w-full flex-col items-center gap-1">
      {error && (
        <p role="alert" className="w-full rounded-xl bg-error-container p-2 text-[12px] font-semibold text-on-error-container">
          {error}
        </p>
      )}
      <button
        type="button"
        disabled={ocupado}
        onClick={cancelar}
        className="min-h-10 rounded-xl px-4 py-2 text-[12px] font-bold text-error underline disabled:opacity-60"
      >
        {ocupado ? 'Cancelando...' : 'Cancelar venta'}
      </button>
    </div>
  )
}
