import { useEffect, useId, useRef, useState } from 'react'
import { Icon } from '../ui/Icon'
import { Modal } from '../ui/Modal'
import { Cargando, ErrorBloque } from '../ui/Estados'
import { CobroPanel } from '../orders/CobroPanel'
import { CancelarVenta } from './CancelarVenta'
import { RevisionPagos } from './RevisionPagos'
import { cancelarVenta, consultarVenta, crearCobro, datosParaImprimirQr, type DatosImpresionQr, type NuevoCobro } from '../../api/sales'
import { useClaveIntento } from '../../lib/idempotencia'
import { QrParaImprimir } from './QrParaImprimir'
import { mensajeError, pushPudoLlegar, segundosDeEspera } from '../../api/client'
import { useEspera } from '../../hooks/useEspera'
import { USE_MOCKS } from '../../lib/env'
import { marcarCobroAbierto } from '../../lib/cobroActivo'
import { estadoCobroVenta } from '../../lib/estadoCobro'
import { activarSonido, sonarAlerta, sonidoDisponible, useSonidoListo, vibrar } from '../../lib/sonido'
import { simularPagoDemo } from '../../mocks/ventas.mock'
import { useConsulta } from '../../hooks/useConsulta'
import type { Venta } from '../../types/models'

type CobroVentaModalProps = {
  ventaId: number
  /** Cobro a mostrar; sin él se muestra el último de la venta. */
  cobroId?: number | null
  onClose: () => void
  onNuevaVenta?: () => void
  /**
   * Venta nueva del panel: al cerrar (o vencer el cobro) sin que se haya pagado nada,
   * se cancela en silencio. No usar para cobrar el saldo de un pedido existente.
   */
  cancelarSiNoSePaga?: boolean
  /** Avisa de cada estado conocido de la venta (incluida la cancelación silenciosa). */
  onVentaActualizada?: (venta: Venta) => void
}

/** Sin nada pagado ni en revisión: la venta no debe quedar registrada. */
const sinPagoAlguno = (v: Venta) =>
  v.status === 'pending' && Number(v.amount_paid) === 0 && v.payment_status !== 'revisar' && !v.payments.some((p) => p.status === 'paid')

const BOTON =
  'flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-[13px] font-bold active:scale-[0.98] transition-all disabled:opacity-60'

/** Pantalla de cobro del vendedor: QR grande y estado consultado cada 2.5 s. */
export function CobroVentaModal({
  ventaId,
  cobroId,
  onClose,
  onNuevaVenta,
  cancelarSiNoSePaga = false,
  onVentaActualizada,
}: CobroVentaModalProps) {
  const [elegido, setElegido] = useState<number | null>(cobroId ?? null)
  const [ocupado, setOcupado] = useState(false)
  const [errorAccion, setErrorAccion] = useState<string | null>(null)
  const [aviso, setAviso] = useState<{ texto: string; duda: boolean } | null>(null)
  const titulo = useId()
  const espera = useEspera()
  const estadoPrevio = useRef<string | null>(null)
  const enCurso = useRef(false)
  const intento = useClaveIntento()
  const [impresion, setImpresion] = useState<DatosImpresionQr | null>(null)
  const [preparando, setPreparando] = useState(false)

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

  const avisar = useRef(onVentaActualizada)
  useEffect(() => {
    avisar.current = onVentaActualizada
  })
  useEffect(() => {
    if (venta) avisar.current?.(venta)
  }, [venta])

  // Cancela en silencio si no se pagó nada. Devuelve true si la venta quedó cancelada.
  const cancelando = useRef(false)
  const cancelarSinPago = async (): Promise<boolean> => {
    if (!cancelarSiNoSePaga || cancelando.current) return false
    cancelando.current = true
    try {
      // Se consulta de nuevo: el pago pudo llegar justo antes de cerrar.
      const actual = await consultarVenta(ventaId).catch(() => venta ?? null)
      if (!actual || !sinPagoAlguno(actual)) {
        cancelando.current = false
        return false
      }
      await cancelarVenta(ventaId, 'Cobro no completado: se cerró sin pagar').catch(() => undefined)
      avisar.current?.({ ...actual, status: 'cancelled' })
      return true
    } finally {
      cancelando.current = false
    }
  }

  const cerrar = async () => {
    await cancelarSinPago()
    onClose()
  }
  const nuevaVenta = async () => {
    await cancelarSinPago()
    onNuevaVenta?.()
  }

  // El cobro venció sin pagarse: la venta no se queda registrada.
  useEffect(() => {
    if (estado === 'vencido' && cancelarSiNoSePaga && venta && sinPagoAlguno(venta)) void cerrar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado])

  const sonidoListo = useSonidoListo()

  // Al confirmarse el pago (siempre por el servidor): sonido, vibración y listas actualizadas.
  // La clave por venta evita que la alerta global repita el sonido; si el audio está
  // bloqueado, no suena y la alerta global lo reintenta al desbloquearse.
  useEffect(() => {
    if (estado === 'pagado' && estadoPrevio.current && estadoPrevio.current !== 'pagado') {
      sonarAlerta(`venta-${ventaId}`)
      vibrar()
      window.dispatchEvent(new Event('pedidos-updated'))
    }
    estadoPrevio.current = estado
  }, [estado, ventaId])

  const cobrar = async (metodo: 'qr' | 'push') => {
    if (!venta || enCurso.current) return
    enCurso.current = true
    setOcupado(true)
    setErrorAccion(null)
    setAviso(null)
    try {
      // Sin monto, el servidor cobra lo que falta (anticipo o saldo).
      const hayVigente = cobro?.status === 'pending' && cobro.method === (metodo === 'qr' ? 'codi_qr' : 'codi_push')
      const cuerpo: NuevoCobro =
        metodo === 'qr'
          ? { method: 'qr', force_new: hayVigente || undefined }
          : { method: 'push', phone: venta.customer.phone ?? undefined, force_new: hayVigente || undefined }
      const res = await crearCobro(venta.id, cuerpo, intento.obtener([venta.id, cuerpo]))
      intento.soltar()
      setElegido(res.payment.id)
      if (metodo === 'push') {
        setAviso({
          texto: 'Notificación enviada al celular del cliente.',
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

  // El servidor entrega el QR vigente y los datos del ticket: se imprime exactamente eso.
  const prepararImpresion = async (cobroId: number) => {
    setPreparando(true)
    setErrorAccion(null)
    try {
      setImpresion(await datosParaImprimirQr(cobroId))
    } catch (err) {
      setErrorAccion(mensajeError(err, 'No se pudo preparar el QR para imprimir.'))
    } finally {
      setPreparando(false)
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
      onClose={() => void cerrar()}
      labelledBy={titulo}
      className="items-center justify-center p-2 backdrop:bg-inverse-surface/70 backdrop:backdrop-blur-sm sm:p-4"
    >
      {/* Encabezado y botones fijos; solo el cuerpo se desplaza si la pantalla es muy baja. */}
      <div className="flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-3xl bg-surface-container-lowest shadow-2xl ring-1 ring-surface-variant/80">
        <div className="flex shrink-0 items-center justify-between border-b border-surface-variant/40 px-4 py-1.5">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
              {concepto} • CoDi
            </span>
            <h1 id={titulo} className="font-headline text-base font-bold leading-tight text-on-surface">Dulce Eternidad</h1>
          </div>
          <button
            type="button"
            onClick={() => void cerrar()}
            aria-label="Cerrar pantalla de cobro"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-container text-on-surface-variant hover:bg-surface-variant active:scale-95"
          >
            <Icon name="close" className="text-[20px]" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain px-4 py-1.5">

        {errorAccion && (
          <p role="alert" className="rounded-xl bg-error-container p-3 text-[12px] font-semibold text-on-error-container">
            {errorAccion}
          </p>
        )}
        {/* Sin la venta no hay nada que mostrar: Reintentar. Con la venta ya cargada, el servidor se vuelve a consultar solo. */}
        {error && !venta && <ErrorBloque mensaje={error} onReintentar={refrescar} />}
        {error && venta && !errorAccion && (
          <p role="alert" className="rounded-xl bg-error-container p-3 text-[12px] font-semibold text-on-error-container">
            {error} Reintentando...
          </p>
        )}

        {/* Con el audio bloqueado no sonará al confirmarse el pago: se dice y se puede activar aquí. */}
        {!sonidoListo && sonidoDisponible() && venta && estado !== 'cancelado' && (
          <button
            type="button"
            onClick={() => void activarSonido()}
            className="flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-amber-100 px-3 text-[12px] font-bold text-amber-950 ring-1 ring-amber-400/60 active:scale-[0.98]"
          >
            <Icon name="volume_off" className="text-[16px]" />
            Sonido apagado: toca para que suene al pagar
          </button>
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
          error ? null : <Cargando texto="Consultando la venta..." />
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
            {estado === 'esperando' && cobro?.method === 'codi_qr' && cobro.qr_string && (
              <button type="button" disabled={preparando} onClick={() => prepararImpresion(cobro.id)} className={`${BOTON} !min-h-10 !py-1.5 bg-surface-container-high text-on-surface`}>
                <Icon name={preparando ? 'sync' : 'print'} className={`text-[18px] ${preparando ? 'animate-spin' : ''}`} />
                Imprimir QR
              </button>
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

        </div>

        <div className="flex shrink-0 gap-2 border-t border-surface-variant/40 px-4 py-2">
          <button type="button" onClick={() => void cerrar()} className={`${BOTON} bg-surface-container text-on-surface`}>
            Cerrar
          </button>
          {onNuevaVenta && (
            <button type="button" onClick={() => void nuevaVenta()} className={`${BOTON} bg-tertiary text-on-tertiary`}>
              <Icon name="add_shopping_cart" className="text-[18px]" />
              Nueva venta
            </button>
          )}
        </div>
      </div>
      {impresion && (
        <QrParaImprimir
          qrString={impresion.qr_string}
          nombre={impresion.items.length > 0 ? impresion.items.map((i) => (i.qty > 1 ? `${i.name} x${i.qty}` : i.name)).join(', ') : `Pedido ${impresion.folio}`}
          monto={impresion.amount}
          nota={`Folio ${impresion.folio}`}
          alTerminar={() => setImpresion(null)}
        />
      )}
    </Modal>
  )
}
