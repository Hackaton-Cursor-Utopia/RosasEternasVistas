import { useEffect, useId, useRef, useState } from 'react'
import { Icon } from '../ui/Icon'
import { Modal } from '../ui/Modal'
import { CobroPanel } from '../orders/CobroPanel'
import { CancelarVenta } from './CancelarVenta'
import { RevisionPagos } from './RevisionPagos'
import { consultarVenta } from '../../api/sales'
import { solicitarCobroPushCodi, solicitarQrCobroCodi } from '../../api/payments'
import { mensajeError, pushPudoLlegar, segundosDeEspera } from '../../api/client'
import { useEspera } from '../../hooks/useEspera'
import { USE_MOCKS } from '../../lib/env'
import { marcarCobroAbierto } from '../../lib/cobroActivo'
import { estadoCobroVenta } from '../../lib/estadoCobro'
import { vibrar } from '../../lib/sonido'
import { simularPagoDemo } from '../../mocks/ventas.mock'
import { useConsulta } from '../../hooks/useConsulta'

type CobroVentaModalProps = {
  ventaId: number
  /** Cobro a mostrar; sin él se muestra el último de la venta. */
  cobroId?: number | null
  onClose: () => void
  onNuevaVenta?: () => void
  /** Se llama una vez cuando el servidor confirma la venta liquidada y sin avance en taller. */
  onLiquidada?: () => void
}

const BOTON =
  'flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-[13px] font-bold active:scale-[0.98] transition-all disabled:opacity-60'

/** Pantalla de cobro del vendedor: QR grande y estado consultado cada 2.5 s. */
export function CobroVentaModal({
  ventaId,
  cobroId,
  onClose,
  onNuevaVenta,
  onLiquidada,
}: CobroVentaModalProps) {
  const [elegido, setElegido] = useState<number | null>(cobroId ?? null)
  const [ocupado, setOcupado] = useState(false)
  const [errorAccion, setErrorAccion] = useState<string | null>(null)
  const [aviso, setAviso] = useState<{ texto: string; duda: boolean } | null>(null)
  const titulo = useId()
  const espera = useEspera()
  const estadoPrevio = useRef<string | null>(null)
  const enCurso = useRef(false)
  const avisadaLiquidada = useRef(false)

  const { dato: venta, error, refrescar } = useConsulta(
    String(ventaId),
    () => consultarVenta(ventaId),
    (v) => (v.status === 'paid' || v.status === 'cancelled' ? null : 2500),
  )

  const cobro = venta
    ? (venta.payments.find((p) => p.id === elegido) ?? venta.payments.at(-1))
    : undefined
  const estado = venta ? estadoCobroVenta(venta, cobro) : null

  useEffect(() => marcarCobroAbierto(), [])

  // Al confirmarse el pago: vibración y listas actualizadas. El sonido lo da la alerta.
  useEffect(() => {
    if (estado === 'pagado' && estadoPrevio.current && estadoPrevio.current !== 'pagado') {
      vibrar()
      window.dispatchEvent(new Event('pedidos-updated'))
    }
    estadoPrevio.current = estado
  }, [estado])

  const liquidadaSinAvance = estado === 'pagado' && venta?.status === 'paid' && venta.order_status === 'Pendiente'
  useEffect(() => {
    if (!liquidadaSinAvance || avisadaLiquidada.current) return
    avisadaLiquidada.current = true
    onLiquidada?.()
  }, [liquidadaSinAvance, onLiquidada])

  const cobrar = async (metodo: 'qr' | 'push') => {
    if (!venta || enCurso.current) return
    enCurso.current = true
    setOcupado(true)
    setErrorAccion(null)
    setAviso(null)
    try {
      // El servidor decide el monto (anticipo o saldo).
      const res =
        metodo === 'qr'
          ? await solicitarQrCobroCodi(venta.folio)
          : await solicitarCobroPushCodi(venta.folio, venta.customer.phone ?? '')
      setElegido(res.paymentId)
      if (metodo === 'push') {
        setAviso({
          texto: 'Solicitud aceptada. Si se había enviado una hace menos de un minuto, es la misma.',
          duda: false,
        })
      }
      refrescar()
    } catch (err) {
      if (metodo === 'push') espera.iniciar(segundosDeEspera(err))
      if (pushPudoLlegar(err)) {
        setAviso({
          texto: 'La notificación puede haber llegado: pide al cliente que revise su celular antes de reenviar.',
          duda: true,
        })
        refrescar()
      } else {
        setErrorAccion(mensajeError(err, 'No se pudo generar el cobro.'))
      }
    } finally {
      enCurso.current = false
      setOcupado(false)
    }
  }

  const abierta = venta && estado !== 'pagado' && estado !== 'cancelado'
  // Qué se está cobrando: lo dice el cobro; sin cobro, la modalidad y lo ya pagado.
  const concepto =
    cobro?.kind === 'deposit'
      ? 'Anticipo'
      : cobro?.kind === 'balance'
        ? 'Saldo'
        : cobro?.kind === 'full'
          ? 'Pago total'
          : !venta
            ? 'Cobro'
            : Number(venta.amount_paid) > 0
              ? 'Saldo'
              : venta.payment_plan === 'deposit'
                ? 'Anticipo'
                : 'Pago total'

  return (
    <Modal
      onClose={onClose}
      labelledBy={titulo}
      className="items-start justify-center overflow-y-auto p-1 backdrop:bg-inverse-surface/70 backdrop:backdrop-blur-sm min-[360px]:p-3 sm:p-4"
    >
      <div className="my-auto flex w-full max-w-md flex-col gap-4 rounded-3xl bg-surface-container-lowest p-2 shadow-2xl ring-1 ring-surface-variant/80 min-[360px]:p-4">
        <div className="flex items-center justify-between border-b border-surface-variant/40 pb-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
              {concepto} • CoDi
            </span>
            <h1 id={titulo} className="font-headline text-lg font-bold text-on-surface">Dulce Eternidad</h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar pantalla de cobro"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-container text-on-surface-variant hover:bg-surface-variant active:scale-95"
          >
            <Icon name="close" className="text-[20px]" />
          </button>
        </div>

        {(errorAccion || error) && (
          <p role="alert" className="rounded-xl bg-error-container p-3 text-[12px] font-semibold text-on-error-container">
            {errorAccion ?? `${error} ${venta ? 'Reintentando...' : ''}`}
          </p>
        )}

        {aviso && abierta && (
          <p
            role={aviso.duda ? 'alert' : 'status'}
            className={`rounded-xl border p-3 text-[12px] font-semibold ${
              aviso.duda
                ? 'border-amber-300 bg-amber-50 text-amber-900'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            {aviso.texto}
          </p>
        )}

        {!venta || !estado ? (
          <p className="py-10 text-center text-[13px] text-on-surface-variant">Consultando la venta...</p>
        ) : (
          <CobroPanel
            estado={estado}
            folio={venta.folio}
            monto={cobro?.amount}
            total={venta.total}
            pagado={venta.amount_paid}
            saldo={venta.balance}
            qrString={cobro?.method === 'codi_qr' ? cobro.qr_string : null}
            esPush={cobro?.method === 'codi_push'}
            telefono={cobro?.push_phone_masked}
            venceEn={cobro?.expires_at}
            pagadoEn={cobro?.paid_at}
          >
            {venta.payment_status === 'revisar' && (
              <RevisionPagos
                // Se vuelve a consultar si llega otro pago por revisar.
                key={venta.payments.filter((p) => p.review_reason && !p.review_resolution).length}
                ventaId={venta.id}
                onResuelto={refrescar}
              />
            )}
            {cobro?.review_resolution === 'rejected' && abierta && estado !== 'revision' && (
              <p role="alert" className="w-full rounded-xl bg-error-container p-3 text-[12px] font-semibold text-on-error-container">
                Ese pago se rechazó y no cuenta para la venta. Genera un cobro nuevo.
              </p>
            )}
            {abierta && estado !== 'revision' && (
              <div className="flex w-full flex-col gap-2">
                {estado !== 'esperando' && (
                  <button type="button" disabled={ocupado} onClick={() => cobrar('qr')} className={`${BOTON} bg-primary text-on-primary shadow-md`}>
                    <Icon name={ocupado ? 'sync' : 'qr_code_2'} className={`text-[18px] ${ocupado ? 'animate-spin' : ''}`} />
                    Generar QR
                  </button>
                )}
                {venta.customer.phone && (
                  <button type="button" disabled={ocupado || espera.segundos > 0} onClick={() => cobrar('push')} className={`${BOTON} bg-surface-container-high text-on-surface`}>
                    <Icon name="send_to_mobile" className="text-[18px]" />
                    {espera.segundos > 0
                      ? `Espera ${espera.texto} para notificar`
                      : 'Enviar notificación al cliente'}
                  </button>
                )}
              </div>
            )}
            {/* También con anticipo cobrado: mientras no esté liquidada se puede cancelar. */}
            {venta.status !== 'cancelled' && venta.status !== 'paid' && (
              <CancelarVenta ventaId={venta.id} folio={venta.folio} onCancelada={refrescar} />
            )}
            {USE_MOCKS && abierta && (
              <button
                type="button"
                onClick={() => {
                  simularPagoDemo(venta.folio)
                  refrescar()
                }}
                className="text-[11px] font-semibold text-primary hover:underline"
              >
                Simular pago (solo modo demostración)
              </button>
            )}
          </CobroPanel>
        )}

        <div className="flex gap-2 border-t border-surface-variant/40 pt-3">
          <button type="button" onClick={onClose} className={`${BOTON} bg-surface-container text-on-surface`}>
            Cerrar
          </button>
          {onNuevaVenta && (
            <button type="button" onClick={onNuevaVenta} className={`${BOTON} bg-tertiary text-on-tertiary`}>
              <Icon name="add_shopping_cart" className="text-[18px]" />
              Nueva venta
            </button>
          )}
        </div>
      </div>
    </Modal>
  )
}
