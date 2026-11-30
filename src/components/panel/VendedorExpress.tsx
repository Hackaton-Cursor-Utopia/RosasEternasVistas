import { useCallback, useEffect, useRef, useState } from 'react'
import { Icon } from '../ui/Icon'
import { CobroVentaModal } from './CobroVentaModal'
import { SUCURSALES } from '../../lib/atelier'
import { formatMxn, formatMxnExact, telefono10 } from '../../lib/format'
import { waUrl } from '../../lib/whatsapp'
import { fetchProductos } from '../../api/products'
import { crearVenta, marcarVentaLista, type NuevaVenta } from '../../api/sales'
import { opcionesActivas, type ItemCatalogo } from '../../api/catalogos'
import { isApiError, mensajeError } from '../../api/client'
import { useCatalogos } from '../../hooks/useCatalogos'
import { useCotizacion } from '../../hooks/useCotizacion'
import type { MetodoEntrega, ModalidadPago, Producto, RenglonVenta } from '../../types/models'

const TAMANOS = [6, 12, 24, 50]
const RENGLONES_TAMANOS: RenglonVenta[] = TAMANOS.map((roses) => ({ custom: { roses }, qty: 1 }))
const CLAVE_PLIEGO = 'pliego-combinado'

function opcionesDeColor(lista: ItemCatalogo[] | undefined) {
  return opcionesActivas(lista).map((c) => ({
    id: c.clave,
    nombre: c.nombre,
    hex: c.valorhex || '#6b1d2f',
  }))
}

type VentaRegistrada = {
  id: number
  folio: string
  cobroId: number | null
  /** Resumen congelado al registrar. */
  vista: {
    esExistencia: boolean
    nombreRamo: string
    precioRamo: string | undefined
    piezasRosas: number
    colorFlores: string
    textoColorPapel: string
    textoMono: string
    fechaEntrega: string
    modalidadEntrega: string
    montoATransferir: string | null | undefined
    total: string | undefined
    iva: string | undefined
    telefono: string | null
  }
  mensaje: string
  /** Ramo de vitrina que se recoge: al liquidarse queda "listo". */
  listaAlPagar: boolean
}

export function VendedorExpress() {
  // Catálogo con existencias del taller
  const [catalogoTaller, setCatalogoTaller] = useState<Producto[] | null>(null)
  const [errorInventario, setErrorInventario] = useState<string | null>(null)
  const { catalogos, error: errorCatalogos, recargar: recargarCatalogos } = useCatalogos()

  const cargarInventario = useCallback(() => {
    fetchProductos().then(
      (lista) => {
        setCatalogoTaller(lista)
        setErrorInventario(null)
      },
      (err: unknown) => setErrorInventario(mensajeError(err, 'No se pudo cargar el inventario.')),
    )
  }, [])

  useEffect(() => {
    cargarInventario()
    window.addEventListener('catalogo-updated', cargarInventario)
    window.addEventListener('pedidos-updated', cargarInventario)
    return () => {
      window.removeEventListener('catalogo-updated', cargarInventario)
      window.removeEventListener('pedidos-updated', cargarInventario)
    }
  }, [cargarInventario])

  const listaRosas = opcionesDeColor(catalogos?.ColoresRosas)
  const listaPapeles = opcionesDeColor(catalogos?.Papeles)
  const listaMonos = opcionesDeColor(catalogos?.Listones)
  const extraPliego = opcionesActivas(catalogos?.Extras).find((e) => e.clave === CLAVE_PLIEGO)

  const ramosExistencia = (catalogoTaller ?? []).filter((p) => p.stock > 0 && p.estado === 'activo')

  // Pestaña principal: Ramos en Existencia (Mostrador) vs Encargo por Confeccionar
  const [tabTipoVenta, setTabTipoVenta] = useState<'existencia' | 'encargo'>('existencia')

  // Estado para Ramo en Existencia (Mostrador)
  const [productoElegido, setProductoExistenciaId] = useState<string>('')

  // ==========================================
  // ESTADOS PARA ENCARGO POR CONFECCIONAR
  // ==========================================
  // 1. Cantidad de rosas
  const [rosas, setRosas] = useState<number>(12)

  // 2. Color de rosas (máximo 2 colores combinados). Se guardan claves del catálogo.
  const [rosaElegida1, setRosaColor1] = useState('')
  const [combinarRosas, setCombinarRosas] = useState<boolean>(false)
  const [rosaElegida2, setRosaColor2] = useState('')

  // 3. Color de papel coreano (máximo 2 colores combinados)
  const [papelElegido1, setPapelId1] = useState('')
  const [combinarPapel, setCombinarPapel] = useState<boolean>(false)
  const [papelElegido2, setPapelId2] = useState('')

  // 4. Color del moño / listón (independiente)
  const [monoElegido, setMonoColor] = useState('')

  // Dedicatoria manuscrita
  const [dedicatoriaPara, setDedicatoriaPara] = useState('')
  const [dedicatoriaDe, setDedicatoriaDe] = useState('')
  const [dedicatoriaMensaje, setDedicatoriaMensaje] = useState('')

  // Datos comunes de cliente y logística
  const [clienteNombre, setClienteNombre] = useState('')
  const [clienteTelefono, setClienteTelefono] = useState('')
  const [fechaEntrega, setFechaEntrega] = useState('Entrega inmediata')
  const [entrega, setEntrega] = useState<MetodoEntrega>('recoger')
  const [calle, setCalle] = useState('')
  const [colonia, setColonia] = useState('')
  const [codigoPostal, setCodigoPostal] = useState('')
  const [modalidad, setModalidad] = useState<ModalidadPago>('completo')
  const [notaInterna, setNotaInterna] = useState('')

  // Registro de la venta y su cobro
  const [enviando, setEnviando] = useState<'qr' | 'none' | null>(null)
  const [errorVenta, setErrorVenta] = useState<string | null>(null)
  const [venta, setVenta] = useState<VentaRegistrada | null>(null)
  const [mostrarCobro, setMostrarCobro] = useState(false)
  const [avisoVisible, setAvisoVisible] = useState(true)

  const tarjetaRef = useRef<HTMLDivElement>(null)
  const enCurso = useRef(false)

  // Selección efectiva (la primera opción activa si no se ha elegido otra)
  const productoExistencia =
    ramosExistencia.find((p) => p.id === productoElegido) ?? ramosExistencia[0]
  const rosa1 = listaRosas.find((c) => c.id === rosaElegida1) ?? listaRosas[0]
  const rosa2 = listaRosas.find((c) => c.id === rosaElegida2) ?? listaRosas[1]
  const papelObj1 = listaPapeles.find((c) => c.id === papelElegido1) ?? listaPapeles[0]
  const papelObj2 = listaPapeles.find((c) => c.id === papelElegido2) ?? listaPapeles[1]
  const monoObj = listaMonos.find((c) => c.id === monoElegido) ?? listaMonos[0]
  const rosaColor1 = rosa1?.id
  const rosaColor2 = rosa2?.id
  const papelId1 = papelObj1?.id
  const papelId2 = papelObj2?.id
  const monoColor = monoObj?.id

  // Formateo de texto de colores para encargo
  const bicolorRosas = combinarRosas && rosa2 && rosa1?.id !== rosa2.id
  const bicolorPapel = combinarPapel && papelObj2 && papelObj1?.id !== papelObj2.id
  const textoColorRosas = bicolorRosas
    ? `${rosa1?.nombre} + ${rosa2.nombre} (Bicolor)`
    : (rosa1?.nombre ?? '')
  const textoColorPapel = bicolorPapel
    ? `${papelObj1?.nombre} + ${papelObj2.nombre} (Bicolor)`
    : (papelObj1?.nombre ?? '')
  const textoMono = monoObj?.nombre ?? ''

  const esExistencia = tabTipoVenta === 'existencia'

  // Renglón que se cotiza y se vende: los precios salen siempre del servidor.
  const renglon: RenglonVenta | null = esExistencia
    ? productoExistencia
      ? { product_id: Number(productoExistencia.id), qty: 1 }
      : null
    : catalogos
      ? {
          custom: { roses: rosas, rose_color: rosaColor1, paper: papelId1, ribbon: monoColor },
          qty: 1,
          extras: bicolorPapel && extraPliego ? [{ key: CLAVE_PLIEGO }] : undefined,
        }
      : null

  const {
    cotizacion,
    error: errorCotizacion,
    cargando: cotizando,
    recargar: recotizar,
  } = useCotizacion(renglon ? [renglon] : null, entrega === 'envio' ? 'delivery' : 'pickup')
  const { cotizacion: preciosTamanos } = useCotizacion(RENGLONES_TAMANOS, 'pickup')

  const piezasRosas = esExistencia ? (productoExistencia?.piezas ?? 0) : rosas
  const nombreRamo = esExistencia
    ? (productoExistencia?.nombre ?? 'Sin ramos en existencia')
    : `Ramo ${rosas} Rosas Eternas (${textoColorRosas})`
  const pesos = (valor: string | null | undefined) => (valor == null ? '—' : formatMxn(valor))
  const precioRamo = cotizacion?.items[0]?.line_total
  const costoEnvio = cotizacion && entrega === 'envio' ? cotizacion.shipping_cost : null
  const total = cotizacion?.total
  const montoAnticipo = cotizacion?.deposit_amount
  const montoATransferir = modalidad === 'anticipo' ? montoAnticipo : total

  // Si es existencia, solo se muestra dedicatoria cuando entrega === 'envio'
  // Si es encargo, la dedicatoria siempre está disponible
  const mostrarDedicatoria = esExistencia ? entrega === 'envio' : true

  // Lo que muestra la tarjeta del cliente. Al registrar la venta se congela,
  // para que cambiar el formulario no altere el resumen de lo ya vendido.
  const vistaActual = {
    esExistencia,
    nombreRamo,
    precioRamo,
    piezasRosas,
    colorFlores: esExistencia ? (productoExistencia?.color ?? '') : textoColorRosas,
    textoColorPapel,
    textoMono,
    fechaEntrega,
    modalidadEntrega: entrega === 'envio' ? `Envío (${pesos(costoEnvio)})` : 'Mostrador',
    montoATransferir,
    total,
    iva: cotizacion?.tax_total,
    telefono: telefono10(clienteTelefono),
  }

  const mensajeCobro = (vista: typeof vistaActual, folio?: string) => `🌸 *DULCE ETERNIDAD - ATELIER CDMX*
Resumen de compra${folio ? ` (folio ${folio})` : ''}:

💐 *Ramo:* ${vista.nombreRamo} (${vista.piezasRosas} Rosas)
${
  vista.esExistencia
    ? `🎨 *Diseño en vitrina:* ${vista.colorFlores}\n`
    : `🌹 *Rosas:* ${vista.colorFlores}
📜 *Papel:* ${vista.textoColorPapel}
🎀 *Moño:* ${vista.textoMono}\n`
}📅 *Fecha:* ${vista.fechaEntrega}
🚚 *Modalidad:* ${vista.modalidadEntrega}
${mostrarDedicatoria && dedicatoriaMensaje ? `💌 *Dedicatoria:* "${dedicatoriaMensaje}"\n` : ''}
━━━━━━━━━━━━━━━━━━━━━
💰 *Total:* ${pesos(vista.total)} MXN
💳 *Monto a pagar:* ${pesos(vista.montoATransferir)} MXN (${modalidad === 'anticipo' ? 'Anticipo' : 'Pago total'})
━━━━━━━━━━━━━━━━━━━━━
¡Gracias por tu compra en Dulce Eternidad! ✨`

  const vista = venta?.vista ?? vistaActual
  const mensajeCompartir = venta?.mensaje ?? mensajeCobro(vistaActual)

  // Registra la venta y, si se pide, genera su QR en la misma operación.
  const registrarVenta = async (cobrar: 'qr' | 'none') => {
    setErrorVenta(null)
    if (!renglon || !cotizacion) {
      setErrorVenta('Espera a que el servidor calcule el total.')
      return
    }
    const nombre = clienteNombre.trim()
    const telefono = telefono10(clienteTelefono)
    if (clienteTelefono.trim() && !telefono) {
      setErrorVenta('El teléfono debe tener 10 dígitos.')
      return
    }
    if (Boolean(nombre) !== Boolean(telefono)) {
      setErrorVenta('Para guardar al cliente se necesitan su nombre y su teléfono (o deja ambos vacíos).')
      return
    }
    if (modalidad === 'anticipo' && !telefono) {
      setErrorVenta('Un anticipo necesita el nombre y el teléfono del cliente.')
      return
    }
    if (entrega === 'envio' && (!calle.trim() || !colonia.trim() || !/^[0-9]{5}$/.test(codigoPostal))) {
      setErrorVenta('Para envío escribe calle y número, colonia y código postal de 5 dígitos.')
      return
    }

    const dedicatoria =
      mostrarDedicatoria && (dedicatoriaPara.trim() || dedicatoriaDe.trim() || dedicatoriaMensaje.trim())
        ? {
            to: dedicatoriaPara.trim() || undefined,
            from: dedicatoriaDe.trim() || undefined,
            message: dedicatoriaMensaje.trim() || undefined,
          }
        : undefined

    const body: NuevaVenta = {
      channel: esExistencia ? 'pos' : 'express',
      payment_plan: modalidad === 'anticipo' ? 'deposit' : 'full',
      deposit:
        modalidad === 'anticipo'
          ? { type: 'percent', value: Number(cotizacion.deposit_percent) }
          : undefined,
      items: [
        {
          ...renglon,
          made_to_order: esExistencia ? undefined : true,
          // Formato que el libro de pedidos usa para mostrar los colores.
          description: esExistencia
            ? undefined
            : `Rosas: ${textoColorRosas} · Papel: ${textoColorPapel} · Moño: ${textoMono}`,
          dedication: dedicatoria,
        },
      ],
      customer: telefono ? { name: nombre, phone: telefono } : undefined,
      charge: { method: cobrar },
      delivery:
        entrega === 'envio'
          ? {
              type: 'delivery',
              address: { street: calle.trim(), neighborhood: colonia.trim(), postal_code: codigoPostal },
            }
          : { type: 'pickup', branch_name: SUCURSALES[0].nombre },
      expected_total: cotizacion.total,
      notes: [notaInterna.trim(), fechaEntrega.trim() && `Entrega: ${fechaEntrega.trim()}`]
        .filter(Boolean)
        .join(' | '),
    }

    if (enCurso.current) return
    enCurso.current = true
    setEnviando(cobrar)
    try {
      const res = await crearVenta(body)
      setVenta({
        id: res.sale.id,
        folio: res.sale.folio,
        cobroId: res.payment?.id ?? null,
        vista: vistaActual,
        mensaje: mensajeCobro(vistaActual, res.sale.folio),
        listaAlPagar: esExistencia && entrega === 'recoger',
      })
      setAvisoVisible(true)
      setMostrarCobro(cobrar === 'qr')
      window.dispatchEvent(new Event('pedidos-updated'))
      tarjetaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } catch (err) {
      setErrorVenta(mensajeError(err, 'No se pudo registrar la venta.'))
      if (isApiError(err) && (err.code === 'PRICE_CHANGED' || err.code === 'OUT_OF_STOCK')) {
        recotizar()
        cargarInventario()
      }
    } finally {
      enCurso.current = false
      setEnviando(null)
    }
  }

  const marcarListaTrasPago = () => {
    if (!venta?.listaAlPagar) return
    marcarVentaLista(venta.id).then(
      () => window.dispatchEvent(new Event('pedidos-updated')),
      (err: unknown) =>
        setErrorVenta(
          `El pago se recibió, pero no se marcó como lista: ${mensajeError(err, 'error del servidor')}`,
        ),
    )
  }

  const nuevaVenta = () => {
    setVenta(null)
    setMostrarCobro(false)
    setErrorVenta(null)
    setClienteNombre('')
    setClienteTelefono('')
    setDedicatoriaPara('')
    setDedicatoriaDe('')
    setDedicatoriaMensaje('')
    setCalle('')
    setColonia('')
    setCodigoPostal('')
    setNotaInterna('')
    cargarInventario()
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start pb-8">
      {/* ============================================================== */}
      {/* COLUMNA IZQUIERDA: Formulario de Configuración y Selección     */}
      {/* En móvil va primero (arriba), en desktop ocupa col-span-7     */}
      {/* ============================================================== */}
      <div className="flex flex-col gap-6 lg:col-span-7 order-1">
        {/* SELECTOR DE PESTAÑA PRINCIPAL */}
        <div className="flex rounded-2xl bg-surface-container-high p-1.5 shadow-inner">
          <button
            type="button"
            onClick={() => {
              setTabTipoVenta('existencia')
              setModalidad('completo')
              setEntrega('recoger')
              setFechaEntrega('Entrega inmediata en mostrador')
            }}
            className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-3 text-[13px] font-bold transition-all ${
              tabTipoVenta === 'existencia'
                ? 'bg-primary text-on-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <Icon name="inventory_2" className="text-[18px]" />
            <span>Ramos en Existencia (Mostrador)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTabTipoVenta('encargo')
              setModalidad('anticipo')
              setFechaEntrega('Mañana, 4:30 PM')
            }}
            className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-3 text-[13px] font-bold transition-all ${
              tabTipoVenta === 'encargo'
                ? 'bg-primary text-on-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <Icon name="design_services" className="text-[18px]" />
            <span>Encargo por Confeccionar</span>
          </button>
        </div>

        {(errorInventario || errorCatalogos) && (
          <div role="alert" className="rounded-2xl bg-error-container p-4 text-[12px] font-semibold text-on-error-container">
            <p>{errorInventario ?? errorCatalogos}</p>
            <button
              type="button"
              onClick={() => {
                cargarInventario()
                recargarCatalogos()
              }}
              className="mt-2 rounded-lg bg-primary px-3 py-1.5 text-on-primary"
            >
              Reintentar
            </button>
          </div>
        )}

        {/* AVISO DE VENTA REGISTRADA */}
        {venta && avisoVisible && (
          <div className="rounded-2xl border border-tertiary/30 bg-tertiary-fixed/20 p-4 shadow-sm flex items-start justify-between gap-3 animate-fade-in">
            <div className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-tertiary text-on-tertiary">
                <Icon name="receipt_long" className="text-[20px]" />
              </span>
              <div>
                <p className="font-headline text-[15px] font-bold text-on-surface">
                  Venta registrada. Folio: <span className="text-primary font-mono">{venta.folio}</span>
                </p>
                <p className="text-[12px] text-on-surface-variant mt-0.5">
                  El pago solo aparece como recibido cuando el servidor lo confirma.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAvisoVisible(false)}
              aria-label="Cerrar aviso"
              className="text-on-surface-variant hover:text-on-surface"
            >
              <Icon name="close" className="text-[18px]" />
            </button>
          </div>
        )}

        {/* PESTAÑA 1: RAMOS EN EXISTENCIA (MOSTRADOR) */}
        {tabTipoVenta === 'existencia' ? (
          <section className="flex flex-col gap-4 rounded-2xl bg-surface-container-lowest p-4 md:p-6 shadow-sm ring-1 ring-surface-variant/60">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-secondary-container/30 text-primary">
                  <Icon name="storefront" className="text-[17px]" />
                </span>
                <h3 className="font-headline text-base md:text-lg font-bold text-on-surface">
                  Ramos Disponibles en Mostrador
                </h3>
              </div>
              <span className="rounded-full bg-secondary-container/40 px-2.5 py-0.5 text-[10px] font-bold text-primary">
                {catalogoTaller === null ? '—' : ramosExistencia.length} en stock
              </span>
            </div>

            <p className="text-[12px] text-on-surface-variant">
              Elige el ramo físico de vitrina para cobrarlo inmediatamente con el código QR:
            </p>

            {ramosExistencia.length === 0 && (
              <p className="rounded-xl bg-surface-container-low p-4 text-center text-[12px] text-on-surface-variant">
                {catalogoTaller !== null ? (
                  'No hay ramos con existencias.'
                ) : errorInventario ? (
                  <>
                    No se pudo cargar el inventario.{' '}
                    <button type="button" onClick={cargarInventario} className="font-bold text-primary underline">
                      Reintentar
                    </button>
                  </>
                ) : (
                  'Cargando inventario...'
                )}
              </p>
            )}

            {/* Cuadrícula de Ramos en Existencia */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ramosExistencia.map((prod) => {
                const selected = productoExistencia?.id === prod.id
                return (
                  <button
                    key={prod.id}
                    type="button"
                    onClick={() => {
                      setProductoExistenciaId(prod.id)
                    }}
                    className={`flex items-center gap-3.5 rounded-2xl p-3 text-left transition-all ${
                      selected
                        ? 'bg-secondary-container/30 ring-2 ring-primary shadow-sm'
                        : 'bg-surface-container-low ring-1 ring-surface-variant/70 hover:bg-surface-container-high'
                    }`}
                  >
                    {prod.image_url ? (
                      <img
                        src={prod.image_url}
                        alt={prod.nombre}
                        loading="lazy"
                        className="h-16 w-16 rounded-xl object-cover shrink-0 shadow-xs"
                      />
                    ) : (
                      <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-surface-container text-[9px] text-on-surface-variant">
                        Sin foto
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-[13px] font-bold text-on-surface">
                          {prod.nombre}
                        </span>
                        <span className="shrink-0 rounded-full bg-tertiary-fixed/40 px-1.5 py-0.2 text-[9px] font-bold text-tertiary">
                          {prod.stock} disp.
                        </span>
                      </div>
                      <p className="text-[11px] text-on-surface-variant">
                        {prod.piezas} rosas • {prod.color}
                      </p>
                      <p className="font-headline text-[14px] font-bold text-primary mt-1">
                        {formatMxn(prod.precioUnitario)} MXN
                      </p>
                    </div>
                  </button>
                )
              })}
            </div>
          </section>
        ) : (
          /* PESTAÑA 2: ENCARGO POR CONFECCIONAR (SIN PREVISUALIZACIÓN VISUAL) */
          <section className="flex flex-col gap-5 rounded-2xl bg-surface-container-lowest p-4 md:p-6 shadow-sm ring-1 ring-surface-variant/60">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-secondary-container/30 text-primary">
                  <Icon name="content_cut" className="text-[17px]" />
                </span>
                <h3 className="font-headline text-base md:text-lg font-bold text-on-surface">
                  Encargo para Confección en Taller
                </h3>
              </div>
              <span className="rounded-full bg-secondary-container/40 px-2.5 py-0.5 text-[10px] font-bold text-primary">
                Toma ágil sin visor
              </span>
            </div>

            {/* 1. CANTIDAD DE FLORES */}
            <div className="flex flex-col gap-2">
              <label className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider flex items-center justify-between">
                <span>1. Cantidad de Flores (Rosas Eternas)</span>
                <span className="text-primary font-bold">{rosas} Rosas</span>
              </label>
              <div className="grid grid-cols-4 gap-2.5">
                {TAMANOS.map((cantidad, indice) => {
                  const selected = rosas === cantidad
                  return (
                    <button
                      key={cantidad}
                      type="button"
                      onClick={() => {
                        setRosas(cantidad)
                      }}
                      className={`flex flex-col items-center justify-center rounded-xl py-3 px-1.5 transition-all ${
                        selected
                          ? 'bg-secondary-container/30 text-primary ring-2 ring-primary shadow-sm'
                          : 'bg-surface-container-low text-on-surface ring-1 ring-surface-variant/70 hover:bg-surface-container-high'
                      }`}
                    >
                      <span className="text-[15px] font-bold">{cantidad}</span>
                      <span className="text-[10px] font-semibold text-on-surface-variant">
                        {pesos(preciosTamanos?.items[indice]?.unit_price)}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* 2. COLOR DE LAS FLORES (MÁXIMO 2 COLORES COMBINADOS) */}
            <div className="flex flex-col gap-2.5 pt-1">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">
                  2. Color de las Flores (Rosas)
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setCombinarRosas(!combinarRosas)
                  }}
                  className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold transition-all ${
                    combinarRosas
                      ? 'bg-primary text-on-primary shadow-xs'
                      : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <Icon name={combinarRosas ? 'check_circle' : 'add_circle'} className="text-[14px]" />
                  <span>{combinarRosas ? 'Flores Bicolor (2 colores)' : 'Combinar 2 colores'}</span>
                </button>
              </div>

              {/* Tono Principal de Rosas */}
              <div>
                <span className="text-[10px] font-bold text-on-surface-variant uppercase block mb-1.5">
                  Color Principal de las Rosas:
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {listaRosas.map((item) => {
                    const selected = rosaColor1 === item.id
                    return (
                      <button
                        key={`rosa1-${item.id}`}
                        type="button"
                        onClick={() => {
                          setRosaColor1(item.id)
                        }}
                        className={`flex items-center gap-2 rounded-xl p-2.5 text-left transition-all ${
                          selected
                            ? 'bg-primary text-on-primary shadow-sm ring-1 ring-primary'
                            : 'bg-surface-container-low text-on-surface ring-1 ring-surface-variant/70 hover:bg-surface-container-high'
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/50 shadow-xs"
                          style={{ backgroundColor: item.hex }}
                        />
                        <span className="truncate text-[11px] font-bold">{item.nombre}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Segundo Tono de Rosas (Solo si activar combinación, límite 2 colores) */}
              {combinarRosas && (
                <div className="mt-1 rounded-2xl bg-secondary-container/20 border border-primary/20 p-3.5 animate-fade-in">
                  <span className="text-[10px] font-bold text-primary uppercase block mb-1.5">
                    Segundo Color Combinado de las Rosas (Máx. 2 colores):
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {listaRosas.map((item) => {
                      const selected = rosaColor2 === item.id
                      return (
                        <button
                          key={`rosa2-${item.id}`}
                          type="button"
                          onClick={() => {
                            setRosaColor2(item.id)
                          }}
                          className={`flex items-center gap-2 rounded-xl p-2 text-left transition-all ${
                            selected
                              ? 'bg-primary text-on-primary shadow-sm ring-1 ring-primary'
                              : 'bg-surface-container-lowest text-on-surface ring-1 ring-surface-variant/70 hover:bg-surface-container-high'
                          }`}
                        >
                          <span
                            className="h-3 w-3 shrink-0 rounded-full border border-white/50 shadow-xs"
                            style={{ backgroundColor: item.hex }}
                          />
                          <span className="truncate text-[11px] font-bold">{item.nombre}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* 3. COLOR DEL PAPEL COREANO (MÁXIMO 2 COLORES COMBINADOS) */}
            <div className="flex flex-col gap-2.5 pt-2 border-t border-surface-variant/40">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">
                  3. Color del Papel Coreano (Envoltura)
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setCombinarPapel(!combinarPapel)
                  }}
                  className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold transition-all ${
                    combinarPapel
                      ? 'bg-primary text-on-primary shadow-xs'
                      : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <Icon name={combinarPapel ? 'check_circle' : 'add_circle'} className="text-[14px]" />
                  <span>
                    {combinarPapel ? 'Papel Bicolor (2 pliegos)' : 'Combinar 2 papeles'}
                    {extraPliego ? ' (con cargo)' : ''}
                  </span>
                </button>
              </div>

              {/* Pliego 1 */}
              <div>
                <span className="text-[10px] font-bold text-on-surface-variant uppercase block mb-1.5">
                  Pliego Principal de Papel:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {listaPapeles.map((item) => {
                    const selected = papelId1 === item.id
                    return (
                      <button
                        key={`papel1-${item.id}`}
                        type="button"
                        onClick={() => {
                          setPapelId1(item.id)
                        }}
                        className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-left transition-all ${
                          selected
                            ? 'bg-secondary-container/30 text-on-surface ring-2 ring-primary shadow-xs'
                            : 'bg-surface-container-low text-on-surface ring-1 ring-surface-variant/70 hover:bg-surface-container-high'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/20"
                            style={{ backgroundColor: item.hex }}
                          />
                          <span className="truncate text-[11px] font-bold">{item.nombre}</span>
                        </div>
                        <Icon
                          name="check"
                          className={`text-[15px] ${selected ? 'text-primary' : 'opacity-0'}`}
                        />
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Pliego 2 (Solo si activa combinar, límite 2 papeles) */}
              {combinarPapel && (
                <div className="mt-1 rounded-2xl bg-secondary-container/20 border border-primary/20 p-3.5 animate-fade-in">
                  <span className="text-[10px] font-bold text-primary uppercase block mb-1.5">
                    Segundo Pliego de Papel (Máx. 2 colores):
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {listaPapeles.map((item) => {
                      const selected = papelId2 === item.id
                      return (
                        <button
                          key={`papel2-${item.id}`}
                          type="button"
                          onClick={() => {
                            setPapelId2(item.id)
                          }}
                          className={`flex items-center justify-between rounded-xl px-3 py-2 text-left transition-all ${
                            selected
                              ? 'bg-primary text-on-primary shadow-xs'
                              : 'bg-surface-container-lowest text-on-surface ring-1 ring-surface-variant/70 hover:bg-surface-container-high'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="h-3 w-3 shrink-0 rounded-full border border-black/20"
                              style={{ backgroundColor: item.hex }}
                            />
                            <span className="truncate text-[11px] font-bold">{item.nombre}</span>
                          </div>
                          <Icon
                            name="check"
                            className={`text-[14px] ${selected ? 'text-on-primary' : 'opacity-0'}`}
                          />
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* 4. COLOR DEL MOÑO (INDEPENDIENTE DE ROSAS Y PAPEL) */}
            <div className="flex flex-col gap-2 pt-2 border-t border-surface-variant/40">
              <label className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider flex items-center justify-between">
                <span>4. Color del Moño de Satín (Listón)</span>
                <span className="text-primary font-bold">{textoMono}</span>
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {listaMonos.map((item) => {
                  const selected = monoColor === item.id
                  return (
                    <button
                      key={`mono-${item.id}`}
                      type="button"
                      onClick={() => {
                        setMonoColor(item.id)
                      }}
                      className={`flex items-center gap-2 rounded-xl p-2.5 text-left transition-all ${
                        selected
                          ? 'bg-primary text-on-primary shadow-sm ring-1 ring-primary'
                          : 'bg-surface-container-low text-on-surface ring-1 ring-surface-variant/70 hover:bg-surface-container-high'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/50 shadow-xs"
                        style={{ backgroundColor: item.hex }}
                      />
                      <span className="truncate text-[11px] font-bold">{item.nombre}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* 5. DEDICATORIA CALIGRAFIADA EN TARJETA */}
            <div className="flex flex-col gap-2.5 pt-2 border-t border-surface-variant/40">
              <label className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider flex items-center gap-1.5">
                <Icon name="history_edu" className="text-[16px] text-primary" />
                5. Dedicatoria Caligrafiada en Tarjeta (Opcional)
              </label>

              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Para: (ej. Valeria)"
                  value={dedicatoriaPara}
                  onChange={(e) => setDedicatoriaPara(e.target.value)}
                  className="rounded-xl bg-surface-container-low px-3 py-2 text-[12px] text-on-surface ring-1 ring-surface-variant/70 outline-none"
                />
                <input
                  type="text"
                  placeholder="De parte de: (ej. Carlos)"
                  value={dedicatoriaDe}
                  onChange={(e) => setDedicatoriaDe(e.target.value)}
                  className="rounded-xl bg-surface-container-low px-3 py-2 text-[12px] text-on-surface ring-1 ring-surface-variant/70 outline-none"
                />
              </div>

              <textarea
                rows={2}
                placeholder="Escribe el mensaje manuscrito que caligrafiará el taller..."
                value={dedicatoriaMensaje}
                onChange={(e) => setDedicatoriaMensaje(e.target.value)}
                className="rounded-xl bg-surface-container-low p-3 text-[12px] text-on-surface ring-1 ring-surface-variant/70 outline-none resize-none"
              />
            </div>
          </section>
        )}

        {/* SECCIÓN 2: DATOS DEL CLIENTE, LOGÍSTICA Y NOTA INTERNA */}
        <section className="flex flex-col gap-4 rounded-2xl bg-surface-container-lowest p-4 md:p-6 shadow-sm ring-1 ring-surface-variant/60">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-secondary-container/30 text-primary">
              <Icon name="badge" className="text-[17px]" />
            </span>
            <h3 className="font-headline text-base md:text-lg font-bold text-on-surface">
              Datos del Cliente & Logística
            </h3>
          </div>

          <div className="flex flex-col gap-3.5">
            <div>
              <label className="text-[11px] font-bold text-on-surface-variant">
                Nombre o Apodo del Comprador:
              </label>
              <div className="mt-1 flex items-center gap-2 rounded-xl bg-surface-container-low px-3 py-2.5 ring-1 ring-surface-variant/70">
                <Icon name="person" className="text-[18px] text-primary" />
                <input
                  type="text"
                  value={clienteNombre}
                  onChange={(e) => setClienteNombre(e.target.value)}
                  placeholder="Nombre del cliente (opcional)"
                  className="w-full bg-transparent text-[13px] text-on-surface outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-on-surface-variant">WhatsApp / Celular (10 dígitos):</label>
                <div className="mt-1 flex items-center gap-2 rounded-xl bg-surface-container-low px-3 py-2.5 ring-1 ring-surface-variant/70">
                  <Icon name="chat" className="text-[17px] text-tertiary" />
                  <input
                    type="text"
                    value={clienteTelefono}
                    onChange={(e) => setClienteTelefono(e.target.value)}
                    inputMode="tel"
                    placeholder="55 1234 5678 (opcional)"
                    className="w-full bg-transparent text-[13px] text-on-surface outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-on-surface-variant">Fecha & Hora Entrega:</label>
                <div className="mt-1 flex items-center gap-2 rounded-xl bg-surface-container-low px-3 py-2.5 ring-1 ring-surface-variant/70">
                  <Icon name="schedule" className="text-[17px] text-primary" />
                  <input
                    type="text"
                    value={fechaEntrega}
                    onChange={(e) => setFechaEntrega(e.target.value)}
                    placeholder={esExistencia ? 'Inmediato en mostrador' : 'Mañana 4:30 PM'}
                    className="w-full bg-transparent text-[13px] text-on-surface outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Modalidad de Entrega */}
            <div className="flex flex-col gap-1.5 pt-1">
              <label className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">
                Modalidad de Entrega
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setEntrega('recoger')
                  }}
                  className={`flex flex-col items-center justify-center rounded-xl p-3 text-center transition-all ${
                    entrega === 'recoger'
                      ? 'bg-primary text-on-primary shadow-sm ring-1 ring-primary'
                      : 'bg-surface-container-low text-on-surface ring-1 ring-surface-variant/70 hover:bg-surface-container-high'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-[12px] font-bold">
                    <Icon name="storefront" className="text-[16px]" />
                    Mostrador / Atelier
                  </div>
                  <span
                    className={`text-[10px] mt-0.5 ${
                      entrega === 'recoger' ? 'text-on-primary/80' : 'text-on-surface-variant'
                    }`}
                  >
                    Sin Costo Extra ($0 MXN)
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEntrega('envio')
                  }}
                  className={`flex flex-col items-center justify-center rounded-xl p-3 text-center transition-all ${
                    entrega === 'envio'
                      ? 'bg-primary text-on-primary shadow-sm ring-1 ring-primary'
                      : 'bg-surface-container-low text-on-surface ring-1 ring-surface-variant/70 hover:bg-surface-container-high'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-[12px] font-bold">
                    <Icon name="local_shipping" className="text-[16px]" />
                    Envío Domicilio CDMX
                  </div>
                  <span
                    className={`text-[10px] mt-0.5 ${
                      entrega === 'envio' ? 'text-on-primary/80' : 'text-on-surface-variant'
                    }`}
                  >
                    {costoEnvio === null ? 'Con costo de envío' : `+ ${formatMxn(costoEnvio)} MXN`}
                  </span>
                </button>
              </div>
            </div>

            {entrega === 'envio' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  aria-label="Calle y número"
                  value={calle}
                  onChange={(e) => setCalle(e.target.value)}
                  placeholder="Calle y número"
                  className="sm:col-span-3 rounded-xl bg-surface-container-low px-3.5 py-2.5 text-[12px] text-on-surface ring-1 ring-surface-variant/70 outline-none"
                />
                <input
                  type="text"
                  aria-label="Colonia"
                  value={colonia}
                  onChange={(e) => setColonia(e.target.value)}
                  placeholder="Colonia"
                  className="sm:col-span-2 rounded-xl bg-surface-container-low px-3.5 py-2.5 text-[12px] text-on-surface ring-1 ring-surface-variant/70 outline-none"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Código postal"
                  value={codigoPostal}
                  onChange={(e) => setCodigoPostal(e.target.value.replace(/\D/g, '').slice(0, 5))}
                  placeholder="C.P."
                  className="rounded-xl bg-surface-container-low px-3.5 py-2.5 text-[12px] text-on-surface ring-1 ring-surface-variant/70 outline-none"
                />
              </div>
            )}

            {/* Dedicatoria condicional para Ramos de Existencia si se eligió Envío */}
            {esExistencia && entrega === 'envio' && (
              <div className="flex flex-col gap-2.5 rounded-2xl bg-secondary-container/20 border border-primary/20 p-4 animate-fade-in">
                <label className="text-[11px] font-bold text-primary uppercase tracking-wider flex items-center gap-1.5">
                  <Icon name="history_edu" className="text-[16px]" />
                  Tarjeta de Dedicatoria Caligrafiada (Envío a Domicilio)
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="Para: (ej. Valeria)"
                    value={dedicatoriaPara}
                    onChange={(e) => setDedicatoriaPara(e.target.value)}
                    className="rounded-xl bg-surface-container-lowest px-3 py-2 text-[12px] text-on-surface ring-1 ring-surface-variant/70 outline-none"
                  />
                  <input
                    type="text"
                    placeholder="De: (ej. Carlos)"
                    value={dedicatoriaDe}
                    onChange={(e) => setDedicatoriaDe(e.target.value)}
                    className="rounded-xl bg-surface-container-lowest px-3 py-2 text-[12px] text-on-surface ring-1 ring-surface-variant/70 outline-none"
                  />
                </div>
                <textarea
                  rows={2}
                  placeholder="Mensaje de amor, felicitación o dedicatoria para incluir con el ramo..."
                  value={dedicatoriaMensaje}
                  onChange={(e) => setDedicatoriaMensaje(e.target.value)}
                  className="rounded-xl bg-surface-container-lowest p-3 text-[12px] text-on-surface ring-1 ring-surface-variant/70 outline-none resize-none"
                />
              </div>
            )}

            {/* Nota Interna del Vendedor / Taller */}
            <div>
              <label className="text-[11px] font-bold text-on-surface-variant flex items-center gap-1.5">
                <Icon name="sticky_note_2" className="text-[15px] text-tertiary" />
                Nota Interna del Taller (Instrucciones para floristas):
              </label>
              <input
                type="text"
                value={notaInterna}
                onChange={(e) => setNotaInterna(e.target.value)}
                placeholder="Ej. Entregar en bolsa especial, cliente recoge 5pm, añadir listón largo..."
                className="mt-1 w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-[12px] text-on-surface ring-1 ring-surface-variant/70 outline-none"
              />
            </div>

            {/* Esquema de Cobro */}
            <div className="flex flex-col gap-1.5 pt-1">
              <label className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">
                Esquema de Cobro
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setModalidad('completo')
                  }}
                  className={`flex flex-col items-center justify-center rounded-xl p-3 text-center transition-all ${
                    modalidad === 'completo'
                      ? 'bg-secondary-container/40 text-primary ring-2 ring-primary shadow-sm'
                      : 'bg-surface-container-low text-on-surface ring-1 ring-surface-variant/70 hover:bg-surface-container-high'
                  }`}
                >
                  <div className="flex items-center gap-1 text-[11px] font-bold">
                    <Icon name="check_circle" className="text-[15px]" />
                    Pago Total 100% {esExistencia && '(Recomendado)'}
                  </div>
                  <span className="text-[12px] font-headline font-bold text-primary mt-0.5">
                    {pesos(total)} MXN
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setModalidad('anticipo')
                  }}
                  className={`flex flex-col items-center justify-center rounded-xl p-3 text-center transition-all ${
                    modalidad === 'anticipo'
                      ? 'bg-secondary-container/40 text-primary ring-2 ring-primary shadow-sm'
                      : 'bg-surface-container-low text-on-surface ring-1 ring-surface-variant/70 hover:bg-surface-container-high'
                  }`}
                >
                  <div className="flex items-center gap-1 text-[11px] font-bold">
                    <Icon name="donut_large" className="text-[15px]" />
                    Anticipo {cotizacion ? `${cotizacion.deposit_percent}%` : ''}
                  </div>
                  <span className="text-[12px] font-headline font-bold text-primary mt-0.5">
                    {pesos(montoAnticipo)} MXN
                  </span>
                </button>
              </div>
            </div>

            {(errorVenta || errorCotizacion) && (
              <div role="alert" className="rounded-xl bg-error-container p-3 text-[12px] font-semibold text-on-error-container">
                <p>{errorVenta ?? errorCotizacion}</p>
                {errorCotizacion && (
                  <button type="button" onClick={recotizar} className="mt-1 underline">
                    Volver a calcular
                  </button>
                )}
              </div>
            )}

            {/* BOTONES DE ACCIÓN: cobrar con QR o registrar sin cobro */}
            {venta ? (
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setMostrarCobro(true)}
                  className="flex flex-1 min-h-12 items-center justify-center gap-2 rounded-xl bg-tertiary px-4 py-3 text-[13px] font-bold text-on-tertiary shadow-md active:scale-[0.98] transition-all"
                >
                  <Icon name="qr_code_2" className="text-[20px]" />
                  <span>Ver cobro de {venta.folio}</span>
                </button>
                <button
                  type="button"
                  onClick={nuevaVenta}
                  className="flex flex-1 min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-[13px] font-bold text-on-primary shadow-md active:scale-[0.98] transition-all"
                >
                  <Icon name="add_shopping_cart" className="text-[20px]" />
                  <span>Nueva venta</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => registrarVenta('qr')}
                  disabled={enviando !== null || !cotizacion}
                  className="flex flex-1 min-h-12 items-center justify-center gap-2 rounded-xl bg-tertiary px-4 py-3 text-[13px] font-bold text-on-tertiary shadow-md hover:bg-tertiary/95 active:scale-[0.98] transition-all disabled:opacity-60"
                >
                  {enviando === 'qr' ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      <span>Generando cobro...</span>
                    </>
                  ) : (
                    <>
                      <Icon name="qr_code_2" className="text-[20px]" />
                      <span>
                        {cotizando
                          ? 'Calculando total...'
                          : `Cobrar con QR ${montoATransferir ? formatMxn(montoATransferir) : ''}`}
                      </span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => registrarVenta('none')}
                  disabled={enviando !== null || !cotizacion}
                  className="flex flex-1 min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-[13px] font-bold text-on-primary shadow-md hover:bg-primary/95 active:scale-[0.98] transition-all disabled:opacity-60"
                >
                  <Icon name={enviando === 'none' ? 'sync' : 'save'} className={`text-[20px] ${enviando === 'none' ? 'animate-spin' : ''}`} />
                  <span>Registrar sin cobrar</span>
                </button>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* ============================================================== */}
      {/* COLUMNA DERECHA: Tarjeta de Cobro por QR para el Cliente       */}
      {/* En desktop (lg+) queda a la derecha fija (sticky).             */}
      {/* En móvil queda abajo (order-2), después del formulario.        */}
      {/* ============================================================== */}
      <div className="lg:col-span-5 lg:sticky lg:top-24 order-2 w-full">
        <section
          ref={tarjetaRef}
          className="flex flex-col gap-4 rounded-3xl bg-surface-container-lowest p-5 md:p-6 shadow-md ring-1 ring-surface-variant/70"
        >
          {/* Encabezado de la Tarjeta */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-secondary-container/30 text-primary">
                <Icon name="qr_code_scanner" className="text-[18px]" />
              </span>
              <h3 className="font-headline text-base md:text-lg font-bold text-on-surface">
                Cobro por Código QR
              </h3>
            </div>
            <span className="rounded-full bg-surface-container px-2.5 py-0.5 text-[10px] font-bold text-on-surface-variant">
              {venta ? 'Venta registrada' : 'Sin registrar'}
            </span>
          </div>

          {/* Tarjeta Visual de Cobro */}
          <div className="rounded-2xl border border-primary/20 bg-gradient-to-b from-surface-container-lowest via-surface-container-low to-surface-container-low p-5 shadow-sm flex flex-col items-center text-center gap-4">
            {/* Título de Marca */}
            <div>
              <p className="font-headline text-lg font-bold text-primary">Dulce Eternidad</p>
              <p className="text-[10px] text-on-surface-variant">Atelier Floral CDMX • Rosas Eternas</p>
              <span className="mt-1 inline-block rounded-full bg-primary/10 px-2 py-0.5 font-mono text-[9px] font-bold text-primary uppercase">
                {vista.esExistencia ? 'Venta de Mostrador' : 'Encargo en Taller'}
              </span>
            </div>

            {/* El QR se muestra en grande en la pantalla de cobro, solo con la venta registrada */}
            <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-surface-variant/80 bg-surface-container-lowest/60 p-6 w-full text-center gap-3">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary-container/30 text-primary">
                <Icon name={venta ? 'qr_code_2' : 'point_of_sale'} className="text-[30px]" />
              </span>
              <div>
                <p className="text-[13px] font-bold text-on-surface">
                  {venta ? `Venta ${venta.folio}` : 'Aún no se genera el cobro'}
                </p>
                <p className="text-[11px] text-on-surface-variant mt-1 max-w-[240px]">
                  {venta
                    ? 'Abre la pantalla de cobro para mostrar el QR y ver si ya se pagó.'
                    : 'Al cobrar se registra la venta y el servidor genera el QR con el monto exacto.'}
                </p>
              </div>
              {venta && (
                <button
                  type="button"
                  onClick={() => setMostrarCobro(true)}
                  className="flex items-center gap-2 rounded-xl bg-tertiary px-4 py-2.5 text-[12px] font-bold text-on-tertiary shadow-sm hover:opacity-95 active:scale-95 transition-all"
                >
                  <Icon name="open_in_full" className="text-[16px]" />
                  <span>Abrir pantalla de cobro</span>
                </button>
              )}
            </div>

            {/* Desglose del Ramo */}
            <div className="w-full space-y-2 border-t border-surface-variant/50 pt-3 text-left text-[12px]">
              <div className="flex items-baseline justify-between">
                <span className="font-bold text-on-surface truncate max-w-[190px]">
                  {vista.nombreRamo}
                </span>
                <span className="font-headline font-bold text-primary shrink-0">
                  {pesos(vista.precioRamo)} MXN
                </span>
              </div>

              <div className="space-y-1 text-[11px] text-on-surface-variant">
                <div className="flex justify-between">
                  <span className="font-medium">Flores:</span>{' '}
                  <span className="font-semibold text-on-surface text-right">
                    {vista.piezasRosas} rosas • {vista.colorFlores}
                  </span>
                </div>
                {!vista.esExistencia && (
                  <>
                    <div className="flex justify-between">
                      <span className="font-medium">Papel:</span>{' '}
                      <span className="font-semibold text-on-surface text-right truncate max-w-[180px]">
                        {vista.textoColorPapel}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium">Moño:</span>{' '}
                      <span className="font-semibold text-on-surface text-right">
                        {vista.textoMono}
                      </span>
                    </div>
                  </>
                )}
                <div className="flex justify-between">
                  <span className="font-medium">Entrega:</span>{' '}
                  <span className="font-semibold text-on-surface text-right">{vista.fechaEntrega}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-medium">Modalidad:</span>{' '}
                  <span className="font-semibold text-on-surface text-right">
                    {vista.modalidadEntrega}
                  </span>
                </div>
              </div>

              {/* Monto a Cobrar Destacado */}
              <div className="mt-2.5 flex items-center justify-between rounded-xl bg-surface-container-lowest p-3.5 ring-1 ring-surface-variant/70">
                <div>
                  <span className="block text-[9px] font-bold text-on-surface-variant uppercase tracking-wider">
                    Monto a cobrar:
                  </span>
                  <span className="font-headline text-2xl font-bold text-primary">
                    {pesos(vista.montoATransferir)} <span className="text-[11px] font-normal">MXN</span>
                  </span>
                </div>
                <div className="text-right">
                  <span className="block text-[9px] font-bold text-on-surface-variant uppercase tracking-wider">
                    Total:
                  </span>
                  <span className="text-[13px] font-bold text-on-surface">
                    {pesos(vista.total)} MXN
                  </span>
                  {vista.iva && (
                    <span className="block text-[9px] text-on-surface-variant">
                      IVA incluido: {formatMxnExact(vista.iva)}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Botón WhatsApp para compartir resumen al comprador */}
          <a
            href={waUrl(mensajeCompartir, vista.telefono ? `52${vista.telefono}` : undefined)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-tertiary px-4 py-3 text-[13px] font-bold text-on-tertiary shadow-md transition-transform hover:opacity-95 active:scale-[0.98]"
          >
            <Icon name="chat" className="text-[18px]" />
            Compartir Resumen por WhatsApp
          </a>

        </section>
      </div>

      {venta && mostrarCobro && (
        <CobroVentaModal
          ventaId={venta.id}
          cobroId={venta.cobroId}
          onClose={() => setMostrarCobro(false)}
          onNuevaVenta={nuevaVenta}
          onLiquidada={marcarListaTrasPago}
        />
      )}
    </div>
  )
}
