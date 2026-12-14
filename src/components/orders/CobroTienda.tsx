import { useRef, useState } from 'react'
import { MarcaPeyCodi } from '../ui/MarcaPeyCodi'
import { Icon } from '../ui/Icon'
import { CobroPanel } from './CobroPanel'
import { solicitarCobroPushCodi } from '../../api/payments'
import { reintentarPagoTienda, type MetodoTienda } from '../../api/shop'
import { mensajeError, pushPudoLlegar, segundosDeEspera } from '../../api/client'
import { useEspera } from '../../hooks/useEspera'
import { USE_MOCKS } from '../../lib/env'
import { estadoPedidoTienda } from '../../lib/estadoCobro'
import { simularPagoDemo } from '../../mocks/ventas.mock'
import type { PedidoTienda } from '../../types/models'

type CobroTiendaProps = {
  token: string
  pedido: PedidoTienda
  /** Teléfono del pedido (10 dígitos), si este dispositivo lo conoce. */
  telefono?: string
  refrescar: () => void
}

const BOTON =
  'flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-[13px] font-bold active:scale-[0.98] transition-all disabled:opacity-60'

/** Cobro de un pedido de la tienda: QR o notificación, con reintentos. */
export function CobroTienda({ token, pedido, telefono, refrescar }: CobroTiendaProps) {
  const [ocupado, setOcupado] = useState<MetodoTienda | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [duda, setDuda] = useState<string | null>(null)
  const espera = useEspera()
  const enCurso = useRef(false)

  const estado = estadoPedidoTienda(pedido)
  const cobro = pedido.payment
  const pendiente = estado === 'esperando'
  const puedeCobrar = estado === 'vencido' || estado === 'sin_cobro'

  const pedir = async (metodo: MetodoTienda) => {
    if (enCurso.current) return
    enCurso.current = true
    setOcupado(metodo)
    setError(null)
    setAviso(null)
    setDuda(null)
    try {
      if (pendiente && metodo === 'push' && telefono) {
        // Con un cobro vigente solo se puede cambiar o reenviar con el teléfono del pedido.
        await solicitarCobroPushCodi(pedido.folio, telefono)
        setAviso('Solicitud aceptada. Si ya habías pedido una hace menos de un minuto, es la misma.')
      } else {
        await reintentarPagoTienda(token, metodo)
      }
      refrescar()
    } catch (err) {
      if (metodo === 'push') espera.iniciar(segundosDeEspera(err))
      if (pushPudoLlegar(err)) {
        setDuda(
          'La notificación puede haber llegado: revisa tu celular antes de reenviar. Si la pagas, se registra en tu pedido.',
        )
        refrescar()
      } else {
        setError(mensajeError(err, 'No se pudo generar el cobro.'))
      }
    } finally {
      enCurso.current = false
      setOcupado(null)
    }
  }

  return (
    <CobroPanel
      estado={estado}
      folio={pedido.folio}
      monto={cobro?.amount}
      total={pedido.total}
      pagado={pedido.amount_paid}
      saldo={pedido.balance}
      qrString={cobro?.method === 'codi_qr' ? cobro.qr_string : null}
      esPush={cobro?.method === 'codi_push'}
      telefono={cobro?.push_phone_masked}
      venceEn={cobro?.expires_at}
    >
      {error && (
        <p role="alert" className="w-full rounded-xl bg-error-container p-3 text-[12px] font-semibold text-on-error-container">
          {error}
        </p>
      )}
      {duda && estado !== 'pagado' && (
        <p role="alert" className="w-full rounded-xl border border-amber-300 bg-amber-50 p-3 text-[12px] font-semibold text-amber-900">
          {duda}
        </p>
      )}
      {aviso && pendiente && (
        <p className="w-full rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-[11px] font-semibold text-emerald-800">
          {aviso}
        </p>
      )}

      {puedeCobrar && (
        <div className="flex w-full flex-col gap-2">
          <button type="button" disabled={ocupado !== null} onClick={() => pedir('qr')} className={`${BOTON} bg-primary text-on-primary shadow-md`}>
            <Icon name={ocupado === 'qr' ? 'sync' : 'qr_code_2'} className={`text-[18px] ${ocupado === 'qr' ? 'animate-spin' : ''}`} />
            Generar QR CoDi
          </button>
          <button type="button" disabled={ocupado !== null || espera.segundos > 0} onClick={() => pedir('push')} className={`${BOTON} bg-surface-container-high text-on-surface`}>
            <Icon name={ocupado === 'push' ? 'sync' : 'send_to_mobile'} className={`text-[18px] ${ocupado === 'push' ? 'animate-spin' : ''}`} />
            {espera.segundos > 0 ? `Espera ${espera.texto} para enviar al celular` : 'Enviar cobro a mi celular'}
          </button>
        </div>
      )}

      {pendiente && telefono && (
        <button type="button" disabled={ocupado !== null || espera.segundos > 0} onClick={() => pedir('push')} className={`${BOTON} bg-surface-container-high text-on-surface`}>
          <Icon name={ocupado ? 'sync' : 'send_to_mobile'} className={`text-[17px] ${ocupado ? 'animate-spin' : ''}`} />
          {espera.segundos > 0
            ? `Espera ${espera.texto} para reenviar`
            : cobro?.method === 'codi_push'
              ? '¿No te llegó? Reenviar a mi celular'
              : 'Mejor enviar el cobro a mi celular'}
        </button>
      )}

      {USE_MOCKS && estado !== 'pagado' && (
        <button
          type="button"
          onClick={() => {
            simularPagoDemo(pedido.folio)
            refrescar()
          }}
          className="text-[11px] font-semibold text-primary hover:underline"
        >
          Simular pago (solo modo demostración)
        </button>
      )}

      <MarcaPeyCodi className="mt-1" />
    </CobroPanel>
  )
}
