import { useCallback, useEffect, useId, useState } from 'react'
import { Icon } from '../ui/Icon'
import { Modal } from '../ui/Modal'
import { Cargando, ErrorBloque, Vacio } from '../ui/Estados'
import { exportarCsv, listarVentas, type FiltrosHistorial, type ListaVentas } from '../../api/historial'
import { consultarVenta } from '../../api/sales'
import { mensajeError } from '../../api/client'
import { useConsulta } from '../../hooks/useConsulta'
import { textoEstatus } from '../../lib/estatusVenta'
import { formatFechaHora, formatMxnExact } from '../../lib/format'
import type { CanalVenta, Venta } from '../../types/models'

type Periodo = 'today' | 'week' | 'month'

const PERIODOS: Array<{ id: Periodo; texto: string }> = [
  { id: 'today', texto: 'Hoy' },
  { id: 'week', texto: 'Esta semana' },
  { id: 'month', texto: 'Este mes' },
]
const ESTATUS = [
  ['', 'Todos'],
  ['pending', 'Pendientes'],
  ['paid', 'Pagadas'],
  ['expired', 'Vencidas'],
  ['cancelled', 'Canceladas'],
  ['revisar', 'En revisión'],
] as const
const CANALES: Array<[CanalVenta | '', string]> = [
  ['', 'Todos'],
  ['pos', 'Mostrador'],
  ['express', 'Venta express'],
  ['shop', 'Tienda en línea'],
  ['printed_qr', 'QR impreso'],
]

const TEXTO_CANAL = Object.fromEntries(CANALES.filter(([id]) => id)) as Record<string, string>
const TEXTO_COBRO: Record<string, string> = { codi_qr: 'CoDi (QR)', codi_push: 'CoDi (notificación)', printed_qr: 'QR impreso', manual: 'Manual' }

/** Un pago que llegó con otro monto no cuenta hasta que el atelier lo resuelve: no se dice "pagado". */
function textoCobro(p: Venta['payments'][number]): string {
  if (p.status === 'paid') {
    if (p.review_resolution === 'rejected') return 'rechazado, no cuenta para la venta'
    if (p.review_reason && !p.review_resolution) return `recibido ${formatFechaHora(p.paid_at)}, en revisión`
    return `pagado ${formatFechaHora(p.paid_at)}`
  }
  return p.status === 'pending' ? 'pendiente' : p.status === 'expired' ? 'vencido' : 'cancelado'
}

export function HistorialVentas() {
  const [periodo, setPeriodo] = useState<Periodo>('today')
  const [status, setStatus] = useState<FiltrosHistorial['status']>('')
  const [channel, setChannel] = useState<CanalVenta | ''>('')
  const [por, setPor] = useState<'payment' | 'sale'>('payment')
  const [mas, setMas] = useState<{ clave: string; items: Venta[] }>({ clave: '', items: [] })
  const [cargandoMas, setCargandoMas] = useState(false)
  const [errorMas, setErrorMas] = useState<string | null>(null)
  const [detalle, setDetalle] = useState<number | null>(null)
  const [exportando, setExportando] = useState(false)
  const [avisoCsv, setAvisoCsv] = useState<{ error: boolean; texto: string } | null>(null)
  const idPeriodo = useId()
  const idEstatus = useId()
  const idCanal = useId()
  const idPor = useId()

  const filtros: FiltrosHistorial = { period: periodo, status, channel }
  const clave = JSON.stringify(filtros)

  const { dato, error, refrescar } = useConsulta<ListaVentas>(clave, () => listarVentas(filtros), () => 30000)

  useEffect(() => {
    window.addEventListener('pedidos-updated', refrescar)
    return () => window.removeEventListener('pedidos-updated', refrescar)
  }, [refrescar])

  // Lo cargado con "Ver más" solo vale para los filtros con que se pidió.
  const extra = mas.clave === clave ? mas.items : []
  const filas = dato ? [...dato.items, ...extra.filter((e) => !dato.items.some((i) => i.id === e.id))] : []

  const verMas = async () => {
    setCargandoMas(true)
    setErrorMas(null)
    try {
      const otras = await listarVentas(filtros, filas.length)
      setMas((previas) => ({ clave, items: [...(previas.clave === clave ? previas.items : []), ...otras.items] }))
    } catch (err) {
      setErrorMas(mensajeError(err, 'No se pudieron cargar más ventas.'))
    } finally {
      setCargandoMas(false)
    }
  }

  const exportar = async () => {
    setExportando(true)
    setAvisoCsv(null)
    try {
      await exportarCsv(filtros, por)
      setAvisoCsv({ error: false, texto: 'Archivo descargado.' })
    } catch (err) {
      setAvisoCsv({ error: true, texto: mensajeError(err, 'No se pudo exportar el CSV.') })
    } finally {
      setExportando(false)
    }
  }

  const campo = 'min-h-11 w-full rounded-xl bg-surface-container-low px-3 text-[13px] ring-1 ring-surface-variant/70'
  const rotulo = 'text-[11px] font-bold uppercase tracking-wider text-on-surface-variant'

  return (
    <section aria-labelledby="historial-titulo" className="flex flex-col gap-4 pb-8">
      <header>
        <h2 id="historial-titulo" className="font-headline text-xl font-bold text-primary">Historial de ventas</h2>
        <p className="text-[12px] text-on-surface-variant">Fechas en hora de la Ciudad de México. La semana empieza el lunes.</p>
      </header>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor={idPeriodo} className={rotulo}>Periodo</label>
          <select id={idPeriodo} value={periodo} onChange={(e) => setPeriodo(e.target.value as Periodo)} className={campo}>
            {PERIODOS.map((p) => <option key={p.id} value={p.id}>{p.texto}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor={idEstatus} className={rotulo}>Estatus</label>
          <select id={idEstatus} value={status} onChange={(e) => setStatus(e.target.value as FiltrosHistorial['status'])} className={campo}>
            {ESTATUS.map(([id, t]) => <option key={id} value={id}>{t}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor={idCanal} className={rotulo}>Canal</label>
          <select id={idCanal} value={channel} onChange={(e) => setChannel(e.target.value as CanalVenta | '')} className={campo}>
            {CANALES.map(([id, t]) => <option key={id} value={id}>{t}</option>)}
          </select>
        </div>
      </div>

      {error && !dato ? (
        <ErrorBloque mensaje={error} onReintentar={refrescar} />
      ) : !dato ? (
        <Cargando texto="Cargando ventas..." />
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {(
              [
                ['Ventas', String(dato.summary.count)],
                ['Total vendido', formatMxnExact(dato.summary.total)],
                ['IVA trasladado', formatMxnExact(dato.summary.tax_total)],
                ['Cobrado', formatMxnExact(dato.summary.amount_paid)],
                ['Por cobrar', formatMxnExact(dato.summary.balance)],
              ] as const
            ).map(([t, v]) => (
              <div key={t} className="rounded-xl bg-surface-container-low p-3">
                <dt className={rotulo}>{t}</dt>
                <dd className="text-[16px] font-bold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="-mt-2 text-[11px] text-on-surface-variant">Los totales no incluyen ventas canceladas.</p>

          <div className="flex flex-wrap items-end gap-2 rounded-2xl bg-surface-container-low p-3">
            <div className="min-w-44 flex-1">
              <label htmlFor={idPor} className={rotulo}>Una fila por</label>
              <select id={idPor} value={por} onChange={(e) => setPor(e.target.value as 'payment' | 'sale')} className={campo}>
                <option value="payment">Pago recibido (contabilidad)</option>
                <option value="sale">Venta</option>
              </select>
            </div>
            <button
              type="button"
              onClick={exportar}
              disabled={exportando}
              className="flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 text-[13px] font-bold text-on-primary disabled:opacity-60"
            >
              <Icon name={exportando ? 'sync' : 'download'} className={`text-[18px] ${exportando ? 'animate-spin' : ''}`} />
              Exportar CSV
            </button>
            {avisoCsv && (
              <p role={avisoCsv.error ? 'alert' : 'status'} className={`w-full text-[12px] font-semibold ${avisoCsv.error ? 'text-on-error-container' : 'text-emerald-800'}`}>
                {avisoCsv.texto}
              </p>
            )}
          </div>

          {filas.length === 0 ? (
            <Vacio icono="receipt_long" titulo="No hay ventas con estos filtros" texto="Prueba con otro periodo, estatus o canal." />
          ) : (
            <>
              <div className="tabla-resp-caja rounded-2xl ring-1 ring-surface-variant/70">
                <table className="tabla-resp">
                  <caption className="sr-only">Ventas del periodo</caption>
                  <thead>
                    <tr>
                      <th scope="col">Folio</th>
                      <th scope="col">Fecha</th>
                      <th scope="col">Cliente</th>
                      <th scope="col">Canal</th>
                      <th scope="col">Estatus</th>
                      <th scope="col" className="num">Total</th>
                      <th scope="col" className="num">Pagado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filas.map((v) => (
                      <tr key={v.id}>
                        <th scope="row" className="celda-principal text-start">
                          <button type="button" onClick={() => setDetalle(v.id)} className="min-h-11 text-start font-mono font-bold text-primary underline-offset-2 hover:underline">
                            {v.folio}
                          </button>
                          <span className="block text-[12px] font-medium text-on-surface-variant">{v.items_summary}</span>
                        </th>
                        <td data-etiqueta="Fecha">{formatFechaHora(v.created_at)}</td>
                        <td data-etiqueta="Cliente">{v.customer.walk_in ? 'Mostrador' : v.customer.name}</td>
                        <td data-etiqueta="Canal">{(v.channel && TEXTO_CANAL[v.channel]) || '—'}</td>
                        <td data-etiqueta="Estatus">{textoEstatus(v)}</td>
                        <td data-etiqueta="Total" className="num">{formatMxnExact(v.total)}</td>
                        <td data-etiqueta="Pagado" className="num">{formatMxnExact(v.amount_paid)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-[12px] text-on-surface-variant">Mostrando {filas.length} de {dato.total}.</p>
              {errorMas && <p role="alert" className="text-[12px] font-semibold text-on-error-container">{errorMas}</p>}
              {filas.length < dato.total && (
                <button type="button" onClick={verMas} disabled={cargandoMas} className="min-h-12 rounded-xl bg-surface-container-high px-4 text-[13px] font-bold disabled:opacity-60">
                  {cargandoMas ? 'Cargando...' : 'Ver más ventas'}
                </button>
              )}
            </>
          )}
        </>
      )}

      {detalle !== null && <DetalleVenta id={detalle} onClose={() => setDetalle(null)} />}
    </section>
  )
}

function DetalleVenta({ id, onClose }: { id: number; onClose: () => void }) {
  const titulo = useId()
  const cargar = useCallback(() => consultarVenta(id), [id])
  const { dato: v, error, refrescar } = useConsulta(`venta-${id}`, cargar, () => null)

  return (
    <Modal
      onClose={onClose}
      labelledBy={titulo}
      cerrarAlTocarFuera
      className="items-center justify-center p-2 backdrop:bg-inverse-surface/60 backdrop:backdrop-blur-sm sm:p-4"
    >
      <div className="flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-3xl bg-surface-container-lowest shadow-2xl ring-1 ring-surface-variant/80">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-surface-variant/40 px-4 py-2">
          <h1 id={titulo} className="font-headline text-lg font-bold text-primary">{v ? `Venta ${v.folio}` : 'Detalle de la venta'}</h1>
          <button type="button" onClick={onClose} aria-label="Cerrar detalle de la venta" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-container">
            <Icon name="close" className="text-[20px]" />
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain px-4 py-3">
        {error && !v ? (
          <ErrorBloque mensaje={error} onReintentar={refrescar} />
        ) : !v ? (
          <Cargando texto="Cargando venta..." />
        ) : (
          <>
            <p className="text-[12px] text-on-surface-variant">
              {formatFechaHora(v.created_at)} • {(v.channel && TEXTO_CANAL[v.channel]) || ''} • {textoEstatus(v)}
              <br />
              Cliente: {v.customer.walk_in ? 'Mostrador' : `${v.customer.name}${v.customer.phone ? ` (${v.customer.phone})` : ''}`}
            </p>
            <table className="w-full text-[13px]">
              <caption className="sr-only">Renglones de la venta</caption>
              <thead>
                <tr className="text-left text-[11px] uppercase text-on-surface-variant">
                  <th scope="col" className="py-1">Arreglo</th>
                  <th scope="col" className="py-1 text-right">Cant.</th>
                  <th scope="col" className="py-1 text-right">Importe</th>
                </tr>
              </thead>
              <tbody>
                {(v.items ?? []).map((i) => (
                  <tr key={i.id} className="border-t border-surface-variant/60">
                    <th scope="row" className="py-1.5 text-left font-semibold">
                      {i.name}
                      {i.description && <span className="block text-[11px] font-normal text-on-surface-variant">{i.description}</span>}
                    </th>
                    <td className="py-1.5 text-right tabular-nums">{i.qty}</td>
                    <td className="py-1.5 text-right tabular-nums">{formatMxnExact(i.line_total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-[13px]">
              <dt>IVA trasladado</dt><dd className="text-right tabular-nums">{formatMxnExact(v.tax_total)}</dd>
              {Number(v.shipping_cost) > 0 && (<><dt>Envío</dt><dd className="text-right tabular-nums">{formatMxnExact(v.shipping_cost)}</dd></>)}
              <dt className="font-bold">Total</dt><dd className="text-right font-bold tabular-nums">{formatMxnExact(v.total)}</dd>
              <dt>Pagado</dt><dd className="text-right tabular-nums">{formatMxnExact(v.amount_paid)}</dd>
              <dt className="font-bold">Falta</dt><dd className="text-right font-bold tabular-nums">{formatMxnExact(v.balance)}</dd>
            </dl>
            <div>
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Cobros</h2>
              {v.payments.length === 0 ? (
                <p className="text-[12px] text-on-surface-variant">Sin cobros registrados.</p>
              ) : (
                <ul className="divide-y divide-surface-variant/60 text-[12px]">
                  {v.payments.map((p) => (
                    <li key={p.id} className="flex justify-between gap-2 py-1.5">
                      <span>
                        {p.kind === 'deposit' ? 'Anticipo' : p.kind === 'balance' ? 'Saldo' : 'Pago total'} • {TEXTO_COBRO[p.method] ?? 'Otro método'} •{' '}
                        {textoCobro(p)}
                      </span>
                      <span className="font-bold tabular-nums">{formatMxnExact(p.amount)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
        </div>
      </div>
    </Modal>
  )
}
