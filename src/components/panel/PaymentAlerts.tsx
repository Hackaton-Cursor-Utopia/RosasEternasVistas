import { useEffect, useRef, useState } from 'react'
import { Icon } from '../ui/Icon'
import { listarAlertas, reconocerAlertas, type Alerta } from '../../api/alerts'
import { mensajeError } from '../../api/client'
import { alCambiarCobros, hayCobroAbierto } from '../../lib/cobroActivo'
import { activarSonido, enIphone, sonarAlerta, sonidoDisponible, sonidoYaActivado, useSonidoListo, vibrar } from '../../lib/sonido'
import { useConsulta } from '../../hooks/useConsulta'

const CLAVE_SONADAS = 'de-alertas-sonadas'

function sonadas(): Set<number> {
  try {
    return new Set(JSON.parse(sessionStorage.getItem(CLAVE_SONADAS) ?? '[]') as number[])
  } catch {
    return new Set()
  }
}

/**
 * Aviso global "Recibiste $X". Consulta `/api/alerts` cada 3 s con una pantalla
 * de cobro abierta y cada 15 s en el resto; suena una vez por alerta y la
 * reconoce al cerrarla.
 */
export function PaymentAlerts() {
  const sonidoListo = useSonidoListo()
  const [fallaActivar, setFallaActivar] = useState(false)
  const [cerradas, setCerradas] = useState<number[]>([])
  const [errorAck, setErrorAck] = useState<string | null>(null)
  const yaSonadas = useRef<Set<number>>(sonadas())
  const yaAvisadas = useRef<Set<number>>(new Set())

  const { dato, error, refrescar } = useConsulta('alertas', listarAlertas, () =>
    hayCobroAbierto() ? 3000 : 15000,
  )

  // Al abrir o cerrar un cobro se consulta de inmediato con el nuevo ritmo.
  useEffect(() => alCambiarCobros(refrescar), [refrescar])

  const pendientes = (dato ?? []).filter((a) => !cerradas.includes(a.id))

  // Aviso visual y vibración al llegar; refresca las listas del panel.
  useEffect(() => {
    const nuevas = (dato ?? []).filter((a) => !yaAvisadas.current.has(a.id))
    if (nuevas.length === 0) return
    nuevas.forEach((a) => yaAvisadas.current.add(a.id))
    if (nuevas.some((a) => !yaSonadas.current.has(a.id))) vibrar()
    window.dispatchEvent(new Event('pedidos-updated'))
  }, [dato])

  // Una alerta solo se marca como sonada si el sonido realmente salió; con el audio
  // bloqueado queda pendiente y suena en cuanto el primer toque lo desbloquea.
  useEffect(() => {
    if (!sonidoListo) return
    const porSonar = (dato ?? []).filter((a) => !yaSonadas.current.has(a.id))
    if (porSonar.length === 0) return
    // La pantalla de cobro ya pudo sonar para esta venta: sonarAlerta no lo repite.
    const sono = sonarAlerta(porSonar[0].sale_id ? `venta-${porSonar[0].sale_id}` : undefined)
    if (!sono) return
    porSonar.forEach((a) => yaSonadas.current.add(a.id))
    try {
      sessionStorage.setItem(CLAVE_SONADAS, JSON.stringify([...yaSonadas.current]))
    } catch {
      // Sin almacenamiento solo podría repetirse el sonido al recargar.
    }
  }, [dato, sonidoListo])

  const cerrar = async (alertas: Alerta[]) => {
    const ids = alertas.map((a) => a.id)
    setCerradas((previas) => [...previas, ...ids])
    setErrorAck(null)
    try {
      await reconocerAlertas(ids)
    } catch (err) {
      setCerradas((previas) => previas.filter((id) => !ids.includes(id)))
      setErrorAck(mensajeError(err, 'No se pudo cerrar el aviso.'))
    }
  }

  return (
    <>
      {/* Si no se pueden consultar, el equipo no se enterará de los pagos: se dice con claridad y se reintenta solo. */}
      {error && (
        <div role="status" className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-error-container px-4 py-2 text-center text-[12px] font-semibold text-on-error-container">
          <span>No se están consultando los avisos de pago: mientras tanto no sonará la alerta cuando te paguen. Se reintenta solo.</span>
          <button type="button" onClick={refrescar} className="min-h-10 rounded-lg bg-white/70 px-3 text-[12px] font-bold">
            Reintentar ahora
          </button>
        </div>
      )}

      {!sonidoListo && sonidoDisponible() && (
        // En el flujo, bajo el encabezado: no flota sobre el contenido ni tapa totales.
        <div className="mx-auto flex w-full max-w-6xl px-4 pt-3 md:px-8">
          <div
            role="status"
            className={`flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-2 ${
              pendientes.length > 0 || fallaActivar ? 'bg-amber-100 text-amber-950 ring-1 ring-amber-400/60' : 'bg-surface-container-low text-on-surface-variant'
            }`}
          >
            <p className="text-[12px] leading-snug">
              {fallaActivar
                ? `El navegador sigue bloqueando el sonido.${enIphone() ? ' En iPhone revisa que el interruptor de silencio esté apagado y el volumen subido.' : ' Revisa los permisos de sonido del sitio.'}`
                : sonidoYaActivado()
                  ? 'El navegador pausó el sonido de avisos. Toca para reactivarlo.'
                  : 'El sonido avisa cuando te pagan. Toca cualquier parte del panel o este botón para activarlo.'}
            </p>
            <button
              type="button"
              onClick={async () => setFallaActivar(!(await activarSonido()))}
              className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-inverse-surface px-4 text-[12px] font-bold text-surface active:scale-95"
            >
              <Icon name="volume_up" className="text-[17px]" />
              Activar sonido
            </button>
          </div>
        </div>
      )}

      {pendientes.length > 0 && (
        <div className="fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-[90] mx-auto flex max-w-md flex-col gap-2" role="alert">
          {pendientes.slice(0, 3).map((alerta) => {
            const recibido = alerta.kind === 'payment_received'
            return (
              <div
                key={alerta.id}
                className={`flex items-start gap-3 rounded-2xl p-4 shadow-2xl ring-1 animate-fade-in ${
                  recibido
                    ? 'bg-emerald-50 text-emerald-950 ring-emerald-500/50'
                    : 'bg-amber-50 text-amber-950 ring-amber-400/60'
                }`}
              >
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white ${
                    recibido ? 'bg-emerald-700' : 'bg-amber-700'
                  }`}
                >
                  <Icon name={recibido ? 'payments' : 'manage_search'} className="text-[22px]" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-headline text-base font-bold">{alerta.title}</p>
                  <p className="text-[12px] leading-snug">{alerta.message}</p>
                </div>
                <button
                  type="button"
                  onClick={() => cerrar([alerta])}
                  className="shrink-0 rounded-lg bg-white/80 px-3 py-1.5 text-[11px] font-bold shadow-xs active:scale-95"
                >
                  Entendido
                </button>
              </div>
            )
          })}
          {pendientes.length > 1 && (
            <button
              type="button"
              onClick={() => cerrar(pendientes)}
              className="self-center rounded-full bg-inverse-surface px-4 py-1.5 text-[11px] font-bold text-surface shadow-lg"
            >
              Cerrar los {pendientes.length} avisos
            </button>
          )}
          {errorAck && (
            <p className="rounded-xl bg-error-container p-2 text-center text-[11px] font-semibold text-on-error-container">
              {errorAck}
            </p>
          )}
        </div>
      )}
    </>
  )
}
