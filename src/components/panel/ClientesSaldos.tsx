import { useEffect, useId, useState } from 'react'
import { Icon } from '../ui/Icon'
import { Modal } from '../ui/Modal'
import { Cargando, ErrorBloque, Pestanas, Vacio } from '../ui/Estados'
import { CobroVentaModal } from './CobroVentaModal'
import { detalleCliente, listarSaldos, type SaldoCliente } from '../../api/clientes'
import { crearCobro, type NuevoCobro } from '../../api/sales'
import { mensajeError, pushPudoLlegar, segundosDeEspera } from '../../api/client'
import { useEspera } from '../../hooks/useEspera'
import { useListaViva } from '../../hooks/useListaViva'
import { useConsulta } from '../../hooks/useConsulta'
import { useClaveIntento } from '../../lib/idempotencia'
import { formatFecha, formatMxnExact } from '../../lib/format'
import type { Cobro, Venta } from '../../types/models'

type Pestana = 'pending' | 'settled'

const TIPO_PAGO: Record<Cobro['kind'], string> = { deposit: 'Anticipo', balance: 'Saldo', full: 'Pago total' }

/** Una etiqueta por estado; el color nunca es la única señal (lleva icono y texto). */
function Etiqueta({ liquidado, texto }: { liquidado: boolean; texto: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
        liquidado ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-950'
      }`}
    >
      <Icon name={liquidado ? 'check_circle' : 'schedule'} className="text-[14px]" />
      {texto}
    </span>
  )
}

/** Cuadro de texto con espera para no consultar en cada tecla. */
function useTextoConEspera(valor: string, ms = 300) {
  const [texto, setTexto] = useState(valor)
  useEffect(() => {
    const t = setTimeout(() => setTexto(valor), ms)
    return () => clearTimeout(t)
  }, [valor, ms])
  return texto
}

type ClientesSaldosProps = {
  /** Modo Vender ("Cobrar saldos"): solo los clientes que todavía deben, sin la pestaña de liquidados. */
  soloPendientes?: boolean
}

export function ClientesSaldos({ soloPendientes = false }: ClientesSaldosProps) {
  const [pestanaElegida, setPestana] = useState<Pestana>('pending')
  const pestana: Pestana = soloPendientes ? 'pending' : pestanaElegida
  const [busqueda, setBusqueda] = useState('')
  const q = useTextoConEspera(busqueda)
  const [abierto, setAbierto] = useState<number | null>(null)
  const idBusqueda = useId()

  const { dato, error, refrescar } = useListaViva(`${pestana}|${q}`, () => listarSaldos(pestana, q))
  // El total por cobrar es el de los clientes con saldo, sin importar la pestaña vista.
  const { dato: pendientes } = useListaViva(`pendientes|${q}`, () => listarSaldos('pending', q))

  const contenido = (
    <>
      {error && !dato ? (
        <ErrorBloque mensaje={error} onReintentar={refrescar} />
      ) : !dato ? (
        <Cargando texto="Cargando clientes..." />
      ) : dato.items.length === 0 ? (
        q ? (
          <Vacio icono="search_off" titulo="Sin resultados" texto={`Nadie coincide con "${q}".`} />
        ) : pestana === 'pending' ? (
          <Vacio icono="task_alt" titulo="Nadie debe nada" texto="Los clientes con anticipo pagado aparecerán aquí hasta que liquiden." />
        ) : (
          <Vacio icono="group" titulo="Aún no hay clientes liquidados" texto="Cuando un cliente pague todo, pasará aquí solo." />
        )
      ) : (
        <>
          {error && <p role="status" className="mb-2 text-[12px] font-semibold text-on-error-container">{error} Mostrando los últimos datos.</p>}
          <TablaSaldos filas={dato.items} onAbrir={setAbierto} />
        </>
      )}
    </>
  )

  return (
    <section aria-labelledby="clientes-titulo" className="flex flex-col gap-4 pb-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="clientes-titulo" className="font-headline text-xl font-bold text-primary">{soloPendientes ? 'Cobrar saldos' : 'Clientes'}</h2>
          <p className="text-[12px] text-on-surface-variant">
            {soloPendientes ? 'Clientes que todavía deben: abre uno para cobrarle con QR o notificación.' : 'Quién todavía debe y quién ya liquidó.'}
          </p>
        </div>
        <div className="rounded-2xl bg-primary px-4 py-2 text-on-primary shadow-sm">
          <span className="block text-[10px] font-bold uppercase tracking-wider">Total por cobrar</span>
          <span className="font-headline text-2xl font-bold">
            {pendientes ? formatMxnExact(pendientes.summary.balance) : '—'}
          </span>
          {pendientes && (
            <span className="block text-[11px]">
              {pendientes.summary.customers} {pendientes.summary.customers === 1 ? 'cliente' : 'clientes'} con saldo
            </span>
          )}
        </div>
      </header>

      <div>
        <label htmlFor={idBusqueda} className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
          Buscar por nombre o teléfono
        </label>
        <div className="mt-1 flex items-center gap-2 rounded-xl bg-surface-container-low px-3.5 ring-1 ring-surface-variant/70">
          <Icon name="search" className="text-[18px] text-primary" />
          <input
            id={idBusqueda}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Ej. Laura o 5512345678"
            className="min-h-11 w-full bg-transparent text-[14px] outline-none"
          />
        </div>
      </div>

      {soloPendientes ? (
        <div>{contenido}</div>
      ) : (
        <Pestanas
          base="saldos"
          etiqueta="Estado de los clientes"
          valor={pestana}
          onCambiar={setPestana}
          opciones={[
            { id: 'pending', texto: 'Con saldo pendiente', cuenta: pendientes?.summary.customers ?? null },
            { id: 'settled', texto: 'Liquidados', cuenta: pestana === 'settled' ? (dato?.summary.customers ?? null) : null },
          ]}
        >
          {contenido}
        </Pestanas>
      )}

      {abierto !== null && <DetalleCliente id={abierto} onClose={() => { setAbierto(null); refrescar() }} />}
    </section>
  )
}

function TablaSaldos({ filas, onAbrir }: { filas: SaldoCliente[]; onAbrir: (id: number) => void }) {
  return (
    <div className="tabla-resp-caja rounded-2xl ring-1 ring-surface-variant/70">
      <table className="tabla-resp">
        <caption className="sr-only">Clientes con sus montos</caption>
        <thead>
          <tr>
            <th scope="col">Cliente</th>
            <th scope="col">Arreglo</th>
            <th scope="col" className="num">Total</th>
            <th scope="col" className="num">Pagado</th>
            <th scope="col" className="num">Falta</th>
            <th scope="col">Último pago</th>
            <th scope="col">Estado</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.customer.id}>
              <th scope="row" className="celda-principal text-start">
                <button type="button" onClick={() => onAbrir(f.customer.id)} className="min-h-11 text-start font-bold text-primary underline-offset-2 hover:underline">
                  {f.customer.name}
                </button>
                <span className="block text-[12px] font-medium text-on-surface-variant">{f.customer.phone ?? 'Sin teléfono'}</span>
              </th>
              <td data-etiqueta="Arreglo">{f.products.join(', ') || '—'}</td>
              <td data-etiqueta="Total" className="num">{formatMxnExact(f.total)}</td>
              <td data-etiqueta="Pagado" className="num">{formatMxnExact(f.amount_paid)}</td>
              <td data-etiqueta="Falta" className="num font-bold">{formatMxnExact(f.balance)}</td>
              <td data-etiqueta="Último pago">{formatFecha(f.last_payment_at)}</td>
              <td data-etiqueta="Estado"><Etiqueta liquidado={f.status === 'settled'} texto={f.status !== 'settled' && Number(f.amount_paid) === 0 ? 'Sin pagos aún' : f.status_label} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function DetalleCliente({ id, onClose }: { id: number; onClose: () => void }) {
  const titulo = useId()
  const { dato, error, refrescar } = useConsulta(`cliente-${id}`, () => detalleCliente(id), () => 20000)
  const [cobro, setCobro] = useState<{ ventaId: number; cobroId: number } | null>(null)

  useEffect(() => {
    window.addEventListener('pedidos-updated', refrescar)
    return () => window.removeEventListener('pedidos-updated', refrescar)
  }, [refrescar])

  return (
    <>
    <Modal
      onClose={onClose}
      labelledBy={titulo}
      cerrarAlTocarFuera
      className="items-center justify-center p-2 backdrop:bg-inverse-surface/60 backdrop:backdrop-blur-sm sm:p-4"
    >
      <div className="flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-3xl bg-surface-container-lowest shadow-2xl ring-1 ring-surface-variant/80">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-surface-variant/40 px-4 py-2">
          <div>
            <h1 id={titulo} className="font-headline text-lg font-bold leading-tight text-primary">{dato?.customer.name ?? 'Cliente'}</h1>
            <p className="text-[12px] text-on-surface-variant">{dato?.customer.phone ?? ''}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar detalle del cliente" className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-container">
            <Icon name="close" className="text-[20px]" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-4 py-3">
        {error && !dato ? (
          <ErrorBloque mensaje={error} onReintentar={refrescar} />
        ) : !dato ? (
          <Cargando texto="Cargando cliente..." />
        ) : (
          <>
            <dl className="grid grid-cols-3 gap-2 text-center">
              {(
                [
                  ['Total', dato.totals.total],
                  ['Pagado', dato.totals.amount_paid],
                  ['Falta', dato.totals.balance],
                ] as const
              ).map(([etiqueta, valor]) => (
                <div key={etiqueta} className="rounded-xl bg-surface-container-low p-2">
                  <dt className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">{etiqueta}</dt>
                  <dd className="text-[14px] font-bold">{formatMxnExact(valor)}</dd>
                </div>
              ))}
            </dl>

            {dato.sales.length === 0 ? (
              <Vacio titulo="Sin ventas" texto="Este cliente todavía no tiene compras." />
            ) : (
              dato.sales.map((venta) => (
                <TarjetaVenta
                  key={venta.id}
                  venta={venta}
                  pagos={dato.payments.filter((p) => p.sale_id === venta.id)}
                  onCobro={(cobroId) => setCobro({ ventaId: venta.id, cobroId })}
                />
              ))
            )}
          </>
        )}
        </div>
      </div>
    </Modal>

      {cobro && (
        <CobroVentaModal
          ventaId={cobro.ventaId}
          cobroId={cobro.cobroId}
          onClose={() => {
            setCobro(null)
            refrescar()
            window.dispatchEvent(new Event('pedidos-updated'))
          }}
        />
      )}
    </>
  )
}

function TarjetaVenta({ venta, pagos, onCobro }: { venta: Venta; pagos: Cobro[]; onCobro: (cobroId: number) => void }) {
  const [metodo, setMetodo] = useState<'qr' | 'push'>('qr')
  const [otroMonto, setOtroMonto] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [duda, setDuda] = useState(false)
  const espera = useEspera()
  const intento = useClaveIntento()
  const grupo = useId()
  const idMonto = useId()

  const saldo = Number(venta.balance)
  const cobrable = venta.status !== 'cancelled' && saldo > 0
  const telefono = venta.customer.phone
  const recibidos = pagos.filter((p) => p.status === 'paid')

  const cobrar = async (monto?: string) => {
    if (ocupado) return
    setOcupado(true)
    setError(null)
    setDuda(false)
    const cuerpo: NuevoCobro =
      metodo === 'qr'
        ? { method: 'qr', amount: monto }
        : { method: 'push', amount: monto, phone: telefono ?? undefined }
    try {
      const res = await crearCobro(venta.id, cuerpo, intento.obtener([venta.id, cuerpo]))
      intento.soltar()
      onCobro(res.payment.id)
    } catch (err) {
      if (metodo === 'push') espera.iniciar(segundosDeEspera(err))
      if (pushPudoLlegar(err)) setDuda(true)
      else setError(mensajeError(err, 'No se pudo generar el cobro.'))
    } finally {
      setOcupado(false)
    }
  }

  const montoNumero = Number(otroMonto)
  const montoValido = otroMonto !== null && montoNumero > 0 && montoNumero <= saldo

  return (
    <article className="flex flex-col gap-3 rounded-2xl border border-surface-variant p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[14px] font-bold">{venta.items_summary || `Pedido ${venta.folio}`}</h2>
          <p className="text-[11px] text-on-surface-variant">Folio {venta.folio} • {formatFecha(venta.created_at)}</p>
        </div>
        <Etiqueta liquidado={venta.payment_status === 'paid'} texto={venta.status === 'cancelled' ? 'Cancelada' : venta.payment_status === 'paid' ? 'Liquidado' : Number(venta.amount_paid) > 0 ? 'Anticipo pagado' : 'Sin pagos aún'} />
      </div>
      <p className="text-[12px]">
        Total {formatMxnExact(venta.total)} • Pagado {formatMxnExact(venta.amount_paid)} • <strong>Falta {formatMxnExact(venta.balance)}</strong>
      </p>

      <div>
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Pagos recibidos</h3>
        {recibidos.length === 0 ? (
          <p className="text-[12px] text-on-surface-variant">Todavía no hay pagos.</p>
        ) : (
          <ul className="mt-1 divide-y divide-surface-variant/60">
            {recibidos.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 py-1.5 text-[13px]">
                <span>{formatFecha(p.paid_at)} • <strong>{TIPO_PAGO[p.kind]}</strong>{p.review_reason && !p.counted ? ' (en revisión)' : ''}</span>
                <span className="font-bold tabular-nums">{formatMxnExact(p.amount_received ?? p.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {cobrable && (
        <div className="flex flex-col gap-2 border-t border-surface-variant/60 pt-3">
          <fieldset className="flex gap-2">
            <legend className="sr-only">Cómo cobrar</legend>
            {(
              [
                ['qr', 'QR', 'qr_code_2'],
                ['push', 'Notificación al celular', 'send_to_mobile'],
              ] as const
            ).map(([valor, texto, icono]) => (
              <label key={valor} className={`flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-2 text-[12px] font-bold ring-1 ${metodo === valor ? 'bg-primary/10 text-primary ring-primary' : 'bg-surface-container-low ring-surface-variant'} ${valor === 'push' && !telefono ? 'opacity-50' : ''}`}>
                <input type="radio" name={`${grupo}-metodo`} className="sr-only" checked={metodo === valor} disabled={valor === 'push' && !telefono} onChange={() => setMetodo(valor)} />
                <Icon name={icono} className="text-[16px]" />
                {texto}
              </label>
            ))}
          </fieldset>
          <button
            type="button"
            disabled={ocupado || (metodo === 'push' && espera.segundos > 0)}
            onClick={() => cobrar()}
            className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-[13px] font-bold text-on-primary disabled:opacity-60"
          >
            <Icon name={ocupado ? 'sync' : 'payments'} className={`text-[18px] ${ocupado ? 'animate-spin' : ''}`} />
            {metodo === 'push' && espera.segundos > 0 ? `Espera ${espera.texto} para notificar` : 'Cobrar saldo'}
          </button>
          {otroMonto === null ? (
            <button type="button" onClick={() => setOtroMonto('')} className="min-h-12 rounded-xl bg-surface-container-high px-4 text-[13px] font-bold">
              Cobrar otro monto
            </button>
          ) : (
            <form
              className="flex flex-col gap-2 rounded-xl bg-surface-container-low p-3"
              onSubmit={(e) => {
                e.preventDefault()
                if (montoValido) void cobrar(montoNumero.toFixed(2))
              }}
            >
              <label htmlFor={idMonto} className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                Monto a cobrar (máximo {formatMxnExact(venta.balance)})
              </label>
              <input
                id={idMonto}
                type="number"
                inputMode="decimal"
                min="0.01"
                max={venta.balance}
                step="0.01"
                required
                autoFocus
                value={otroMonto}
                onChange={(e) => setOtroMonto(e.target.value)}
                className="min-h-11 rounded-lg bg-white px-3 text-[14px] ring-1 ring-surface-variant"
              />
              {otroMonto !== '' && !montoValido && (
                <p role="alert" className="text-[12px] font-semibold text-on-error-container">El monto debe ser mayor a $0 y no pasar de lo que falta.</p>
              )}
              <div className="flex gap-2">
                <button type="submit" disabled={!montoValido || ocupado} className="min-h-11 flex-1 rounded-xl bg-primary px-4 text-[13px] font-bold text-on-primary disabled:opacity-60">
                  Generar cobro por {montoValido ? formatMxnExact(montoNumero) : 'este monto'}
                </button>
                <button type="button" onClick={() => setOtroMonto(null)} className="min-h-11 rounded-xl bg-surface-container px-3 text-[13px] font-bold">Cancelar</button>
              </div>
            </form>
          )}
          {duda && (
            <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-[12px] font-semibold text-amber-900">
              La notificación puede haber llegado: pide al cliente que revise su celular antes de reenviar.
            </p>
          )}
          {error && <p role="alert" className="rounded-xl bg-error-container p-3 text-[12px] font-semibold text-on-error-container">{error}</p>}
        </div>
      )}
    </article>
  )
}
