import { useEffect, useId, useMemo, useState } from 'react'
import { Icon } from '../ui/Icon'
import { Modal } from '../ui/Modal'
import { registrarVentaOtroMedio } from '../../api/ventaRapida'
import { Cargando, ErrorBloque, Vacio } from '../ui/Estados'
import { actualizarProducto, fetchProductos, type CambiosProducto } from '../../api/products'
import { fetchCatalogos } from '../../api/catalogos'
import { useConsulta } from '../../hooks/useConsulta'
import { useListaViva } from '../../hooks/useListaViva'
import { mensajeError } from '../../api/client'
import { formatMxn } from '../../lib/format'
import type { Producto } from '../../types/models'

type FiltroStock = 'todos' | 'con-stock' | 'sin-stock'
type FiltroTemporada = 'todas' | 'temporada' | 'regulares'

const sinExistencias = (p: Producto) => p.estado === 'inactivo' || p.estado === 'agotado' || p.stock === 0

/** Quita acentos y mayúsculas para que "cafe" encuentre "Café". */
const normalizar = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

type Props = { onAgregar?: () => void; onEditar?: (p: Producto) => void }

/** Inventario: foto, nombre, precio con IVA, stock y etiqueta de temporada, con buscador y filtros. */
export function Inventario({ onAgregar, onEditar }: Props) {
  const { dato: lista, error: errorCarga, refrescar } = useListaViva('inventario', fetchProductos, 60000)
  const { dato: catalogos } = useConsulta('inventario-ocasiones', fetchCatalogos, () => null)
  // Los nombres de las ocasiones son un adorno: si fallan, se muestra la clave.
  const etiquetasOcasion = Object.fromEntries((catalogos?.Ocasiones ?? []).map((o) => [o.clave, o.nombre]))
  const [busqueda, setBusqueda] = useState('')
  const [stock, setStock] = useState<FiltroStock>('todos')
  const [temporada, setTemporada] = useState<FiltroTemporada>('todas')
  const [aviso, setAviso] = useState<string | null>(null)
  const [errorAccion, setErrorAccion] = useState<string | null>(null)
  const [vendiendo, setVendiendo] = useState<Producto | null>(null)
  const [errorVenta, setErrorVenta] = useState<string | null>(null)
  const [registrando, setRegistrando] = useState(false)
  const idBusqueda = useId()
  const idTemporada = useId()

  useEffect(() => {
    window.addEventListener('catalogo-updated', refrescar)
    return () => window.removeEventListener('catalogo-updated', refrescar)
  }, [refrescar])

  const guardar = async (id: string, cambios: CambiosProducto, texto: string) => {
    setErrorAccion(null)
    try {
      await actualizarProducto(id, cambios)
      refrescar()
      setAviso(texto)
      setTimeout(() => setAviso(null), 3500)
    } catch (err) {
      setErrorAccion(mensajeError(err, 'No se pudo guardar el cambio.'))
    }
  }

  const alternarAgotado = (p: Producto) => {
    if (!sinExistencias(p)) {
      void guardar(p.id, { estado: 'agotado' }, `"${p.nombre}" marcado como sin stock.`)
      return
    }
    let existencias = p.stock
    if (existencias <= 0) {
      const respuesta = window.prompt(`¿Cuántas piezas de "${p.nombre}" hay disponibles?`, '1')
      if (respuesta === null) return
      existencias = Number(respuesta)
      if (!Number.isInteger(existencias) || existencias <= 0) {
        setErrorAccion('Escribe un número entero de piezas mayor que cero.')
        return
      }
    }
    void guardar(p.id, { estado: 'activo', stock: existencias }, `"${p.nombre}" disponible de nuevo.`)
  }

  const cambiarStock = (p: Producto, texto: string) => {
    const nuevo = Number(texto)
    if (texto === '' || !Number.isInteger(nuevo) || nuevo < 0 || nuevo === p.stock) return
    void guardar(p.id, { stock: nuevo }, `Existencias de "${p.nombre}": ${nuevo}.`)
  }

  const cerrarVenta = () => {
    if (registrando) return
    setVendiendo(null)
    setErrorVenta(null)
  }

  const confirmarVenta = async () => {
    if (!vendiendo || registrando) return
    setRegistrando(true)
    setErrorVenta(null)
    try {
      await registrarVentaOtroMedio(vendiendo.id)
      setVendiendo(null)
      refrescar()
      setAviso('Venta registrada')
      setTimeout(() => setAviso(null), 3500)
    } catch (err) {
      setErrorVenta(mensajeError(err, 'No se pudo registrar la venta. Inténtalo de nuevo.'))
    } finally {
      setRegistrando(false)
    }
  }

  const visibles = useMemo(() => {
    const q = normalizar(busqueda.trim())
    return (lista ?? []).filter((p) => {
      if (stock === 'con-stock' && sinExistencias(p)) return false
      if (stock === 'sin-stock' && !sinExistencias(p)) return false
      if (temporada === 'temporada' && !p.esTemporada) return false
      if (temporada === 'regulares' && p.esTemporada) return false
      return !q || normalizar(`${p.nombre} ${p.sku} ${p.descripcion}`).includes(q)
    })
  }, [lista, busqueda, stock, temporada])

  const total = lista?.length ?? 0
  const agotados = (lista ?? []).filter(sinExistencias).length
  const hayFiltros = busqueda.trim() !== '' || stock !== 'todos' || temporada !== 'todas'
  const limpiar = () => {
    setBusqueda('')
    setStock('todos')
    setTemporada('todas')
  }

  const chip = (activo: boolean) =>
    `min-h-11 rounded-full px-4 text-[12px] font-bold transition-colors ${
      activo ? 'bg-primary text-on-primary shadow-sm' : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
    }`

  return (
    <section aria-labelledby="inventario-titulo" className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="inventario-titulo" className="font-headline text-xl font-bold text-primary">Inventario</h2>
          <p className="text-[12px] text-on-surface-variant">Precios con IVA incluido, tal como los guarda el servidor.</p>
        </div>
        {onAgregar && (
          <button type="button" onClick={onAgregar} className="flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-4 text-[13px] font-bold text-on-primary shadow-sm active:scale-[0.98]">
            <Icon name="add" className="text-[18px]" />
            Agregar arreglo
          </button>
        )}
      </header>

      {errorAccion && <p role="alert" className="rounded-xl bg-error-container p-3 text-[12px] font-bold text-on-error-container">{errorAccion}</p>}
      {aviso && (
        <p role="status" className="flex items-center gap-2 rounded-xl bg-tertiary-fixed/40 p-3 text-[12px] font-bold text-tertiary">
          <Icon name="info" className="text-[17px]" />
          {aviso}
        </p>
      )}

      <div className="flex flex-col gap-3 rounded-2xl bg-surface-container-lowest p-3.5 shadow-sm ring-1 ring-surface-variant/60">
        <div>
          <label htmlFor={idBusqueda} className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Buscar arreglo</label>
          <div className="mt-1 flex items-center gap-2 rounded-xl bg-surface-container-low px-3.5 ring-1 ring-surface-variant/70 focus-within:ring-2 focus-within:ring-primary">
            <Icon name="search" className="text-[18px] text-primary" />
            <input
              id={idBusqueda}
              type="search"
              enterKeyHint="search"
              autoComplete="off"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Nombre, clave o descripción"
              className="min-h-11 w-full bg-transparent text-[14px] outline-none"
            />
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <fieldset className="flex flex-wrap gap-1.5">
            <legend className="mb-1 text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Existencias</legend>
            <button type="button" aria-pressed={stock === 'todos'} onClick={() => setStock('todos')} className={chip(stock === 'todos')}>
              Todos ({lista ? total : '—'})
            </button>
            <button type="button" aria-pressed={stock === 'con-stock'} onClick={() => setStock('con-stock')} className={chip(stock === 'con-stock')}>
              Con stock ({lista ? total - agotados : '—'})
            </button>
            <button type="button" aria-pressed={stock === 'sin-stock'} onClick={() => setStock('sin-stock')} className={chip(stock === 'sin-stock')}>
              Sin stock ({lista ? agotados : '—'})
            </button>
          </fieldset>

          <div className="sm:w-56">
            <label htmlFor={idTemporada} className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Temporada</label>
            <select
              id={idTemporada}
              value={temporada}
              onChange={(e) => setTemporada(e.target.value as FiltroTemporada)}
              className="mt-1 min-h-11 w-full rounded-xl bg-surface-container-low px-3 text-[13px] font-semibold ring-1 ring-surface-variant/70"
            >
              <option value="todas">Todas</option>
              <option value="temporada">De temporada</option>
              <option value="regulares">Sin temporada</option>
            </select>
          </div>
        </div>
      </div>

      {errorCarga && !lista ? (
        <ErrorBloque mensaje={errorCarga} onReintentar={refrescar} />
      ) : !lista ? (
        <Cargando texto="Cargando inventario..." />
      ) : total === 0 ? (
        <div className="flex flex-col items-center gap-3">
          <Vacio icono="inventory_2" titulo="Todavía no hay arreglos" texto="Da de alta el primero para verlo aquí y venderlo." />
          {onAgregar && (
            <button type="button" onClick={onAgregar} className="min-h-12 rounded-xl bg-primary px-5 text-[13px] font-bold text-on-primary">
              Dar de alta un arreglo
            </button>
          )}
        </div>
      ) : (
        <>
          {errorCarga && <p role="status" className="text-[12px] font-semibold text-on-error-container">{errorCarga} Mostrando los últimos datos.</p>}
          <p role="status" className="text-[12px] text-on-surface-variant">
            {visibles.length === total ? `${total} arreglos.` : `${visibles.length} de ${total} arreglos.`}
          </p>
          {visibles.length === 0 ? (
            <div className="flex flex-col items-center gap-3">
              <Vacio icono="search_off" titulo="Ningún arreglo coincide" texto="Prueba con otra palabra o quita algún filtro." />
              {hayFiltros && (
                <button type="button" onClick={limpiar} className="min-h-11 rounded-xl bg-surface-container-high px-4 text-[13px] font-bold">
                  Quitar filtros
                </button>
              )}
            </div>
          ) : (
            <ul className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
              {visibles.map((p) => (
                <TarjetaArreglo
                  key={p.id}
                  p={p}
                  ocasion={etiquetasOcasion[p.ocasion] ?? ''}
                  onStock={(texto) => cambiarStock(p, texto)}
                  onAlternar={() => alternarAgotado(p)}
                  onEditar={onEditar ? () => onEditar(p) : undefined}
                  onVender={() => setVendiendo(p)}
                />
              ))}
            </ul>
          )}
        </>
      )}
      {vendiendo && (
        <Modal onClose={cerrarVenta} labelledBy="venta-otro-medio-titulo" className="items-center justify-center p-4 backdrop:bg-black/50">
          <div className="flex max-h-full w-full max-w-md flex-col gap-4 overflow-y-auto rounded-2xl bg-surface-container-lowest p-5 shadow-xl">
            <h2 id="venta-otro-medio-titulo" className="font-headline text-lg font-bold text-on-surface">
              ¿Registrar la venta de {vendiendo.nombre}?
            </h2>
            <p className="text-[13px] text-on-surface-variant">
              Se registra como pagada por otro medio (no CoDi) y baja 1 pieza del inventario.
            </p>
            {errorVenta && <p role="alert" className="rounded-xl bg-error-container p-3 text-[12px] font-bold text-on-error-container">{errorVenta}</p>}
            <div className="flex gap-3">
              <button type="button" onClick={cerrarVenta} disabled={registrando} className="min-h-12 flex-1 rounded-xl bg-surface-container-high text-[13px] font-bold disabled:opacity-60">
                Cancelar
              </button>
              <button type="button" onClick={() => void confirmarVenta()} disabled={registrando} className="min-h-12 flex-1 rounded-xl bg-primary text-[13px] font-bold text-on-primary disabled:opacity-60">
                {registrando ? 'Registrando...' : 'Sí, registrar venta'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  )
}

function TarjetaArreglo({ p, ocasion, onStock, onAlternar, onEditar, onVender }: { p: Producto; ocasion: string; onStock: (texto: string) => void; onAlternar: () => void; onEditar?: () => void; onVender: () => void }) {
  const inactivo = p.estado === 'inactivo'
  const agotado = sinExistencias(p)
  const idStock = useId()
  return (
    <li className="flex flex-col gap-3 rounded-2xl bg-surface-container-lowest p-3.5 shadow-sm ring-1 ring-surface-variant/60">
      <div className="flex gap-3">
        <div className="relative aspect-[4/5] w-24 shrink-0 overflow-hidden rounded-xl bg-surface-container">
          {p.image_url ? (
            <img src={p.image_url} alt={`Foto de ${p.nombre}`} loading="lazy" className={`h-full w-full object-cover ${agotado ? 'grayscale contrast-75' : ''}`} />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-1 text-[11px] font-semibold text-on-surface-variant">
              <Icon name="image_not_supported" className="text-[22px]" />
              Sin foto
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-primary">{p.sku || 'Sin clave'}</span>
            {p.esTemporada && (
              <span className="inline-flex items-center gap-1 rounded-full bg-secondary-container px-2 py-0.5 text-[11px] font-bold text-on-secondary-container">
                <Icon name="event" className="text-[12px]" />
                Temporada
              </span>
            )}
          </div>
          <h3 className="font-headline text-[15px] font-bold leading-tight text-on-surface">{p.nombre}</h3>
          <p className="text-[12px] text-on-surface-variant">
            {p.piezas} rosas{ocasion ? ` • ${ocasion}` : ''}
          </p>
          <p className="mt-auto text-[16px] font-bold tabular-nums text-on-surface">
            {formatMxn(p.precioFinal ?? p.precioUnitario)}
            <span className="ml-1 text-[11px] font-semibold text-on-surface-variant">con IVA</span>
          </p>
          <span
            className={`inline-flex w-fit items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              agotado ? 'bg-error-container text-on-error-container' : 'bg-emerald-100 text-emerald-900'
            }`}
          >
            <Icon name={agotado ? 'do_not_disturb_on' : 'check_circle'} className="text-[13px]" />
            {inactivo ? 'Inactivo' : agotado ? 'Sin stock' : `${p.stock} en stock`}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-surface-variant/50 pt-2.5">
        {!agotado ? (
          <div className="flex items-center gap-1.5">
            <label htmlFor={idStock} className="text-[12px] font-bold text-on-surface-variant">Existencias</label>
            <input
              id={idStock}
              type="number"
              inputMode="numeric"
              min={0}
              key={p.stock}
              defaultValue={p.stock}
              // Se guarda al salir del campo o con Enter, no en cada tecla.
              onBlur={(e) => onStock(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur()
              }}
              className="min-h-11 w-20 rounded-lg bg-surface-container-low px-2 text-center text-[14px] font-bold ring-1 ring-surface-variant"
            />
          </div>
        ) : (
          <span className="text-[12px] text-on-surface-variant">{inactivo ? 'No se muestra en la tienda.' : 'Aviso por WhatsApp en la tienda.'}</span>
        )}
        <button
          type="button"
          onClick={onAlternar}
          className={`flex min-h-11 items-center gap-1.5 rounded-xl px-3.5 text-[12px] font-bold ${
            agotado ? 'bg-emerald-800 text-white' : 'bg-error-container text-on-error-container'
          }`}
        >
          <Icon name={agotado ? 'check_circle' : 'do_not_disturb_on'} className="text-[15px]" />
          {agotado ? 'Marcar disponible' : 'Marcar sin stock'}
        </button>
        <div className="flex w-full flex-wrap gap-2">
          {onEditar && (
            <button type="button" onClick={onEditar} className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-primary/30 bg-surface-container-lowest px-3.5 text-[12px] font-bold text-primary">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 fill-none stroke-current" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
              </svg>
              Editar
            </button>
          )}
          {!agotado && p.stock > 0 && (
            <button type="button" onClick={onVender} className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-surface-container-high px-3.5 text-[12px] font-bold text-on-surface">
              <Icon name="point_of_sale" className="text-[15px]" />
              Lo vendí por otro medio
            </button>
          )}
        </div>
      </div>
    </li>
  )
}
