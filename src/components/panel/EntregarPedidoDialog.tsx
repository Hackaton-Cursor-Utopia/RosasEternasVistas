import { useId, useState } from 'react'
import { Icon } from '../ui/Icon'
import { Modal } from '../ui/Modal'
import { formatMxn } from '../../lib/format'
import { mensajeError } from '../../api/client'
import type { PedidoGuardado } from '../../lib/ordersStorage'
import type { CobroSaldoAuto, OpcionesEstado } from '../../api/orders'

interface Props {
  pedido: PedidoGuardado
  /** Marca el pedido como entregado; si el servidor lo rechaza, lanza el error. */
  onConfirmar: (opciones: OpcionesEstado) => Promise<CobroSaldoAuto | null>
  onCerrar: () => void
}

const CAMPO = 'min-h-11 w-full rounded-xl bg-surface-container-low px-3 text-base md:text-[14px] ring-1 ring-surface-variant/70'

/** Confirma la entrega: pide el código de 4 dígitos del cliente en los pedidos de la tienda. */
export function EntregarPedidoDialog({ pedido, onConfirmar, onCerrar }: Props) {
  const titulo = useId()
  const campoId = useId()
  const [sinCodigo, setSinCodigo] = useState(false)
  const [codigo, setCodigo] = useState('')
  const [motivo, setMotivo] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resultado, setResultado] = useState<{ cobro: CobroSaldoAuto | null } | null>(null)

  const pideCodigo = pedido.requiereCodigoEntrega === true
  // Pedido con anticipo (tienda o panel): al entregarlo el servidor manda el cobro CoDi del resto.
  const cobraSaldo = Boolean(pedido.clienteTelefono) && pedido.saldoRestante > 0 && (pedido.montoPagado ?? pedido.pagadoHoy) > 0
  const motivoLimpio = motivo.trim()
  const listo = !pideCodigo || (sinCodigo ? motivoLimpio.length >= 5 && motivoLimpio.length <= 300 : /^[0-9]{4}$/.test(codigo))

  const confirmar = async () => {
    if (enviando || !listo) return
    setEnviando(true)
    setError(null)
    try {
      const opciones: OpcionesEstado = !pideCodigo ? {} : sinCodigo ? { sinCodigoMotivo: motivoLimpio } : { codigoEntrega: codigo }
      setResultado({ cobro: await onConfirmar(opciones) })
    } catch (err) {
      setError(mensajeError(err, 'No se pudo marcar como entregado.'))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Modal onClose={onCerrar} labelledBy={titulo} className="items-center justify-center p-3 backdrop:bg-black/60 backdrop:backdrop-blur-sm">
      <div className="flex max-h-full w-full max-w-sm flex-col gap-3 overflow-y-auto rounded-3xl bg-surface-container-lowest p-5 shadow-2xl ring-1 ring-surface-variant/60">
        <div className="flex items-center gap-2">
          <Icon name="task_alt" className="text-[22px] text-emerald-700" />
          <h2 id={titulo} className="font-headline text-lg font-bold">
            {resultado ? 'Pedido entregado' : `Entregar ${pedido.folio}`}
          </h2>
        </div>

        {resultado ? (
          <>
            <p role="status" className="text-[13px] text-on-surface">Listo, el pedido quedó como entregado.</p>
            {resultado.cobro && (
              <p role={resultado.cobro.enviado ? 'status' : 'alert'} className={`rounded-xl p-3 text-[12px] font-semibold ${resultado.cobro.enviado ? 'bg-emerald-50 text-emerald-900' : 'bg-error-container text-on-error-container'}`}>
                {resultado.cobro.mensaje}
              </p>
            )}
            <button type="button" onClick={onCerrar} className="flex min-h-12 items-center justify-center rounded-xl bg-primary px-4 text-[13px] font-bold text-on-primary">Listo</button>
          </>
        ) : (
          <>
            {pideCodigo ? (
              sinCodigo ? (
                <div>
                  <label htmlFor={campoId} className="text-[12px] font-bold text-on-surface">¿Por qué se entrega sin código?</label>
                  <textarea id={campoId} rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={300} placeholder="Ej. El cliente no encontró el mensaje con su código." className={`${CAMPO} py-2`} />
                  <p className="mt-1 text-[11px] text-on-surface-variant">Mínimo 5 caracteres. Queda guardado en el pedido.</p>
                </div>
              ) : (
                <div>
                  <label htmlFor={campoId} className="text-[12px] font-bold text-on-surface">Código de entrega del cliente (4 dígitos)</label>
                  <input
                    id={campoId}
                    value={codigo}
                    onChange={(e) => setCodigo(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    onKeyDown={(e) => e.key === 'Enter' && void confirmar()}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={4}
                    placeholder="0000"
                    className={`${CAMPO} text-center font-mono text-xl tracking-[0.5em]`}
                  />
                  <p className="mt-1 text-[11px] text-on-surface-variant">El cliente lo recibió al hacer su pedido.</p>
                </div>
              )
            ) : (
              <p className="text-[13px] text-on-surface">¿Marcar este pedido como entregado? Ya no se podrá cambiar.</p>
            )}

            {cobraSaldo && (
              <p className="rounded-xl bg-amber-50 p-3 text-[12px] font-semibold text-amber-900">
                Al marcarlo como entregado se enviará una notificación de cobro CoDi por {formatMxn(pedido.saldoRestante)} al celular {pedido.clienteTelefono}.
              </p>
            )}
            {error && <p role="alert" className="rounded-xl bg-error-container p-3 text-[12px] font-semibold text-on-error-container">{error}</p>}

            {pideCodigo && (
              <button type="button" onClick={() => { setSinCodigo(!sinCodigo); setError(null) }} className="min-h-11 self-start text-[12px] font-bold text-primary underline">
                {sinCodigo ? 'Tengo el código del cliente' : 'El cliente no tiene su código'}
              </button>
            )}

            <div className="flex gap-2">
              <button type="button" onClick={onCerrar} disabled={enviando} className="min-h-12 flex-1 rounded-xl bg-surface-container px-4 text-[13px] font-bold text-on-surface disabled:opacity-60">Cancelar</button>
              <button type="button" onClick={() => void confirmar()} disabled={!listo || enviando} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-[13px] font-bold text-white disabled:opacity-60">
                <Icon name={enviando ? 'sync' : 'task_alt'} className={`text-[18px] ${enviando ? 'animate-spin' : ''}`} />
                Entregar
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}
