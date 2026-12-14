import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { Icon } from '../ui/Icon'
import { Cargando, ErrorBloque, Vacio } from '../ui/Estados'
import { CobroVentaModal } from './CobroVentaModal'
import { fetchProductos } from '../../api/products'
import { crearVenta, type NuevaVenta } from '../../api/sales'
import { buscarClientes, type ClienteBasico } from '../../api/clientes'
import { isApiError, mensajeError, pushPudoLlegar, segundosDeEspera } from '../../api/client'
import { useCotizacion } from '../../hooks/useCotizacion'
import { useEspera } from '../../hooks/useEspera'
import { useClaveIntento } from '../../lib/idempotencia'
import { EntregaVentaForm } from './EntregaVentaForm'
import { ENTREGA_VACIA, entregaParaVenta, validarEntrega, type DatosEntrega } from '../../lib/entregaVenta'
import { formatMxn, formatMxnExact, telefono10 } from '../../lib/format'
import { vistaPreviaIva } from '../../lib/iva'
import type { Producto, RenglonVenta } from '../../types/models'

type Linea = {
  clave: string
  /** Presente en los arreglos del inventario. */
  producto?: Producto
  /** Presente en una venta express. */
  express?: { nombre: string; precio: string; guardar: boolean }
  qty: number
  nota: string
}

type Anticipo = '30' | '50' | 'otro'

const BTN = 'flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 text-[13px] font-bold active:scale-[0.98] transition-all disabled:opacity-60'
const CAMPO = 'min-h-11 w-full rounded-xl bg-surface-container-low px-3 text-base md:text-[14px] ring-1 ring-surface-variant/70'
const ROTULO = 'text-[11px] font-bold uppercase tracking-wider text-on-surface-variant'

/** En centavos enteros para no arrastrar errores de punto flotante. */
const centavos = (v: string | number) => Math.round(Number(v) * 100)
const pesosDe = (c: number) => (c / 100).toFixed(2)

function Interruptor({ id, activo, onCambiar, texto, ayuda }: { id: string; activo: boolean; onCambiar: (v: boolean) => void; texto: string; ayuda?: string }) {
  return (
    <label htmlFor={id} className="flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl bg-surface-container-low px-3 py-2">
      <span>
        <span className="block text-[13px] font-bold">{texto}</span>
        {ayuda && <span className="block text-[11px] text-on-surface-variant">{ayuda}</span>}
      </span>
      <input id={id} type="checkbox" role="switch" checked={activo} onChange={(e) => onCambiar(e.target.checked)} className="peer sr-only" />
      <span aria-hidden="true" className="relative h-7 w-12 shrink-0 rounded-full bg-outline transition-colors peer-checked:bg-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary after:absolute after:left-0.5 after:top-0.5 after:h-6 after:w-6 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5" />
    </label>
  )
}

export function PuntoDeVenta({ onVerPedido }: { onVerPedido?: (folio: string) => void }) {
  const [productos, setProductos] = useState<Producto[] | null>(null)
  const [errorInventario, setErrorInventario] = useState<string | null>(null)
  const [busqueda, setBusqueda] = useState('')
  const [express, setExpress] = useState(false)
  const [guardarInventario, setGuardarInventario] = useState(false)
  const [exNombre, setExNombre] = useState('')
  const [exPrecio, setExPrecio] = useState('')
  const [errorExpress, setErrorExpress] = useState<string | null>(null)
  const [carrito, setCarrito] = useState<Linea[]>([])
  const [modalidad, setModalidad] = useState<'full' | 'deposit'>('full')
  const [anticipo, setAnticipo] = useState<Anticipo>('30')
  const [otroMonto, setOtroMonto] = useState('')
  const [nombre, setNombre] = useState('')
  const [telefono, setTelefono] = useState('')
  const [sugerencias, setSugerencias] = useState<ClienteBasico[]>([])
  const [clienteExistente, setClienteExistente] = useState(false)
  const [enviando, setEnviando] = useState<'qr' | 'push' | 'none' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [duda, setDuda] = useState(false)
  const [registrada, setRegistrada] = useState<{ id: number; folio: string; cobroId: number | null } | null>(null)
  const [mostrarCobro, setMostrarCobro] = useState(false)
  const [entrega, setEntrega] = useState<DatosEntrega>(ENTREGA_VACIA)
  const [faltantes, setFaltantes] = useState(false)
  const enCurso = useRef(false)
  const consecutivo = useRef(0)
  const intento = useClaveIntento()
  const espera = useEspera()
  const ids = { buscar: useId(), express: useId(), guardar: useId(), exNombre: useId(), exPrecio: useId(), exDesglose: useId(), nombre: useId(), tel: useId(), otro: useId(), grupo: useId() }

  const cargarInventario = useCallback(() => {
    fetchProductos().then(
      (lista) => {
        setProductos(lista.filter((p) => p.estado === 'activo'))
        setErrorInventario(null)
      },
      (err: unknown) => setErrorInventario(mensajeError(err, 'No se pudo cargar el inventario.')),
    )
  }, [])

  useEffect(() => {
    cargarInventario()
    window.addEventListener('catalogo-updated', cargarInventario)
    return () => window.removeEventListener('catalogo-updated', cargarInventario)
  }, [cargarInventario])

  // --- Resultados al escribir ---
  const resultados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase()
    const lista = productos ?? []
    return texto ? lista.filter((p) => `${p.nombre} ${p.sku} ${p.descripcion}`.toLowerCase().includes(texto)) : lista
  }, [productos, busqueda])

  // --- Carrito ---
  const agregarProducto = (p: Producto) =>
    setCarrito((c) => {
      const previa = c.find((l) => l.producto?.id === p.id)
      if (previa) return c.map((l) => (l === previa ? { ...l, qty: Math.min(l.qty + 1, p.stock) } : l))
      return [...c, { clave: `p${p.id}`, producto: p, qty: 1, nota: '' }]
    })

  // Vista previa del IVA del renglón express (el servidor confirma al cotizar y al vender).
  const vistaExpress = useMemo(() => vistaPreviaIva(exPrecio), [exPrecio])

  const agregarExpress = () => {
    if (!exNombre.trim()) return setErrorExpress('Escribe el nombre del arreglo.')
    if (!vistaExpress) return setErrorExpress('Escribe el precio sin IVA, mayor a $0 y con máximo 2 decimales.')
    setErrorExpress(null)
    consecutivo.current += 1
    setCarrito((c) => [
      ...c,
      { clave: `e${consecutivo.current}`, express: { nombre: exNombre.trim(), precio: vistaExpress.neto, guardar: guardarInventario }, qty: 1, nota: '' },
    ])
    setExNombre('')
    setExPrecio('')
  }

  const cambiarQty = (clave: string, delta: number) =>
    setCarrito((c) =>
      c.flatMap((l) => {
        if (l.clave !== clave) return [l]
        const qty = l.qty + delta
        if (qty <= 0) return []
        return [{ ...l, qty: l.producto ? Math.min(qty, l.producto.stock) : qty }]
      }),
    )
  const quitar = (clave: string) => setCarrito((c) => c.filter((l) => l.clave !== clave))
  const cambiarNota = (clave: string, nota: string) => setCarrito((c) => c.map((l) => (l.clave === clave ? { ...l, nota } : l)))

  const renglones: RenglonVenta[] = carrito.map((l) =>
    l.producto
      ? { product_id: Number(l.producto.id), qty: l.qty }
      : { express: { name: l.express!.nombre, unit_price_net: l.express!.precio, save_to_inventory: l.express!.guardar }, qty: l.qty },
  )
  const { cotizacion, error: errorCotizacion, cargando: cotizando, recargar: recotizar } = useCotizacion(renglones.length ? renglones : null, entrega.modo === 'domicilio' ? 'delivery' : 'pickup')

  // --- Anticipo: vista previa a partir del total del servidor (el servidor confirma al cobrar) ---
  const totalC = cotizacion ? centavos(cotizacion.total) : null
  // 30 % y 50 %: el monto lo calcula el servidor; solo "otro monto" se resta aquí para mostrar el saldo.
  const opcionServidor = cotizacion?.deposit_options?.find((o) => String(o.percent) === anticipo)
  const anticipoC =
    totalC === null
      ? null
      : anticipo === 'otro'
        ? centavos(otroMonto || 0)
        : opcionServidor
          ? centavos(opcionServidor.amount)
          : null
  const anticipoValido = anticipoC !== null && totalC !== null && anticipoC > 0 && anticipoC < totalC

  // --- Cliente: autocompletar ---
  useEffect(() => {
    const texto = clienteExistente ? '' : telefono.trim().length >= 4 ? telefono : nombre.trim().length >= 2 ? nombre : ''
    if (!texto) return
    let vigente = true
    const t = setTimeout(() => {
      buscarClientes(texto).then(
        (lista) => vigente && setSugerencias(lista.filter((c) => c.phone)),
        () => vigente && setSugerencias([]),
      )
    }, 300)
    return () => {
      vigente = false
      clearTimeout(t)
    }
  }, [nombre, telefono, clienteExistente])

  const usarCliente = (c: ClienteBasico) => {
    setNombre(c.name)
    setTelefono(c.phone ?? '')
    setClienteExistente(true)
    setSugerencias([])
  }

  // --- Registrar ---
  const registrar = async (cobrar: 'qr' | 'push' | 'none') => {
    setError(null)
    setDuda(false)
    if (!cotizacion || carrito.length === 0) return setError('Agrega al menos un arreglo al carrito.')
    const tel = telefono10(telefono)
    const nom = nombre.trim()
    if (telefono.trim() && !tel) return setError('El teléfono debe tener 10 dígitos.')
    if (Boolean(nom) !== Boolean(tel)) return setError('Para guardar al cliente se necesitan su nombre y su teléfono de 10 dígitos (o deja ambos vacíos).')
    if (modalidad === 'deposit') {
      if (!tel) return setError('Un anticipo necesita el nombre y el teléfono del cliente.')
      if (!anticipoValido) return setError('El anticipo debe ser mayor a $0 y menor al total.')
    }
    if (cobrar === 'push' && !tel) return setError('Para enviar la notificación se necesita el teléfono del cliente.')
    if (entrega.modo !== 'ahora' && !tel) return setError('Para entregar después se necesitan el nombre y el teléfono del cliente.')
    const faltaEntrega = validarEntrega(entrega)
    if (faltaEntrega) {
      setFaltantes(true)
      return setError(faltaEntrega)
    }

    const hayExpress = carrito.some((l) => l.express)
    const body: NuevaVenta = {
      channel: hayExpress ? 'express' : 'pos',
      payment_plan: modalidad,
      deposit:
        modalidad === 'deposit'
          ? anticipo === 'otro'
            ? { type: 'amount', value: Number(pesosDe(anticipoC ?? 0)) }
            : { type: 'percent', value: Number(anticipo) }
          : undefined,
      items: carrito.map((l, i) => ({ ...renglones[i], description: l.nota.trim() || undefined })),
      customer: tel ? { name: nom, phone: tel } : undefined,
      charge: { method: cobrar },
      delivery: entregaParaVenta(entrega),
      expected_total: cotizacion.total,
      // Todo del inventario y entregado en mostrador: el servidor lo pasa a "Listo" al liquidarse.
      immediate_delivery: hayExpress || entrega.modo !== 'ahora' ? undefined : true,
    }

    if (enCurso.current) return
    enCurso.current = true
    setEnviando(cobrar)
    try {
      const res = await crearVenta(body, intento.obtener(body))
      intento.soltar()
      setRegistrada({ id: res.sale.id, folio: res.sale.folio, cobroId: res.payment?.id ?? null })
      setMostrarCobro(cobrar !== 'none')
      window.dispatchEvent(new Event('pedidos-updated'))
      cargarInventario()
    } catch (err) {
      if (cobrar === 'push') espera.iniciar(segundosDeEspera(err))
      if (pushPudoLlegar(err)) setDuda(true)
      else setError(mensajeError(err, 'No se pudo registrar la venta.'))
      if (isApiError(err) && (err.code === 'PRICE_CHANGED' || err.code === 'OUT_OF_STOCK')) {
        recotizar()
        cargarInventario()
      }
    } finally {
      enCurso.current = false
      setEnviando(null)
    }
  }

  const nuevaVenta = () => {
    setRegistrada(null)
    setMostrarCobro(false)
    setCarrito([])
    setNombre('')
    setTelefono('')
    setClienteExistente(false)
    setSugerencias([])
    setEntrega(ENTREGA_VACIA)
    setFaltantes(false)
    setModalidad('full')
    setAnticipo('30')
    setOtroMonto('')
    setError(null)
    setDuda(false)
    cargarInventario()
  }

  const bloqueado = registrada !== null

  return (
    <div className="grid grid-cols-1 items-start gap-6 pb-8 lg:grid-cols-12">
      <div className="min-w-0 flex flex-col gap-4 lg:col-span-7">
        <h2 className="font-headline text-xl font-bold text-primary">Nueva venta</h2>
        <Interruptor id={ids.express} activo={express} onCambiar={setExpress} texto="Venta express" ayuda="Un arreglo que no está en el inventario: solo nombre y precio." />

        {express ? (
          <form
            className="flex flex-col gap-3 rounded-2xl border border-surface-variant bg-surface-container-lowest p-4"
            onSubmit={(e) => {
              e.preventDefault()
              agregarExpress()
            }}
          >
            <div>
              <label htmlFor={ids.exNombre} className={ROTULO}>Nombre del arreglo</label>
              <input id={ids.exNombre} value={exNombre} onChange={(e) => setExNombre(e.target.value)} maxLength={120} autoComplete="off" placeholder="Ej. Ramo por encargo" className={CAMPO} />
            </div>
            <div>
              <label htmlFor={ids.exPrecio} className={ROTULO}>Precio sin IVA</label>
              <input id={ids.exPrecio} type="number" inputMode="decimal" min="0.01" step="0.01" value={exPrecio} onChange={(e) => setExPrecio(e.target.value)} placeholder="300.00" aria-describedby={ids.exDesglose} className={CAMPO} />
              <dl id={ids.exDesglose} className="mt-2 rounded-xl bg-surface-container-low px-3 py-2 text-[13px]" aria-live="polite">
                <div className="flex justify-between"><dt className="text-on-surface-variant">IVA ({vistaExpress?.tasaPorcentaje ?? 16} %)</dt><dd className="font-semibold tabular-nums">{vistaExpress ? formatMxnExact(vistaExpress.iva) : '—'}</dd></div>
                <div className="flex justify-between"><dt className="font-bold">Total (vista previa)</dt><dd className="font-bold tabular-nums text-primary">{vistaExpress ? formatMxnExact(vistaExpress.total) : '—'}</dd></div>
              </dl>
            </div>
            <Interruptor id={ids.guardar} activo={guardarInventario} onCambiar={setGuardarInventario} texto="Guardar en inventario" ayuda="Apagado: se vende una sola vez y no queda en el catálogo." />
            {errorExpress && <p role="alert" className="text-[12px] font-semibold text-on-error-container">{errorExpress}</p>}
            <button type="submit" disabled={bloqueado} className={`${BTN} bg-primary text-on-primary`}>
              <Icon name="add_shopping_cart" className="text-[18px]" /> Agregar al carrito
            </button>
          </form>
        ) : (
          <div className="flex flex-col gap-3">
            <div>
              <label htmlFor={ids.buscar} className={ROTULO}>Buscar arreglo</label>
              <div className="mt-1 flex items-center gap-2 rounded-xl bg-surface-container-low px-3.5 ring-1 ring-surface-variant/70">
                <Icon name="search" className="text-[18px] text-primary" />
                <input id={ids.buscar} type="search" enterKeyHint="search" autoComplete="off" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Nombre o clave del arreglo" className="min-h-11 w-full bg-transparent text-[14px] outline-none" />
              </div>
            </div>
            {errorInventario && !productos ? (
              <ErrorBloque mensaje={errorInventario} onReintentar={cargarInventario} />
            ) : !productos ? (
              <Cargando texto="Cargando arreglos..." />
            ) : resultados.length === 0 ? (
              <Vacio icono="search_off" titulo={busqueda ? 'Sin resultados' : 'No hay arreglos activos'} texto={busqueda ? `Nada coincide con "${busqueda}". Prueba la venta express.` : 'Agrega arreglos en el inventario.'} />
            ) : (
              <>
                <p role="status" className="text-[12px] text-on-surface-variant">{resultados.length} {resultados.length === 1 ? 'arreglo' : 'arreglos'}</p>
                <ul className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
                  {resultados.map((p) => {
                    const enCarrito = carrito.find((l) => l.producto?.id === p.id)?.qty ?? 0
                    const agotado = p.stock <= 0
                    return (
                      <li key={p.id} className="flex flex-col overflow-hidden rounded-2xl border border-surface-variant bg-surface-container-lowest">
                        {p.image_url ? (
                          <img src={p.image_url} alt="" loading="lazy" className="h-28 w-full object-cover" />
                        ) : (
                          <div className="flex h-28 items-center justify-center bg-surface-container text-on-surface-variant"><Icon name="local_florist" className="text-[32px]" /></div>
                        )}
                        <div className="flex flex-1 flex-col gap-1 p-3">
                          <h3 className="text-[14px] font-bold leading-tight">{p.nombre}</h3>
                          <p className="text-[15px] font-bold text-primary">{formatMxn(p.precioUnitario)}</p>
                          <p className={`text-[11px] font-semibold ${agotado ? 'text-on-error-container' : 'text-on-surface-variant'}`}>{agotado ? 'Agotado' : `${p.stock} en existencia`}</p>
                          <button type="button" disabled={agotado || bloqueado || enCarrito >= p.stock} onClick={() => agregarProducto(p)} className={`${BTN} mt-auto bg-primary text-on-primary`}>
                            <Icon name="add" className="text-[18px]" /> {enCarrito > 0 ? `Agregar otro (${enCarrito})` : 'Agregar'}
                          </button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </>
            )}
          </div>
        )}
      </div>

      <div className="min-w-0 flex flex-col gap-4 lg:col-span-5">
        <section aria-labelledby="carrito-titulo" className="flex flex-col gap-3 rounded-2xl border border-surface-variant bg-surface-container-lowest p-4">
          <h2 id="carrito-titulo" className="font-headline text-lg font-bold">Carrito</h2>
          {carrito.length === 0 ? (
            <p className="text-[13px] text-on-surface-variant">Todavía no hay arreglos. Busca uno o usa la venta express.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-surface-variant/60">
              {carrito.map((l, i) => {
                const nombreLinea = l.producto?.nombre ?? l.express!.nombre
                const linea = cotizacion?.items[i]
                return (
                  <li key={l.clave} className="flex flex-col gap-2 py-3 first:pt-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[14px] font-bold leading-tight">{nombreLinea}</p>
                        {l.express && <p className="text-[11px] text-on-surface-variant">Venta express{l.express.guardar ? ' • se guardará en inventario' : ''}</p>}
                      </div>
                      <p className="text-[14px] font-bold tabular-nums">{linea ? formatMxnExact(linea.line_total) : '—'}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center rounded-xl bg-surface-container-low">
                        <button type="button" disabled={bloqueado} onClick={() => cambiarQty(l.clave, -1)} aria-label={`Quitar una pieza de ${nombreLinea}`} className="flex h-11 w-11 items-center justify-center rounded-xl disabled:opacity-60"><Icon name="remove" className="text-[18px]" /></button>
                        <span className="min-w-8 text-center text-[14px] font-bold" aria-live="polite">{l.qty}</span>
                        <button type="button" disabled={bloqueado || (l.producto !== undefined && l.qty >= l.producto.stock)} onClick={() => cambiarQty(l.clave, 1)} aria-label={`Agregar una pieza de ${nombreLinea}`} className="flex h-11 w-11 items-center justify-center rounded-xl disabled:opacity-60"><Icon name="add" className="text-[18px]" /></button>
                      </div>
                      <input value={l.nota} onChange={(e) => cambiarNota(l.clave, e.target.value)} disabled={bloqueado} maxLength={200} aria-label={`Nota de ${nombreLinea}`} placeholder="Nota (opcional)" className="min-h-11 min-w-0 flex-1 rounded-xl bg-surface-container-low px-3 text-[13px] ring-1 ring-surface-variant/70" />
                      <button type="button" disabled={bloqueado} onClick={() => quitar(l.clave)} aria-label={`Quitar ${nombreLinea} del carrito`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-error disabled:opacity-60"><Icon name="delete" className="text-[20px]" /></button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}

          {carrito.length > 0 && (
            <dl className="grid grid-cols-2 gap-y-1 border-t border-surface-variant/60 pt-3 text-[13px]" aria-live="polite">
              {errorCotizacion ? (
                <p role="alert" className="col-span-2 text-[12px] font-semibold text-on-error-container">{errorCotizacion}</p>
              ) : cotizacion ? (
                <>
                  <dt>Subtotal</dt><dd className="text-right tabular-nums">{formatMxnExact(cotizacion.subtotal)}</dd>
                  <dt>IVA</dt><dd className="text-right tabular-nums">{formatMxnExact(cotizacion.tax_total)}</dd>
                  <dt className="text-[16px] font-bold">Total</dt><dd className="text-right text-[18px] font-bold tabular-nums text-primary">{formatMxnExact(cotizacion.total)}</dd>
                </>
              ) : (
                <p className="col-span-2 text-[12px] text-on-surface-variant">{cotizando ? 'Calculando el total...' : ''}</p>
              )}
            </dl>
          )}
        </section>

        <EntregaVentaForm valor={entrega} onCambio={setEntrega} porEncargo={false} deshabilitado={bloqueado} mostrarFaltantes={faltantes} />

        <fieldset disabled={bloqueado} className="flex flex-col gap-3 rounded-2xl border border-surface-variant bg-surface-container-lowest p-4">
          <legend className="px-1 font-headline text-lg font-bold">Cómo paga el cliente</legend>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ['full', 'Pago completo'],
                ['deposit', 'Anticipo'],
              ] as const
            ).map(([valor, texto]) => (
              <label key={valor} className={`flex min-h-12 cursor-pointer items-center justify-center rounded-xl px-2 text-[13px] font-bold ring-1 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary ${modalidad === valor ? 'bg-primary text-on-primary ring-primary' : 'bg-surface-container-low ring-surface-variant'}`}>
                <input type="radio" name={`${ids.grupo}-m`} className="sr-only" checked={modalidad === valor} onChange={() => setModalidad(valor)} />
                {texto}
              </label>
            ))}
          </div>

          {modalidad === 'deposit' && (
            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-3 gap-2" role="group" aria-label="Monto del anticipo">
                {(
                  [
                    ['30', '30%'],
                    ['50', '50%'],
                    ['otro', 'Otro monto'],
                  ] as const
                ).map(([valor, texto]) => (
                  <button key={valor} type="button" aria-pressed={anticipo === valor} onClick={() => setAnticipo(valor)} className={`min-h-12 rounded-xl px-2 text-[13px] font-bold ring-1 ${anticipo === valor ? 'bg-primary text-on-primary ring-primary' : 'bg-surface-container-low ring-surface-variant'}`}>
                    {texto}
                  </button>
                ))}
              </div>
              {anticipo === 'otro' && (
                <div>
                  <label htmlFor={ids.otro} className={ROTULO}>Monto del anticipo</label>
                  <input id={ids.otro} type="number" inputMode="decimal" min="0.01" step="0.01" value={otroMonto} onChange={(e) => setOtroMonto(e.target.value)} className={CAMPO} />
                </div>
              )}
              {totalC === null ? (
                <p className="text-[12px] text-on-surface-variant">Agrega un arreglo para ver el anticipo.</p>
              ) : anticipoC === null ? (
                <p role="alert" className="text-[12px] font-semibold text-on-error-container">El servidor no ofreció este anticipo. Usa "Otro monto".</p>
              ) : anticipoValido ? (
                <p role="status" className="rounded-xl bg-secondary-container/30 p-3 text-[13px] font-semibold">
                  Anticipo {formatMxnExact(pesosDe(anticipoC!))} • Quedaría un saldo de <strong>{formatMxnExact(pesosDe(totalC - anticipoC!))}</strong>
                  {anticipo === 'otro' && <span className="mt-0.5 block text-[11px] font-normal text-on-surface-variant">Saldo calculado con el total del servidor; se confirma al cobrar.</span>}
                </p>
              ) : (
                <p role="alert" className="text-[12px] font-semibold text-on-error-container">El anticipo debe ser mayor a $0 y menor al total ({formatMxnExact(cotizacion!.total)}).</p>
              )}
            </div>
          )}

          <div className="flex flex-col gap-2">
            <p className="text-[12px] font-semibold text-on-surface-variant">
              Cliente {modalidad === 'deposit' || entrega.modo !== 'ahora' ? '(obligatorio)' : '(opcional)'}. El teléfono permite cobrar el saldo con notificación.
            </p>
            <div>
              <label htmlFor={ids.nombre} className={ROTULO}>Nombre</label>
              <input id={ids.nombre} name="nombre" value={nombre} onChange={(e) => { setNombre(e.target.value); setClienteExistente(false) }} autoComplete="off" maxLength={120} className={CAMPO} />
            </div>
            <div>
              <label htmlFor={ids.tel} className={ROTULO}>Teléfono (10 dígitos)</label>
              <input id={ids.tel} name="telefono" type="tel" inputMode="numeric" autoComplete="off" maxLength={14} value={telefono} onChange={(e) => { setTelefono(e.target.value); setClienteExistente(false) }} placeholder="Ej. 5512345678" aria-invalid={telefono.trim() !== '' && !telefono10(telefono)} className={CAMPO} />
            </div>
            {clienteExistente && <p role="status" className="text-[12px] font-semibold text-emerald-800">Cliente existente: ya está en el sistema.</p>}
            {sugerencias.length > 0 && !clienteExistente && (
              <ul aria-label="Clientes que coinciden" className="flex flex-col gap-1 rounded-xl bg-surface-container-low p-1">
                {sugerencias.map((c) => (
                  <li key={c.id}>
                    <button type="button" onClick={() => usarCliente(c)} className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 text-left text-[13px] hover:bg-surface-variant">
                      <span className="font-bold">{c.name}</span>
                      <span className="text-on-surface-variant">{c.phone}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </fieldset>

        {error && <p role="alert" className="rounded-xl bg-error-container p-3 text-[12px] font-semibold text-on-error-container">{error}</p>}
        {duda && (
          <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-[12px] font-semibold text-amber-900">
            La notificación puede haber llegado: pide al cliente que revise su celular antes de reenviar. La venta no quedó guardada.
          </p>
        )}

        {registrada ? (
          <div className="flex flex-col gap-2 rounded-2xl bg-emerald-50 p-4 text-emerald-950 ring-1 ring-emerald-200">
            <p role="status" className="text-[14px] font-bold">Venta registrada • folio {registrada.folio}</p>
            {registrada.cobroId !== null && (
              <button type="button" onClick={() => setMostrarCobro(true)} className={`${BTN} bg-primary text-on-primary`}>
                <Icon name="qr_code_2" className="text-[18px]" /> Ver pantalla de cobro
              </button>
            )}
            {onVerPedido && (
              <button type="button" onClick={() => onVerPedido(registrada.folio)} className={`${BTN} bg-surface-container-lowest text-primary ring-1 ring-primary`}>
                <Icon name="menu_book" className="text-[18px]" /> Ver pedido en Pedidos
              </button>
            )}
            <button type="button" onClick={nuevaVenta} className={`${BTN} bg-tertiary text-on-tertiary`}>
              <Icon name="add_shopping_cart" className="text-[18px]" /> Nueva venta
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <button type="button" disabled={enviando !== null || !cotizacion} onClick={() => registrar('qr')} className={`${BTN} bg-primary text-on-primary shadow-md`}>
              <Icon name={enviando === 'qr' ? 'sync' : 'qr_code_2'} className={`text-[18px] ${enviando === 'qr' ? 'animate-spin' : ''}`} />
              {modalidad === 'deposit' ? 'Cobrar anticipo con QR' : 'Cobrar con QR'}
            </button>
            {telefono10(telefono) && (
              <button type="button" disabled={enviando !== null || !cotizacion || espera.segundos > 0} onClick={() => registrar('push')} className={`${BTN} bg-surface-container-high text-on-surface`}>
                <Icon name="send_to_mobile" className="text-[18px]" />
                {espera.segundos > 0 ? `Espera ${espera.texto} para notificar` : 'Enviar notificación al celular'}
              </button>
            )}
            {modalidad === 'full' && (
              <button type="button" disabled={enviando !== null || !cotizacion} onClick={() => registrar('none')} className={`${BTN} bg-surface-container text-on-surface`}>
                Registrar sin cobrar todavía
              </button>
            )}
          </div>
        )}
      </div>

      {registrada && mostrarCobro && (
        <CobroVentaModal ventaId={registrada.id} cobroId={registrada.cobroId} onClose={() => setMostrarCobro(false)} onNuevaVenta={nuevaVenta} />
      )}
    </div>
  )
}
