import { useId, useRef, useState } from 'react'
import { Icon } from '../ui/Icon'
import { Cargando, ErrorBloque } from '../ui/Estados'
import { BouquetCanvas } from '../canvas/BouquetCanvas'
import { CobroVentaModal } from './CobroVentaModal'
import { EntregaVentaForm } from './EntregaVentaForm'
import { PlanPagoVenta } from './PlanPagoVenta'
import { usePlanPago } from '../../hooks/usePlanPago'
import { ENTREGA_VACIA, entregaParaVenta, validarEntrega, type DatosEntrega } from '../../lib/entregaVenta'
import { opcionesActivas, type ItemCatalogo } from '../../api/catalogos'
import { crearVenta, type NuevaVenta } from '../../api/sales'
import { isApiError, mensajeError } from '../../api/client'
import { useCatalogos } from '../../hooks/useCatalogos'
import { useCotizacion } from '../../hooks/useCotizacion'
import { useClaveIntento } from '../../lib/idempotencia'
import { formatMxn, formatMxnExact, telefono10 } from '../../lib/format'
import type { RenglonVenta, Venta } from '../../types/models'

/*
 * Taller 3D de Miguel: el mismo configurador que usan las clientas en /personalizar,
 * pero el ramo se vende desde el panel (cliente, entrega con horario y cobro con QR).
 * El renglón que se manda es el mismo que arma la tienda: `custom` + extras + dedicatoria.
 */

type Cantidad = 6 | 12 | 24 | 50
const TAMANOS: Cantidad[] = [6, 12, 24, 50]
const CLAVE_PLIEGO = 'pliego-combinado'

type Opcion = { id: string; nombre: string; hex: string }

const aOpciones = (lista: ItemCatalogo[] | undefined): Opcion[] =>
  opcionesActivas(lista).map((c) => ({ id: c.clave, nombre: c.nombre, hex: c.valorhex || '#6b1d2f' }))

const BTN = 'flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 text-[13px] font-bold active:scale-[0.98] transition-all disabled:opacity-60'
const CAMPO = 'min-h-11 w-full rounded-xl bg-surface-container-low px-3 text-base md:text-[14px] ring-1 ring-surface-variant/70'
const ROTULO = 'text-[11px] font-bold uppercase tracking-wider text-on-surface-variant'
const SECCION = 'flex flex-col gap-3 rounded-2xl border border-surface-variant bg-surface-container-lowest p-4'

function Colores({ titulo, opciones, valor, onElegir }: { titulo: string; opciones: Opcion[]; valor: string; onElegir: (id: string) => void }) {
  return (
    <div role="radiogroup" aria-label={titulo} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {opciones.map((o) => {
        const activo = o.id === valor
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={activo}
            onClick={() => onElegir(o.id)}
            className={`flex min-h-11 items-center gap-2 rounded-xl px-2.5 text-left transition-all ${activo ? 'bg-secondary-container/30 ring-2 ring-primary' : 'bg-surface-container-low ring-1 ring-surface-variant/60 hover:bg-surface-container'}`}
          >
            <span className="h-5 w-5 shrink-0 rounded-full ring-1 ring-black/15" style={{ backgroundColor: o.hex }} />
            <span className="truncate text-[12px] font-bold">{o.nombre}</span>
          </button>
        )
      })}
    </div>
  )
}

function Combinar({ activo, onCambiar, texto }: { activo: boolean; onCambiar: (v: boolean) => void; texto: string }) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={() => onCambiar(!activo)}
      className={`flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[12px] font-bold ${activo ? 'bg-primary text-on-primary' : 'bg-surface-container-high text-on-surface-variant'}`}
    >
      <Icon name={activo ? 'check_circle' : 'add_circle'} className="text-[16px]" />
      {texto}
    </button>
  )
}

export function TallerPanel({ onVerPedido }: { onVerPedido?: (folio: string) => void }) {
  const { catalogos, error: errorCatalogos, recargar } = useCatalogos(true)
  const ids = { nombre: useId(), tel: useId(), para: useId(), de: useId(), msg: useId() }

  const [rosas, setRosas] = useState<Cantidad>(12)
  const [rosa1, setRosa1] = useState('')
  const [combinarRosas, setCombinarRosas] = useState(false)
  const [rosa2, setRosa2] = useState('')
  const [papel1, setPapel1] = useState('')
  const [combinarPapel, setCombinarPapel] = useState(false)
  const [papel2, setPapel2] = useState('')
  const [mono, setMono] = useState('')
  const [extrasElegidos, setExtrasElegidos] = useState<string[]>([])
  const [para, setPara] = useState('')
  const [de, setDe] = useState('')
  const [mensaje, setMensaje] = useState('')

  const [nombre, setNombre] = useState('')
  const [telefono, setTelefono] = useState('')
  const [entrega, setEntrega] = useState<DatosEntrega>({ ...ENTREGA_VACIA, modo: 'local' })
  const [faltantes, setFaltantes] = useState(false)

  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [registrada, setRegistrada] = useState<{ id: number; folio: string; cobroId: number | null } | null>(null)
  const [ventaViva, setVentaViva] = useState<Venta | null>(null)
  const [avisoSinPago, setAvisoSinPago] = useState<string | null>(null)
  const [mostrarCobro, setMostrarCobro] = useState(false)
  const enCurso = useRef(false)
  const intento = useClaveIntento()

  // Opciones activas y selección actual (la primera opción por omisión), igual que la tienda.
  const coloresRosas = aOpciones(catalogos?.ColoresRosas)
  const papeles = aOpciones(catalogos?.Papeles)
  const monos = aOpciones(catalogos?.Listones)
  const extrasActivos = opcionesActivas(catalogos?.Extras)
  const extraPliego = extrasActivos.find((e) => e.clave === CLAVE_PLIEGO)
  const extrasDisponibles = extrasActivos.filter((e) => e.clave !== CLAVE_PLIEGO)

  const sinOpcion: Opcion = { id: '', nombre: '', hex: '#6b1d2f' }
  const cRosa1 = coloresRosas.find((o) => o.id === rosa1) ?? coloresRosas[0] ?? sinOpcion
  const cRosa2 = coloresRosas.find((o) => o.id === rosa2) ?? coloresRosas[1] ?? cRosa1
  const cPapel1 = papeles.find((o) => o.id === papel1) ?? papeles[0] ?? sinOpcion
  const cPapel2 = papeles.find((o) => o.id === papel2) ?? papeles[1] ?? cPapel1
  const cMono = monos.find((o) => o.id === mono) ?? monos[0] ?? sinOpcion
  const extrasSel = extrasElegidos.filter((id) => extrasDisponibles.some((e) => e.clave === id))

  const bicolorRosas = combinarRosas && cRosa1.id !== cRosa2.id
  const bicolorPapel = combinarPapel && cPapel1.id !== cPapel2.id
  const textoRosas = bicolorRosas ? `${cRosa1.nombre} + ${cRosa2.nombre} (bicolor)` : cRosa1.nombre
  const textoPapel = bicolorPapel ? `${cPapel1.nombre} + ${cPapel2.nombre} (bicolor)` : cPapel1.nombre

  // Precios por tamaño y por extra: siempre los del servidor.
  const { cotizacion: precios } = useCotizacion(
    catalogos
      ? TAMANOS.map((roses, i) => ({
          custom: { roses },
          qty: 1,
          extras: i === 0 ? extrasActivos.slice(0, 10).map((e) => ({ key: e.clave })) : undefined,
        }))
      : null,
    'pickup',
  )
  const precioExtra = (clave: string) => {
    const extra = precios?.items[0]?.extras.find((e) => e.key === clave)
    return extra ? formatMxn(extra.line_total) : '—'
  }

  const claves = [...extrasSel, ...(bicolorPapel && extraPliego ? [CLAVE_PLIEGO] : [])]
  const dedicatoria =
    para.trim() || de.trim() || mensaje.trim()
      ? { to: para.trim() || undefined, from: de.trim() || undefined, message: mensaje.trim() || undefined }
      : undefined
  // El bicolor y los nombres de color no tienen campo propio: viajan como nota del renglón para el atelier.
  const nota = `Rosas: ${textoRosas} · Papel: ${textoPapel} · Moño: ${cMono.nombre}`
  const renglon: RenglonVenta | null = catalogos
    ? {
        custom: {
          roses: rosas,
          name: `Ramo Personalizado ${rosas} Rosas`,
          rose_color: cRosa1.id,
          paper: cPapel1.id,
          ribbon: cMono.id,
        },
        qty: 1,
        extras: claves.map((key) => ({ key })),
        dedication: dedicatoria,
        description: nota.slice(0, 500),
        made_to_order: true,
      }
    : null
  const { cotizacion, error: errorCotizacion, recargar: recotizar } = useCotizacion(renglon ? [renglon] : null, entrega.modo === 'domicilio' ? 'delivery' : 'pickup')

  // El Taller siempre entrega después (sin "se lo lleva ahora"): se puede pagar completo o con anticipo.
  const plan = usePlanPago(cotizacion, false)

  const registrar = async () => {
    setError(null)
    setAvisoSinPago(null)
    if (!cotizacion || !renglon) return setError('Espera a que se calcule el total.')
    const nom = nombre.trim()
    const tel = telefono10(telefono)
    if (!nom || !tel) return setError('Escribe el nombre y el teléfono de 10 dígitos del cliente.')
    if (plan.modalidad === 'deposit' && !plan.anticipoValido) return setError('El anticipo debe ser mayor a $0 y menor al total.')
    const falta = validarEntrega(entrega)
    if (falta) {
      setFaltantes(true)
      return setError(falta)
    }
    const body: NuevaVenta = {
      channel: 'pos',
      payment_plan: plan.modalidad,
      deposit: plan.deposito,
      items: [renglon],
      customer: { name: nom, phone: tel },
      charge: { method: 'qr' },
      delivery: entregaParaVenta(entrega),
      expected_total: cotizacion.total,
    }
    if (enCurso.current) return
    enCurso.current = true
    setEnviando(true)
    try {
      const res = await crearVenta(body, intento.obtener(body))
      intento.soltar()
      setRegistrada({ id: res.sale.id, folio: res.sale.folio, cobroId: res.payment?.id ?? null })
      setVentaViva(res.sale)
      setMostrarCobro(true)
      window.dispatchEvent(new Event('pedidos-updated'))
    } catch (err) {
      setError(mensajeError(err, 'No se pudo registrar la venta.'))
      if (isApiError(err) && err.code === 'PRICE_CHANGED') recotizar()
      // El horario se pudo ocupar mientras tanto: se vuelve a elegir.
      if (isApiError(err) && err.code === 'SLOT_TAKEN') setEntrega((e) => ({ ...e, horario: null }))
    } finally {
      enCurso.current = false
      setEnviando(false)
    }
  }

  const otroRamo = () => {
    setRegistrada(null)
    setMostrarCobro(false)
    setNombre('')
    setTelefono('')
    setEntrega({ ...ENTREGA_VACIA, modo: 'local' })
    setFaltantes(false)
    setExtrasElegidos([])
    setPara('')
    setDe('')
    setMensaje('')
    setError(null)
    setVentaViva(null)
    plan.reiniciar()
  }

  // Estado de la venta según el modal de cobro. Sin pago, la venta se cancela y el ramo queda para reintentar.
  const alActualizarVenta = (v: Venta) => {
    setVentaViva(v)
    if (v.status === 'cancelled' && !v.payments.some((p) => p.status === 'paid')) {
      setRegistrada(null)
      setMostrarCobro(false)
      setAvisoSinPago('No se registró la venta porque no se pagó.')
    }
  }

  if (!catalogos) {
    return errorCatalogos ? (
      <ErrorBloque mensaje={`No se pudieron cargar las opciones del Taller. ${errorCatalogos}`} onReintentar={recargar} />
    ) : (
      <Cargando texto="Preparando el Taller 3D..." />
    )
  }

  const bloqueado = registrada !== null

  return (
    <div className="grid grid-cols-1 items-start gap-6 pb-8 lg:grid-cols-12">
      {/* Vista previa y total */}
      <div className="min-w-0 flex flex-col gap-4 lg:sticky lg:top-4 lg:col-span-5">
        <h2 className="font-headline text-xl font-bold text-primary">Taller 3D</h2>
        <div className="relative isolate">
          <BouquetCanvas
            cantidad={rosas}
            rosaColor={cRosa1.hex}
            rosaColorNombre={textoRosas}
            papelColor1={cPapel1.hex}
            papelColor1Nombre={textoPapel}
            monoColor={cMono.hex}
            monoColorNombre={cMono.nombre}
            esPliegoCombinado={combinarPapel}
            papelColor2={cPapel2.hex}
            papelColor2Nombre={cPapel2.nombre}
            extras={extrasSel}
            capas={catalogos.CapasRamo}
          />
        </div>
        <div className="rounded-2xl bg-surface-container-low p-4 ring-1 ring-surface-variant/60" aria-live="polite">
          <p className={ROTULO}>Total del ramo</p>
          <p className="font-headline text-2xl font-bold text-primary">{cotizacion ? formatMxnExact(cotizacion.total) : '—'}</p>
          {cotizacion && (
            <p className="text-[11px] text-on-surface-variant">
              IVA incluido {formatMxnExact(cotizacion.tax_total)}
              {Number(cotizacion.shipping_cost) > 0 ? ` • envío ${formatMxnExact(cotizacion.shipping_cost)}` : ''}
            </p>
          )}
          {errorCotizacion && (
            <p role="alert" className="mt-1 text-[12px] font-semibold text-on-error-container">
              {errorCotizacion}{' '}
              <button type="button" onClick={recotizar} className="underline">Volver a calcular</button>
            </p>
          )}
        </div>
      </div>

      <div className="min-w-0 flex flex-col gap-4 lg:col-span-7">
        <fieldset disabled={bloqueado} className="contents">
          <section className={SECCION}>
            <h3 className={ROTULO}>1. Rosas</h3>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Cantidad de rosas">
              {TAMANOS.map((n, i) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={rosas === n}
                  onClick={() => setRosas(n)}
                  className={`flex min-h-16 flex-col items-center justify-center rounded-xl px-2 py-2 ${rosas === n ? 'bg-secondary-container/30 text-primary ring-2 ring-primary' : 'bg-surface-container-low ring-1 ring-surface-variant/60'}`}
                >
                  <span className="font-headline text-lg font-bold leading-tight">{n}</span>
                  <span className="text-[11px] font-bold text-primary">{precios ? formatMxn(precios.items[i].unit_price) : '—'}</span>
                </button>
              ))}
            </div>
          </section>

          <section className={SECCION}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className={ROTULO}>2. Color de las rosas: <span className="text-primary normal-case">{textoRosas}</span></h3>
              <Combinar activo={combinarRosas} onCambiar={setCombinarRosas} texto={combinarRosas ? 'Bicolor' : 'Combinar 2 colores'} />
            </div>
            <Colores titulo="Color principal de las rosas" opciones={coloresRosas} valor={cRosa1.id} onElegir={setRosa1} />
            {combinarRosas && (
              <>
                <p className="text-[11px] font-bold text-primary">Segundo color</p>
                <Colores titulo="Segundo color de las rosas" opciones={coloresRosas} valor={cRosa2.id} onElegir={setRosa2} />
              </>
            )}
          </section>

          <section className={SECCION}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className={ROTULO}>3. Papel coreano: <span className="text-primary normal-case">{textoPapel}</span></h3>
              <Combinar activo={combinarPapel} onCambiar={setCombinarPapel} texto={combinarPapel ? `Papel bicolor${extraPliego ? ` (+ ${precioExtra(CLAVE_PLIEGO)})` : ''}` : 'Combinar 2 papeles'} />
            </div>
            <Colores titulo="Papel principal" opciones={papeles} valor={cPapel1.id} onElegir={setPapel1} />
            {combinarPapel && (
              <>
                <p className="text-[11px] font-bold text-primary">Papel interior</p>
                <Colores titulo="Papel interior" opciones={papeles} valor={cPapel2.id} onElegir={setPapel2} />
              </>
            )}
          </section>

          <section className={SECCION}>
            <h3 className={ROTULO}>4. Moño: <span className="text-primary normal-case">{cMono.nombre}</span></h3>
            <Colores titulo="Color del moño" opciones={monos} valor={cMono.id} onElegir={setMono} />
          </section>

          {extrasDisponibles.length > 0 && (
            <section className={SECCION}>
              <h3 className={ROTULO}>5. Extras (opcional)</h3>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {extrasDisponibles.map((x) => {
                  const activo = extrasSel.includes(x.clave)
                  return (
                    <button
                      key={x.clave}
                      type="button"
                      aria-pressed={activo}
                      onClick={() => setExtrasElegidos((p) => (p.includes(x.clave) ? p.filter((c) => c !== x.clave) : [...p, x.clave]))}
                      className={`flex min-h-12 flex-col items-start justify-center rounded-xl px-3 py-2 text-left ${activo ? 'bg-tertiary-fixed/30 text-tertiary ring-2 ring-tertiary' : 'bg-surface-container-low ring-1 ring-surface-variant/60'}`}
                    >
                      <span className="text-[12px] font-bold leading-tight">{x.nombre}</span>
                      <span className="text-[11px] font-bold text-primary">+ {precioExtra(x.clave)}</span>
                    </button>
                  )
                })}
              </div>
            </section>
          )}

          <section className={SECCION}>
            <h3 className={ROTULO}>6. Dedicatoria (opcional)</h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label htmlFor={ids.para} className={ROTULO}>Para</label>
                <input id={ids.para} value={para} onChange={(e) => setPara(e.target.value)} maxLength={100} autoComplete="off" className={CAMPO} />
              </div>
              <div>
                <label htmlFor={ids.de} className={ROTULO}>De parte de</label>
                <input id={ids.de} value={de} onChange={(e) => setDe(e.target.value)} maxLength={100} autoComplete="off" className={CAMPO} />
              </div>
            </div>
            <div>
              <label htmlFor={ids.msg} className={ROTULO}>Mensaje</label>
              <textarea id={ids.msg} rows={3} value={mensaje} onChange={(e) => setMensaje(e.target.value)} maxLength={1000} className={`${CAMPO} py-2`} />
            </div>
          </section>

          <section className={SECCION}>
            <h3 className="font-headline text-lg font-bold">Cliente</h3>
            <div>
              <label htmlFor={ids.nombre} className={ROTULO}>Nombre</label>
              <input id={ids.nombre} value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={120} autoComplete="off" className={CAMPO} />
            </div>
            <div>
              <label htmlFor={ids.tel} className={ROTULO}>Teléfono (10 dígitos)</label>
              <input id={ids.tel} type="tel" inputMode="numeric" autoComplete="off" maxLength={14} value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="Ej. 5512345678" aria-invalid={telefono.trim() !== '' && !telefono10(telefono)} className={CAMPO} />
            </div>
          </section>

          <EntregaVentaForm valor={entrega} onCambio={setEntrega} porEncargo sinAhora deshabilitado={bloqueado} mostrarFaltantes={faltantes} />

          <section className={SECCION}>
            <h3 className="font-headline text-lg font-bold">Cómo paga el cliente</h3>
            <PlanPagoVenta plan={plan} />
          </section>
        </fieldset>

        {error && <p role="alert" className="rounded-xl bg-error-container p-3 text-[12px] font-semibold text-on-error-container">{error}</p>}

        {avisoSinPago && <p role="status" className="rounded-xl bg-surface-container p-3 text-[12px] font-semibold text-on-surface">{avisoSinPago}</p>}

        {registrada ? (
          <div className="flex flex-col gap-2 rounded-2xl bg-emerald-50 p-4 text-emerald-950 ring-1 ring-emerald-200">
            {ventaViva && Number(ventaViva.amount_paid) > 0 ? (
              <>
                <p role="status" className="text-[14px] font-bold">Pedido registrado. Lo verás en Pedidos.</p>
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
            <button type="button" onClick={() => { setAvisoSinPago(null); otroRamo() }} className={`${BTN} bg-tertiary text-on-tertiary`}>
              <Icon name="add_shopping_cart" className="text-[18px]" /> Otro ramo
            </button>
          </div>
        ) : (
          <button type="button" disabled={enviando || !cotizacion} onClick={() => void registrar()} className={`${BTN} bg-primary text-on-primary shadow-md`}>
            <Icon name={enviando ? 'sync' : 'qr_code_2'} className={`text-[18px] ${enviando ? 'animate-spin' : ''}`} />
            {plan.modalidad === 'deposit' ? 'Cobrar anticipo con QR' : 'Cobrar con QR'}
          </button>
        )}
      </div>

      {registrada && mostrarCobro && (
        <CobroVentaModal ventaId={registrada.id} cobroId={registrada.cobroId} onClose={() => setMostrarCobro(false)} onNuevaVenta={otroRamo} cancelarSiNoSePaga onVentaActualizada={alActualizarVenta} />
      )}
    </div>
  )
}
