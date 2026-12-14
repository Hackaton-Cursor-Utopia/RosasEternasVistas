import { useCallback, useEffect, useId, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { Icon } from '../ui/Icon'
import { Cargando, ErrorBloque, Vacio } from '../ui/Estados'
import { CobroVentaModal } from './CobroVentaModal'
import { fetchProductos, uploadProductoImagen } from '../../api/products'
import { crearVenta, type NuevaVenta } from '../../api/sales'
import { buscarClientes, type ClienteBasico } from '../../api/clientes'
import { isApiError, mensajeError } from '../../api/client'
import { useCotizacion } from '../../hooks/useCotizacion'
import { useClaveIntento } from '../../lib/idempotencia'
import { EntregaVentaForm } from './EntregaVentaForm'
import { PlanPagoVenta } from './PlanPagoVenta'
import { usePlanPago } from '../../hooks/usePlanPago'
import { ENTREGA_VACIA, entregaParaVenta, validarEntrega, type DatosEntrega } from '../../lib/entregaVenta'
import { formatMxn, formatMxnExact, telefono10 } from '../../lib/format'
import { vistaPreviaIva } from '../../lib/iva'
import type { Producto, RenglonVenta, Venta } from '../../types/models'

type Linea = {
  clave: string
  /** Presente en los arreglos del inventario. */
  producto?: Producto
  /** Presente en una venta express. */
  express?: { nombre: string; precio: string; guardar: boolean; /** URL de la foto ya subida (opcional). */ foto?: string }
  qty: number
  nota: string
}

const MAX_BYTES_FOTO = 5 * 1024 * 1024
const TIPOS_FOTO = ['image/jpeg', 'image/png', 'image/webp']

/** Foto del ramo express: ya subida (`url`), subiendo o con error. Nunca es obligatoria. */
type FotoExpress = { vista: string; url: string | null; fase: 'subiendo' | 'lista' | 'error'; progreso: number | null; mensaje?: string }

const BTN = 'flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 text-[13px] font-bold active:scale-[0.98] transition-all disabled:opacity-60'
const CAMPO = 'min-h-11 w-full rounded-xl bg-surface-container-low px-3 text-base md:text-[14px] ring-1 ring-surface-variant/70'
const ROTULO = 'text-[11px] font-bold uppercase tracking-wider text-on-surface-variant'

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
  const [exFoto, setExFoto] = useState<FotoExpress | null>(null)
  const [errorFoto, setErrorFoto] = useState<string | null>(null)
  const cancelarFoto = useRef<AbortController | null>(null)
  const [carrito, setCarrito] = useState<Linea[]>([])
  const [nombre, setNombre] = useState('')
  const [telefono, setTelefono] = useState('')
  const [sugerencias, setSugerencias] = useState<ClienteBasico[]>([])
  const [clienteExistente, setClienteExistente] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [registrada, setRegistrada] = useState<{ id: number; folio: string; cobroId: number | null; inmediata: boolean } | null>(null)
  const [ventaViva, setVentaViva] = useState<Venta | null>(null)
  const [nota, setNota] = useState<string | null>(null)
  const [mostrarCobro, setMostrarCobro] = useState(false)
  const [entrega, setEntrega] = useState<DatosEntrega>(ENTREGA_VACIA)
  const [faltantes, setFaltantes] = useState(false)
  const enCurso = useRef(false)
  const consecutivo = useRef(0)
  const intento = useClaveIntento()
  const ids = { buscar: useId(), express: useId(), guardar: useId(), exNombre: useId(), exPrecio: useId(), exDesglose: useId(), exFoto: useId(), nombre: useId(), tel: useId() }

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

  // Se cancela la subida pendiente al salir de la pantalla.
  useEffect(() => () => cancelarFoto.current?.abort(), [])

  const elegirFoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!TIPOS_FOTO.includes(file.type)) return setErrorFoto('Esa foto no sirve: usa JPG, PNG o WebP. Puedes agregar el arreglo sin foto.')
    if (file.size > MAX_BYTES_FOTO) return setErrorFoto('La foto pesa más de 5 MB. Elige una más ligera o agrega el arreglo sin foto.')
    cancelarFoto.current?.abort()
    const control = new AbortController()
    cancelarFoto.current = control
    const vista = URL.createObjectURL(file)
    setErrorFoto(null)
    setExFoto({ vista, url: null, fase: 'subiendo', progreso: 0 })
    try {
      const url = await uploadProductoImagen(file, (progreso) => setExFoto((f) => (f && f.vista === vista ? { ...f, progreso } : f)), control.signal)
      if (!control.signal.aborted) setExFoto({ vista, url, fase: 'lista', progreso: 100 })
    } catch (err) {
      if (control.signal.aborted) return
      // El error no bloquea: se puede agregar sin foto o reintentar.
      setExFoto(null)
      URL.revokeObjectURL(vista)
      setErrorFoto(mensajeError(err, 'No se pudo subir la foto. Puedes reintentar o agregar el arreglo sin foto.'))
    }
  }

  const quitarFoto = () => {
    cancelarFoto.current?.abort()
    if (exFoto) URL.revokeObjectURL(exFoto.vista)
    setExFoto(null)
    setErrorFoto(null)
  }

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
    if (exFoto?.fase === 'subiendo') return
    if (!exNombre.trim()) return setErrorExpress('Escribe el nombre del arreglo.')
    if (!vistaExpress) return setErrorExpress('Escribe el precio sin IVA, mayor a $0 y con máximo 2 decimales.')
    setErrorExpress(null)
    consecutivo.current += 1
    const foto = exFoto?.fase === 'lista' ? exFoto.url ?? undefined : undefined
    setCarrito((c) => [
      ...c,
      { clave: `e${consecutivo.current}`, express: { nombre: exNombre.trim(), precio: vistaExpress.neto, guardar: guardarInventario, foto }, qty: 1, nota: '' },
    ])
    setExNombre('')
    setExPrecio('')
    if (exFoto) URL.revokeObjectURL(exFoto.vista)
    setExFoto(null)
    setErrorFoto(null)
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
  // La cotización no necesita la foto: solo se manda al registrar la venta.
  const conFoto = (r: RenglonVenta, l: Linea): RenglonVenta =>
    l.express?.foto && r.express ? { ...r, express: { ...r.express, image_url: l.express.foto } } : r
  const { cotizacion, error: errorCotizacion, cargando: cotizando, recargar: recotizar } = useCotizacion(renglones.length ? renglones : null, entrega.modo === 'domicilio' ? 'delivery' : 'pickup')

  // Con "se lo lleva ahora" solo hay pago completo; el anticipo es para entregas posteriores.
  const plan = usePlanPago(cotizacion, entrega.modo === 'ahora')
  const { modalidad } = plan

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
  const registrar = async () => {
    setError(null)
    setNota(null)
    if (!cotizacion || carrito.length === 0) return setError('Agrega al menos un arreglo al carrito.')
    const tel = telefono10(telefono)
    const nom = nombre.trim()
    if (telefono.trim() && !tel) return setError('El teléfono debe tener 10 dígitos.')
    if (Boolean(nom) !== Boolean(tel)) return setError('Para guardar al cliente se necesitan su nombre y su teléfono de 10 dígitos (o deja ambos vacíos).')
    if (modalidad === 'deposit') {
      if (!tel) return setError('Un anticipo necesita el nombre y el teléfono del cliente.')
      if (!plan.anticipoValido) return setError('El anticipo debe ser mayor a $0 y menor al total.')
    }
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
      deposit: plan.deposito,
      items: carrito.map((l, i) => ({ ...conFoto(renglones[i], l), description: l.nota.trim() || undefined })),
      customer: tel ? { name: nom, phone: tel } : undefined,
      charge: { method: 'qr' },
      delivery: entregaParaVenta(entrega),
      expected_total: cotizacion.total,
      // Todo del inventario y se lo lleva ahora (siempre pago completo): al pagarse queda "Entregado".
      immediate_delivery: hayExpress || entrega.modo !== 'ahora' ? undefined : true,
    }

    if (enCurso.current) return
    enCurso.current = true
    setEnviando(true)
    try {
      const res = await crearVenta(body, intento.obtener(body))
      intento.soltar()
      setRegistrada({ id: res.sale.id, folio: res.sale.folio, cobroId: res.payment?.id ?? null, inmediata: body.immediate_delivery === true })
      setVentaViva(res.sale)
      setMostrarCobro(true)
      window.dispatchEvent(new Event('pedidos-updated'))
      cargarInventario()
    } catch (err) {
      setError(mensajeError(err, 'No se pudo registrar la venta.'))
      if (isApiError(err) && (err.code === 'PRICE_CHANGED' || err.code === 'OUT_OF_STOCK')) {
        recotizar()
        cargarInventario()
      }
    } finally {
      enCurso.current = false
      setEnviando(false)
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
    plan.reiniciar()
    setError(null)
    setVentaViva(null)
    cargarInventario()
  }

  // Estado de la venta según el modal de cobro. Sin pago, la venta se cancela y el carrito queda para reintentar.
  const alActualizarVenta = (v: Venta) => {
    setVentaViva(v)
    if (v.status === 'cancelled' && !v.payments.some((p) => p.status === 'paid')) {
      setRegistrada(null)
      setMostrarCobro(false)
      setNota('No se registró la venta porque no se pagó.')
      cargarInventario()
    }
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
            <div className="flex flex-col gap-2">
              <p id={`${ids.exFoto}-t`} className={ROTULO}>Foto del ramo (opcional)</p>
              <div className="flex flex-wrap items-center gap-3">
                {exFoto ? (
                  <img src={exFoto.vista} alt="Vista previa de la foto del ramo" className="h-16 w-16 shrink-0 rounded-xl object-cover ring-1 ring-surface-variant/70" />
                ) : (
                  <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-surface-container text-on-surface-variant"><Icon name="photo_camera" className="text-[26px]" /></span>
                )}
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-secondary-container px-4 text-[13px] font-bold text-on-secondary-container focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary">
                    <Icon name="upload_file" className="text-[18px]" />
                    {exFoto ? 'Cambiar foto' : 'Elegir foto'}
                    <input id={ids.exFoto} type="file" accept="image/jpeg,image/png,image/webp" onChange={elegirFoto} aria-labelledby={`${ids.exFoto}-t`} className="sr-only" />
                  </label>
                  {exFoto && (
                    <button type="button" onClick={quitarFoto} className="min-h-11 rounded-xl bg-surface-container-high px-4 text-[13px] font-bold">
                      {exFoto.fase === 'subiendo' ? 'Cancelar subida' : 'Quitar foto'}
                    </button>
                  )}
                </div>
              </div>
              {exFoto?.fase === 'subiendo' && (
                <div className="flex flex-col gap-1">
                  <label htmlFor={`${ids.exFoto}-p`} className="text-[12px] font-bold text-on-surface">
                    {exFoto.progreso === 100 ? 'Foto enviada, procesando...' : `Subiendo foto${exFoto.progreso !== null ? `: ${exFoto.progreso} %` : '...'}`}
                  </label>
                  <progress id={`${ids.exFoto}-p`} max={100} value={exFoto.progreso ?? undefined} className="barra-subida" />
                </div>
              )}
              {exFoto?.fase === 'lista' && (
                <p role="status" className="flex items-center gap-1.5 text-[12px] font-bold text-tertiary"><Icon name="check_circle" className="text-[16px]" /> Foto lista.</p>
              )}
              {errorFoto && (
                <p role="alert" className="flex items-start gap-1 text-[12px] font-bold text-error"><Icon name="error" className="mt-px text-[15px]" label="Error" />{errorFoto}</p>
              )}
              <p className="text-[12px] text-on-surface-variant">JPG, PNG o WebP, de hasta 5 MB. Puedes agregar el arreglo sin foto.</p>
            </div>
            <Interruptor id={ids.guardar} activo={guardarInventario} onCambiar={setGuardarInventario} texto="Guardar en inventario" ayuda="Apagado: se vende una sola vez y no queda en el catálogo." />
            {errorExpress && <p role="alert" className="text-[12px] font-semibold text-on-error-container">{errorExpress}</p>}
            <button type="submit" disabled={bloqueado || exFoto?.fase === 'subiendo'} className={`${BTN} bg-primary text-on-primary`}>
              <Icon name="add_shopping_cart" className="text-[18px]" /> {exFoto?.fase === 'subiendo' ? 'Subiendo foto...' : 'Agregar al carrito'}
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
                      {l.express?.foto && <img src={l.express.foto} alt={`Foto de ${nombreLinea}`} loading="lazy" className="h-12 w-12 shrink-0 rounded-lg object-cover" />}
                      <div className="min-w-0 flex-1">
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
          <PlanPagoVenta plan={plan} />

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
        {nota && <p role="status" className="rounded-xl bg-surface-container p-3 text-[12px] font-semibold text-on-surface">{nota}</p>}

        {registrada ? (
          <div className="flex flex-col gap-2 rounded-2xl bg-emerald-50 p-4 text-emerald-950 ring-1 ring-emerald-200">
            {ventaViva && Number(ventaViva.amount_paid) > 0 ? (
              <>
                <p role="status" className="text-[14px] font-bold">
                  {registrada.inmediata && ventaViva.status === 'paid' ? 'Venta registrada: pagada y entregada.' : 'Pedido registrado. Lo verás en Pedidos.'}
                </p>
                <p className="text-[12px]">Folio {registrada.folio}</p>
              </>
            ) : (
              <p role="status" className="text-[14px] font-bold">Esperando el pago • folio {registrada.folio}</p>
            )}
            {!(ventaViva && Number(ventaViva.amount_paid) > 0) && registrada.cobroId !== null && (
              <button type="button" onClick={() => setMostrarCobro(true)} className={`${BTN} bg-primary text-on-primary`}>
                <Icon name="qr_code_2" className="text-[18px]" /> Ver pantalla de cobro
              </button>
            )}
            {onVerPedido && ventaViva && Number(ventaViva.amount_paid) > 0 && (
              <button type="button" onClick={() => onVerPedido(registrada.folio)} className={`${BTN} bg-surface-container-lowest text-primary ring-1 ring-primary`}>
                <Icon name="menu_book" className="text-[18px]" /> Ver pedido en Pedidos
              </button>
            )}
            <button type="button" onClick={() => { setNota(null); nuevaVenta() }} className={`${BTN} bg-tertiary text-on-tertiary`}>
              <Icon name="add_shopping_cart" className="text-[18px]" /> Nueva venta
            </button>
          </div>
        ) : (
          <button type="button" disabled={enviando || !cotizacion} onClick={() => registrar()} className={`${BTN} bg-primary text-on-primary shadow-md`}>
            <Icon name={enviando ? 'sync' : 'qr_code_2'} className={`text-[18px] ${enviando ? 'animate-spin' : ''}`} />
            {modalidad === 'deposit' ? 'Cobrar anticipo con QR' : 'Cobrar con QR'}
          </button>
        )}
      </div>

      {registrada && mostrarCobro && (
        <CobroVentaModal ventaId={registrada.id} cobroId={registrada.cobroId} onClose={() => setMostrarCobro(false)} onNuevaVenta={nuevaVenta} cancelarSiNoSePaga onVentaActualizada={alActualizarVenta} />
      )}
    </div>
  )
}
