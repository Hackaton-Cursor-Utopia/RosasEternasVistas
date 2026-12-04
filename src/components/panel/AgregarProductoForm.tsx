import { useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react'
import { createProducto, uploadProductoImagen } from '../../api/products'
import { fetchCatalogos, opcionesActivas, type CatalogosAgrupados } from '../../api/catalogos'
import { mensajeError } from '../../api/client'
import { Icon } from '../ui/Icon'
import { Pestanas } from '../ui/Estados'
import { Inventario } from './Inventario'
import { formatMxnExact } from '../../lib/format'
import { centavosDeTexto, TASA_IVA_SERVIDOR, vistaPreviaIva } from '../../lib/iva'
import type { Producto } from '../../types/models'

type Vista = 'alta' | 'inventario'

type Props = {
  /** Pestaña visible; la controla el panel para que el menú de arriba la siga. */
  vista: Vista
  onVista: (v: Vista) => void
  onSuccess?: (producto: Producto) => void
  onCancel?: () => void
}

const MAX_BYTES = 5 * 1024 * 1024
const TIPOS = ['image/jpeg', 'image/png', 'image/webp']

export function AgregarProductoForm({ vista, onVista: setVista, onSuccess, onCancel }: Props) {
  return (
    <div className="flex flex-col gap-5 pb-8">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-headline text-xl font-bold text-on-surface">Arreglos del atelier</h2>
          <p className="text-[12px] text-on-surface-variant">Da de alta arreglos nuevos o revisa y ajusta lo que ya está en el inventario.</p>
        </div>
        {onCancel && (
          <button type="button" onClick={onCancel} className="min-h-11 shrink-0 rounded-xl px-3 text-[12px] font-bold text-on-surface-variant hover:text-primary">
            Cerrar
          </button>
        )}
      </div>

      <Pestanas
        base="arreglos"
        etiqueta="Alta o inventario"
        valor={vista}
        onCambiar={setVista}
        opciones={[
          { id: 'alta', texto: 'Agregar arreglo' },
          { id: 'inventario', texto: 'Inventario' },
        ]}
      >
        {vista === 'alta' ? (
          <FormularioArreglo onSuccess={onSuccess} verInventario={() => setVista('inventario')} />
        ) : (
          <Inventario onAgregar={() => setVista('alta')} />
        )}
      </Pestanas>
    </div>
  )
}

type Campo = 'nombre' | 'precio' | 'stock' | 'piezas'
type Subida =
  | { fase: 'ninguna' }
  | { fase: 'subiendo'; progreso: number | null }
  | { fase: 'lista'; url: string }
  | { fase: 'error'; mensaje: string }

function FormularioArreglo({ onSuccess, verInventario }: { onSuccess?: (p: Producto) => void; verInventario: () => void }) {
  const [nombre, setNombre] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [precio, setPrecio] = useState('')
  const [stock, setStock] = useState('1')
  const [piezas, setPiezas] = useState('12')
  const [esTemporada, setEsTemporada] = useState(false)
  const [ocasion, setOcasion] = useState('')
  const [coleccion, setColeccion] = useState('')
  const [tocados, setTocados] = useState<Partial<Record<Campo, boolean>>>({})
  const [intento, setIntento] = useState(false)

  const [archivo, setArchivo] = useState<{ nombre: string; vista: string } | null>(null)
  const [subida, setSubida] = useState<Subida>({ fase: 'ninguna' })
  const cancelarSubida = useRef<AbortController | null>(null)

  const [catalogos, setCatalogos] = useState<CatalogosAgrupados | null>(null)
  const [errorOpciones, setErrorOpciones] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null)
  const [creado, setCreado] = useState<{ producto: Producto; previa: ReturnType<typeof vistaPreviaIva> } | null>(null)
  const enCurso = useRef(false)
  const refs = useRef<Partial<Record<Campo, HTMLInputElement | null>>>({})
  const ids = { nombre: useId(), descripcion: useId(), precio: useId(), stock: useId(), piezas: useId(), temporada: useId(), ocasion: useId(), coleccion: useId(), foto: useId(), aviso: useId() }

  const cargarOpciones = () =>
    fetchCatalogos().then(
      (datos) => {
        setCatalogos(datos)
        setErrorOpciones(null)
      },
      (err: unknown) => setErrorOpciones(mensajeError(err, 'No se pudieron cargar las ocasiones y colecciones.')),
    )

  useEffect(() => {
    void cargarOpciones()
    return () => cancelarSubida.current?.abort()
  }, [])

  // La vista previa local de la foto es una URL temporal: se libera al cambiarla o al salir.
  useEffect(() => {
    const vista = archivo?.vista
    return () => {
      if (vista) URL.revokeObjectURL(vista)
    }
  }, [archivo])

  const ocasiones = opcionesActivas(catalogos?.Ocasiones)
  const colecciones = opcionesActivas(catalogos?.Colecciones)
  const ocasionElegida = ocasiones.some((o) => o.clave === ocasion) ? ocasion : (ocasiones[0]?.clave ?? 'todas')
  const coleccionElegida = colecciones.some((c) => c.clave === coleccion) ? coleccion : (colecciones[0]?.clave ?? '')

  const errores = useMemo(() => {
    const e: Partial<Record<Campo, string>> = {}
    if (!nombre.trim()) e.nombre = 'Escribe el nombre del arreglo.'
    if (!precio.trim()) e.precio = 'Escribe el precio sin IVA.'
    else if (centavosDeTexto(precio) === null) e.precio = 'Usa un monto mayor a $0 con hasta 2 decimales, por ejemplo 301.72.'
    const s = Number(stock)
    if (stock.trim() === '') e.stock = 'Escribe cuántas piezas hay (0 si no hay).'
    else if (!Number.isInteger(s) || s < 0) e.stock = 'Usa un número entero de 0 en adelante.'
    const n = Number(piezas)
    if (piezas.trim() === '' || !Number.isInteger(n) || n < 1) e.piezas = 'Escribe cuántas rosas lleva (1 o más).'
    return e
  }, [nombre, precio, stock, piezas])

  const vista = vistaPreviaIva(precio)
  const mostrar = (c: Campo) => ((intento || tocados[c]) && errores[c] ? errores[c] : undefined)
  const tocar = (c: Campo) => () => setTocados((t) => ({ ...t, [c]: true }))

  const elegirFoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!TIPOS.includes(file.type)) {
      setSubida({ fase: 'error', mensaje: 'Esa foto no sirve: usa JPG, PNG o WebP.' })
      return
    }
    if (file.size > MAX_BYTES) {
      setSubida({ fase: 'error', mensaje: 'La foto pesa más de 5 MB. Elige una más ligera.' })
      return
    }
    cancelarSubida.current?.abort()
    const control = new AbortController()
    cancelarSubida.current = control
    setArchivo({ nombre: file.name, vista: URL.createObjectURL(file) })
    setSubida({ fase: 'subiendo', progreso: 0 })
    try {
      const url = await uploadProductoImagen(file, (progreso) => setSubida({ fase: 'subiendo', progreso }), control.signal)
      if (!control.signal.aborted) setSubida({ fase: 'lista', url })
    } catch (err) {
      if (control.signal.aborted) return
      setSubida({ fase: 'error', mensaje: mensajeError(err, 'No se pudo subir la foto. Revisa tu conexión e inténtalo de nuevo.') })
    }
  }

  const quitarFoto = () => {
    cancelarSubida.current?.abort()
    setArchivo(null)
    setSubida({ fase: 'ninguna' })
  }

  const guardar = async (ev: FormEvent) => {
    ev.preventDefault()
    setIntento(true)
    setErrorGeneral(null)
    const primero = (['nombre', 'precio', 'stock', 'piezas'] as const).find((c) => errores[c])
    if (primero) {
      refs.current[primero]?.focus()
      return
    }
    if (subida.fase === 'subiendo') {
      setErrorGeneral('Espera a que termine de subir la foto.')
      return
    }
    if (enCurso.current) return
    enCurso.current = true
    setGuardando(true)
    const existencias = Number(stock)
    try {
      const producto = await createProducto({
        nombre: nombre.trim(),
        descripcion: descripcion.trim(),
        precioSinIva: precio.trim(),
        esTemporada,
        piezas: Number(piezas),
        ocasion: ocasionElegida,
        coleccion: coleccionElegida,
        image_url: subida.fase === 'lista' ? subida.url : null,
        estado: existencias === 0 ? 'agotado' : 'activo',
        stock: existencias,
      })
      setCreado({ producto, previa: vista })
      window.dispatchEvent(new Event('catalogo-updated'))
      onSuccess?.(producto)
    } catch (err) {
      setErrorGeneral(mensajeError(err, 'No se pudo guardar el arreglo. Inténtalo de nuevo.'))
    } finally {
      enCurso.current = false
      setGuardando(false)
    }
  }

  const reiniciar = () => {
    cancelarSubida.current?.abort()
    setNombre('')
    setDescripcion('')
    setPrecio('')
    setStock('1')
    setPiezas('12')
    setEsTemporada(false)
    setTocados({})
    setIntento(false)
    setArchivo(null)
    setSubida({ fase: 'ninguna' })
    setErrorGeneral(null)
    setCreado(null)
  }

  if (creado) return <Guardado {...creado} reiniciar={reiniciar} verInventario={verInventario} />

  const caja = (c: Campo) =>
    `mt-1 min-h-11 w-full rounded-xl bg-surface-container-low px-3.5 text-[14px] text-on-surface outline-none ring-1 focus:ring-2 ${
      mostrar(c) ? 'ring-2 ring-error' : 'ring-surface-variant/70 focus:ring-primary'
    }`
  const rotulo = 'text-[12px] font-bold text-on-surface-variant'
  const textoError = (c: Campo) =>
    mostrar(c) && (
      <p id={`${ids[c]}-error`} className="mt-1 flex items-start gap-1 text-[12px] font-bold text-error">
        <Icon name="error" className="mt-px text-[15px]" label="Error" />
        {mostrar(c)}
      </p>
    )
  const atributos = (c: Campo) => ({
    ref: (el: HTMLInputElement | null) => {
      refs.current[c] = el
    },
    'aria-invalid': mostrar(c) ? (true as const) : undefined,
    'aria-describedby': mostrar(c) ? `${ids[c]}-error` : undefined,
    onBlur: tocar(c),
  })

  return (
    <form onSubmit={guardar} noValidate className="flex flex-col gap-5">
      {errorGeneral && (
        <p role="alert" className="rounded-xl bg-error-container p-3.5 text-[13px] font-semibold text-on-error-container">{errorGeneral}</p>
      )}
      {intento && Object.keys(errores).length > 0 && (
        <p role="alert" className="rounded-xl bg-error-container p-3.5 text-[13px] font-semibold text-on-error-container">
          Faltan datos: revisa los campos marcados en rojo.
        </p>
      )}

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Foto con vista previa y barra de carga */}
        <section aria-labelledby={`${ids.foto}-t`} className="flex flex-col gap-3 rounded-2xl bg-surface-container-lowest p-5 shadow-sm ring-1 ring-surface-variant/60 lg:col-span-5">
          <h3 id={`${ids.foto}-t`} className="text-[12px] font-bold uppercase tracking-wider text-on-surface-variant">Foto del arreglo</h3>
          <div className="relative mx-auto flex aspect-[4/5] w-full max-w-xs items-center justify-center overflow-hidden rounded-2xl bg-surface-container ring-1 ring-surface-variant/80">
            {archivo ? (
              <img src={archivo.vista} alt={`Vista previa de ${archivo.nombre}`} className="h-full w-full object-cover" />
            ) : (
              <div className="flex flex-col items-center gap-1 p-4 text-center text-on-surface-variant">
                <Icon name="photo_camera" className="text-[36px]" />
                <span className="text-[12px] font-bold">Aún no hay foto</span>
                <span className="text-[12px]">Se mostrará en vertical, 4:5.</span>
              </div>
            )}
          </div>

          {subida.fase === 'subiendo' && (
            <div className="flex flex-col gap-1">
              <label htmlFor={`${ids.foto}-p`} className="text-[12px] font-bold text-on-surface">
                {subida.progreso === 100
                  ? 'Foto enviada, procesando...'
                  : `Subiendo foto${subida.progreso !== null ? `: ${subida.progreso} %` : '...'}`}
              </label>
              {/* Barra nativa: sin `value` es indeterminada hasta que el navegador conoce el avance. */}
              <progress id={`${ids.foto}-p`} max={100} value={subida.progreso ?? undefined} className="barra-subida" />
            </div>
          )}
          {subida.fase === 'lista' && (
            <p role="status" className="flex items-center gap-1.5 text-[12px] font-bold text-tertiary">
              <Icon name="check_circle" className="text-[16px]" /> Foto subida. Ya puedes guardar.
            </p>
          )}
          {subida.fase === 'error' && (
            <p role="alert" className="flex items-start gap-1 text-[12px] font-bold text-error">
              <Icon name="error" className="mt-px text-[15px]" label="Error" />
              {subida.mensaje}
            </p>
          )}

          <p className="text-[12px] text-on-surface-variant">JPG, PNG o WebP, de hasta 5 MB. La foto es opcional.</p>
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-secondary-container px-4 text-[13px] font-bold text-on-secondary-container focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary">
              <Icon name="upload_file" className="text-[18px]" />
              {archivo ? 'Cambiar foto' : 'Elegir foto'}
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={elegirFoto} className="sr-only" />
            </label>
            {archivo && (
              <button type="button" onClick={quitarFoto} className="min-h-11 rounded-xl bg-surface-container-high px-4 text-[13px] font-bold">
                {subida.fase === 'subiendo' ? 'Cancelar subida' : 'Quitar foto'}
              </button>
            )}
          </div>
        </section>

        {/* Datos */}
        <section className="flex flex-col gap-4 rounded-2xl bg-surface-container-lowest p-5 shadow-sm ring-1 ring-surface-variant/60 lg:col-span-7">
          <div>
            <label htmlFor={ids.nombre} className={rotulo}>Nombre del arreglo <span className="text-error">*</span></label>
            <input id={ids.nombre} type="text" autoComplete="off" enterKeyHint="next" required value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej. Ramo Noche y Pasión" className={caja('nombre')} {...atributos('nombre')} />
            {textoError('nombre')}
          </div>

          <div>
            <label htmlFor={ids.descripcion} className={rotulo}>Descripción</label>
            <textarea id={ids.descripcion} rows={3} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} placeholder="Ej. 12 rosas de satín, envoltura multicapa marfil" className="mt-1 w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-[14px] ring-1 ring-surface-variant/70 focus:ring-2 focus:ring-primary" />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={ids.precio} className={rotulo}>Precio sin IVA (MXN) <span className="text-error">*</span></label>
              <input id={ids.precio} type="text" inputMode="decimal" autoComplete="off" required value={precio} onChange={(e) => setPrecio(e.target.value)} placeholder="Ej. 300.00" className={`${caja('precio')} font-bold tabular-nums`} {...atributos('precio')} />
              {textoError('precio')}
            </div>
            <div>
              <label htmlFor={ids.stock} className={rotulo}>Piezas en existencia <span className="text-error">*</span></label>
              <input id={ids.stock} type="number" inputMode="numeric" min={0} step={1} required value={stock} onChange={(e) => setStock(e.target.value)} className={`${caja('stock')} font-bold`} {...atributos('stock')} />
              {textoError('stock')}
              {!mostrar('stock') && <p className="mt-1 text-[12px] text-on-surface-variant">Con 0 se guarda como sin stock.</p>}
            </div>
          </div>

          {/* IVA y total en vivo: solo lectura, calculados en el navegador como referencia */}
          <div role="group" aria-labelledby={`${ids.aviso}-t`} className="rounded-2xl border border-tertiary/30 bg-tertiary-fixed/20 p-4">
            <h3 id={`${ids.aviso}-t`} className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wider text-tertiary">
              <Icon name="calculate" className="text-[16px]" /> Vista previa del IVA (solo lectura)
            </h3>
            {vista ? (
              <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-[14px]">
                <dt>Precio sin IVA</dt><dd className="text-right font-semibold tabular-nums">{formatMxnExact(vista.neto)}</dd>
                <dt>IVA ({vista.tasaPorcentaje} %)</dt><dd className="text-right font-semibold tabular-nums">{formatMxnExact(vista.iva)}</dd>
                <dt className="font-bold">Total con IVA</dt><dd className="text-right text-[16px] font-bold tabular-nums">{formatMxnExact(vista.total)}</dd>
              </dl>
            ) : (
              <p className="mt-2 text-[13px] text-on-surface-variant">Escribe el precio sin IVA para ver el IVA y el total.</p>
            )}
            <p className="mt-2 text-[12px] text-on-surface-variant">
              Es solo una referencia con IVA de {TASA_IVA_SERVIDOR} % y redondeo por renglón. El servidor valida y calcula el precio oficial al guardar; ese es el que vale.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={ids.piezas} className={rotulo}>Cantidad de rosas <span className="text-error">*</span></label>
              <input id={ids.piezas} type="number" inputMode="numeric" min={1} step={1} required value={piezas} onChange={(e) => setPiezas(e.target.value)} className={`${caja('piezas')} font-bold`} {...atributos('piezas')} />
              {textoError('piezas')}
            </div>
            <div className="flex items-end">
              <label htmlFor={ids.temporada} className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl bg-surface-container-low px-3.5 text-[14px] font-bold ring-1 ring-surface-variant/70">
                <input id={ids.temporada} type="checkbox" checked={esTemporada} onChange={(e) => setEsTemporada(e.target.checked)} className="size-5 accent-primary" />
                Arreglo de temporada
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={ids.ocasion} className={rotulo}>Ocasión</label>
              <select id={ids.ocasion} value={ocasionElegida} onChange={(e) => setOcasion(e.target.value)} disabled={!catalogos} className="mt-1 min-h-11 w-full rounded-xl bg-surface-container-low px-3 text-[14px] font-semibold ring-1 ring-surface-variant/70">
                {!catalogos && <option>{errorOpciones ? 'No se pudo cargar' : 'Cargando...'}</option>}
                {catalogos && ocasiones.length === 0 && <option value="todas">Sin ocasiones registradas</option>}
                {ocasiones.map((o) => <option key={o.clave} value={o.clave}>{o.nombre}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor={ids.coleccion} className={rotulo}>Colección</label>
              <select id={ids.coleccion} value={coleccionElegida} onChange={(e) => setColeccion(e.target.value)} disabled={!catalogos} className="mt-1 min-h-11 w-full rounded-xl bg-surface-container-low px-3 text-[14px] font-semibold ring-1 ring-surface-variant/70">
                {!catalogos && <option>{errorOpciones ? 'No se pudo cargar' : 'Cargando...'}</option>}
                {catalogos && colecciones.length === 0 && <option value="">Sin colecciones registradas</option>}
                {colecciones.map((c) => <option key={c.clave} value={c.clave}>{c.nombre}</option>)}
              </select>
            </div>
          </div>
          {errorOpciones && (
            <p role="alert" className="rounded-xl bg-error-container p-3 text-[12px] font-semibold text-on-error-container">
              {errorOpciones}{' '}
              <button type="button" onClick={() => void cargarOpciones()} className="font-bold underline">Reintentar</button>
            </p>
          )}

          <button type="submit" disabled={guardando || subida.fase === 'subiendo'} className="mt-1 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-[15px] font-bold text-on-primary shadow-md disabled:opacity-60">
            <Icon name={guardando ? 'sync' : 'save'} className={`text-[19px] ${guardando ? 'animate-spin' : ''}`} />
            {guardando ? 'Guardando...' : subida.fase === 'subiendo' ? 'Subiendo la foto...' : 'Guardar arreglo'}
          </button>
        </section>
      </div>
    </form>
  )
}

function Fila({ t, children, fuerte }: { t: string; children: ReactNode; fuerte?: boolean }) {
  return (
    <>
      <dt className={fuerte ? 'font-bold' : ''}>{t}</dt>
      <dd className={`text-right tabular-nums ${fuerte ? 'font-bold' : 'font-semibold'}`}>{children}</dd>
    </>
  )
}

/** Confirmación: muestra lo que el servidor guardó, no la vista previa. */
function Guardado({ producto, previa, reiniciar, verInventario }: { producto: Producto; previa: ReturnType<typeof vistaPreviaIva>; reiniciar: () => void; verInventario: () => void }) {
  const agotado = producto.estado === 'agotado' || producto.stock === 0
  const delServidor = producto.precioSinIva && producto.ivaMonto && producto.precioFinal
  const distinto = Boolean(previa && delServidor && previa.total !== producto.precioFinal)
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-4 rounded-2xl bg-surface-container-lowest p-6 text-center shadow-sm ring-1 ring-surface-variant/60">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-tertiary-fixed/50 text-tertiary">
        <Icon name="check_circle" className="text-[32px]" />
      </div>
      <div role="status">
        <h3 className="font-headline text-2xl font-bold text-on-surface">{producto.nombre}</h3>
        <p className="mt-1 text-[13px] text-on-surface-variant">
          Arreglo guardado{agotado ? ' como sin stock' : ` con ${producto.stock} ${producto.stock === 1 ? 'pieza' : 'piezas'}`}
          {producto.esTemporada ? ' y marcado de temporada' : ''}.
        </p>
      </div>
      {producto.image_url && <img src={producto.image_url} alt={`Foto de ${producto.nombre}`} className="aspect-[4/5] w-40 rounded-2xl object-cover shadow-md" />}
      <dl className="grid w-full grid-cols-[1fr_auto] gap-x-4 gap-y-1 rounded-2xl bg-surface-container-low p-4 text-left text-[14px]">
        {delServidor ? (
          <>
            <Fila t="Precio sin IVA">{formatMxnExact(producto.precioSinIva!)}</Fila>
            <Fila t="IVA">{formatMxnExact(producto.ivaMonto!)}</Fila>
            <Fila t="Total con IVA" fuerte>{formatMxnExact(producto.precioFinal!)}</Fila>
          </>
        ) : (
          <Fila t="Precio con IVA" fuerte>{formatMxnExact(producto.precioUnitario)}</Fila>
        )}
      </dl>
      <p className="text-[12px] text-on-surface-variant">Montos calculados y guardados por el servidor.</p>
      {distinto && (
        <p role="alert" className="rounded-xl bg-amber-100 p-3 text-[12px] font-semibold text-amber-950">
          El servidor calculó un total distinto al de la vista previa ({formatMxnExact(previa!.total)}). Vale el del servidor.
        </p>
      )}
      <div className="flex w-full gap-3">
        <button type="button" onClick={reiniciar} className="min-h-12 flex-1 rounded-xl bg-primary text-[13px] font-bold text-on-primary">Agregar otro</button>
        <button type="button" onClick={verInventario} className="min-h-12 flex-1 rounded-xl bg-surface-container-high text-[13px] font-bold">Ver inventario</button>
      </div>
    </div>
  )
}
