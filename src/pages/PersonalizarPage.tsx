import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AppShell } from '../components/layout/AppShell'
import { Icon } from '../components/ui/Icon'
import { Cargando, ErrorBloque } from '../components/ui/Estados'
import { BouquetCanvas } from '../components/canvas/BouquetCanvas'
import { useCart } from '../context/CartContext'
import { useCheckout } from '../context/CheckoutContext'
import { opcionesActivas, type ItemCatalogo } from '../api/catalogos'
import { useCatalogos } from '../hooks/useCatalogos'
import { useCotizacion } from '../hooks/useCotizacion'
import { capaRamo } from '../lib/imagenes'
import { crearMiniaturaRamo } from '../lib/miniaturaRamo'
import { formatMxn } from '../lib/format'
import { waUrl } from '../lib/whatsapp'
import type { MetodoEntrega, Producto, RenglonVenta } from '../types/models'

type Cantidad = 6 | 12 | 24 | 50
const TAMANOS: Cantidad[] = [6, 12, 24, 50]
const CLAVE_PLIEGO = 'pliego-combinado'

type Opcion = { id: string; nombre: string; hex: string }

function opcionesDeColor(lista: ItemCatalogo[] | undefined): Opcion[] {
  return opcionesActivas(lista).map((c) => ({
    id: c.clave,
    nombre: c.nombre,
    hex: c.valorhex || '#6b1d2f',
  }))
}

export function PersonalizarPage() {
  const navigate = useNavigate()
  const { startCheckout } = useCheckout()
  const { catalogos, error: errorCatalogos, recargar } = useCatalogos(true)
  const { agregar } = useCart()
  const [errorCarrito, setErrorCarrito] = useState<string | null>(null)

  // 1. Cantidad de rosas
  const [rosas, setRosas] = useState<Cantidad>(12)

  // 2. Color de rosas (máximo 2 colores combinados). Se guardan claves del catálogo.
  const [rosaElegida1, setRosaColor1Id] = useState('')
  const [combinarRosas, setCombinarRosas] = useState<boolean>(false)
  const [rosaElegida2, setRosaColor2Id] = useState('')

  // 3. Envoltura de papel coreano (máximo 2 colores combinados)
  const [papelElegido1, setPapelColor1Id] = useState('')
  const [esPliegoCombinado, setEsPliegoCombinado] = useState<boolean>(false)
  const [papelElegido2, setPapelColor2Id] = useState('')

  // 4. Color del moño / listón (independiente)
  const [monoElegido, setMonoColorId] = useState('')

  // 5. Extras de lujo
  const [extrasElegidos, setExtrasSeleccionados] = useState<string[]>([])

  // 6. Dedicatoria
  const [para, setPara] = useState('')
  const [de, setDe] = useState('')
  const [mensajeCaligrafia, setMensajeCaligrafia] = useState('')

  // 7. Entrega
  const [entrega, setEntrega] = useState<MetodoEntrega>('envio')

  // Opciones activas del servidor
  const coloresRosas = opcionesDeColor(catalogos?.ColoresRosas)
  const papeles = opcionesDeColor(catalogos?.Papeles)
  const monos = opcionesDeColor(catalogos?.Listones)
  const extrasActivos = opcionesActivas(catalogos?.Extras)
  const extraPliego = extrasActivos.find((e) => e.clave === CLAVE_PLIEGO)
  const extrasDisponibles = extrasActivos.filter((e) => e.clave !== CLAVE_PLIEGO)

  // Búsqueda de objetos seleccionados (la primera opción activa por omisión)
  const sinOpcion: Opcion = { id: '', nombre: '', hex: '#6b1d2f' }
  const colorRosa1 = coloresRosas.find((l) => l.id === rosaElegida1) ?? coloresRosas[0] ?? sinOpcion
  const colorRosa2 = coloresRosas.find((l) => l.id === rosaElegida2) ?? coloresRosas[1] ?? colorRosa1
  const papel1 = papeles.find((p) => p.id === papelElegido1) ?? papeles[0] ?? sinOpcion
  const papel2 = papeles.find((p) => p.id === papelElegido2) ?? papeles[1] ?? papel1
  const colorMono = monos.find((m) => m.id === monoElegido) ?? monos[0] ?? sinOpcion
  const rosaColor1Id = colorRosa1.id
  const rosaColor2Id = colorRosa2.id
  const papelColor1Id = papel1.id
  const papelColor2Id = papel2.id
  const monoColorId = colorMono.id
  const extrasSeleccionados = extrasElegidos.filter((id) =>
    extrasDisponibles.some((e) => e.clave === id),
  )
  const nombreExtra = (id: string) => extrasDisponibles.find((e) => e.clave === id)?.nombre ?? id

  // Formateo de descripciones de color
  const textoColorRosas =
    combinarRosas && rosaColor1Id !== rosaColor2Id
      ? `${colorRosa1.nombre} + ${colorRosa2.nombre} (Bicolor)`
      : colorRosa1.nombre

  const bicolorPapel = esPliegoCombinado && papelColor1Id !== papelColor2Id
  const textoColorPapel = bicolorPapel ? `${papel1.nombre} + ${papel2.nombre} (Bicolor)` : papel1.nombre

  // Precios: siempre los que responde el servidor (tarifa por rosa, extras, IVA y envío).
  const extrasDePrueba = extrasActivos.slice(0, 10).map((e) => ({ key: e.clave }))
  const { cotizacion: precios } = useCotizacion(
    catalogos
      ? TAMANOS.map((roses, indice) => ({
          custom: { roses },
          qty: 1,
          extras: indice === 0 ? extrasDePrueba : undefined,
        }))
      : null,
    'pickup',
    true,
  )
  const precioExtra = (clave: string) => {
    const extra = precios?.items[0]?.extras.find((e) => e.key === clave)
    return extra ? formatMxn(extra.line_total) : '—'
  }

  const clavesExtras = [
    ...extrasSeleccionados,
    ...(bicolorPapel && extraPliego ? [CLAVE_PLIEGO] : []),
  ]
  const renglon: RenglonVenta | null = catalogos
    ? {
        custom: { roses: rosas, rose_color: rosaColor1Id, paper: papelColor1Id, ribbon: monoColorId },
        qty: 1,
        extras: clavesExtras.map((key) => ({ key })),
      }
    : null
  const {
    cotizacion,
    error: errorCotizacion,
    recargar: recotizar,
  } = useCotizacion(renglon ? [renglon] : null, entrega === 'envio' ? 'delivery' : 'pickup', true)
  const textoTotal = cotizacion ? formatMxn(cotizacion.total) : '—'

  const toggleExtra = (id: string) => {
    setExtrasSeleccionados((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  // Generar producto virtual personalizado para el Checkout
  const armarProducto = async (): Promise<Producto | null> => {
    if (!cotizacion) return null
    // Miniatura con los colores elegidos; si el navegador no puede, la foto neutra.
    const miniatura = await crearMiniaturaRamo({
      rosas,
      rosaColor: colorRosa1.hex,
      papelColor: papel1.hex,
      monoColor: colorMono.hex,
    })
    const extrasTexto =
      extrasSeleccionados.length > 0
        ? extrasSeleccionados.map(nombreExtra).join(', ')
        : 'Sin extras'
    const precio = Number(cotizacion.items[0]?.unit_price ?? 0)

    const productoPersonalizado: Producto = {
      id: `custom-${Date.now()}`,
      sku: `DE-CUSTOM-${rosas}`,
      nombre: `Ramo Personalizado ${rosas} Rosas (${textoColorRosas})`,
      descripcion: `Papel: ${textoColorPapel} • Moño: ${colorMono.nombre} • Extras: ${extrasTexto} • Dedicatoria: "${mensajeCaligrafia || 'Sin mensaje'}"`,
      tipo: 'arreglo',
      categoria: 'Personalizados',
      ocasion: 'todas',
      coleccion: 'coreanos',
      color: textoColorRosas,
      piezas: rosas,
      stock: 1,
      badge: 'Diseño Taller 3D',
      image_url: miniatura ?? capaRamo(rosas, 'rosas', catalogos?.CapasRamo),
      estado: 'activo',
      precioUnitario: precio,
      montoAnticipo: precio,
      tasaIva: 0.16,
      ivaIncluido: true,
      creadoEn: new Date().toISOString(),
      actualizadoEn: new Date().toISOString(),
      personalizacion: {
        rosas,
        colorRosas: rosaColor1Id,
        papel: papelColor1Id,
        liston: monoColorId,
        extras: clavesExtras,
        dedicatoria:
          para.trim() || de.trim() || mensajeCaligrafia.trim()
            ? {
                to: para.trim() || undefined,
                from: de.trim() || undefined,
                message: mensajeCaligrafia.trim() || undefined,
              }
            : undefined,
        textoRosas: textoColorRosas,
        textoPapel: textoColorPapel,
        textoMono: colorMono.nombre,
      },
    }

    return productoPersonalizado
  }

  // La miniatura tarda un instante: un segundo toque no debe agregar otro ramo.
  const armando = useRef(false)
  const armarUnaVez = async (): Promise<Producto | null> => {
    if (armando.current) return null
    armando.current = true
    try {
      return await armarProducto()
    } finally {
      armando.current = false
    }
  }

  const handleContinuarCheckout = async () => {
    const producto = await armarUnaVez()
    if (!producto) return
    startCheckout(producto, entrega)
    navigate('/checkout')
  }

  const handleAgregarCarrito = async () => {
    const producto = await armarUnaVez()
    if (!producto) return
    if (agregar(producto) === 'lleno') {
      setErrorCarrito('Tu carrito está lleno (20 ramos distintos). Finaliza ese pedido para agregar más.')
      return
    }
    setErrorCarrito(null)
    navigate('/carrito')
  }

  const mensajeWhatsApp = `🌸 *Cotización Ramo Personalizado - Atelier 3D CDMX*
Hola Dulce Eternidad, diseñé un ramo en su Taller 3D con estas especificaciones:
• *Cantidad:* ${rosas} Rosas Eternas
• *Color de rosas:* ${textoColorRosas}
• *Color de papel:* ${textoColorPapel}
• *Color del moño:* ${colorMono.nombre}
• *Extras de lujo:* ${
    extrasSeleccionados.length > 0 ? extrasSeleccionados.map(nombreExtra).join(', ') : 'Ninguno'
  }
• *Entrega:* ${entrega === 'envio' ? 'Envío a domicilio CDMX' : 'Recoger en taller'}
• *Para:* ${para || 'N/A'} (De: ${de || 'N/A'})
• *Dedicatoria manuscrita:* "${mensajeCaligrafia || 'Sin dedicatoria'}"
${cotizacion ? `• *Total:* ${textoTotal} MXN\n` : ''}
¿Podrían confirmarme si pueden confeccionarlo? ✨`

  if (!catalogos) {
    return (
      <AppShell kicker="Taller 3D" showFab={false}>
        <div className="mx-auto w-full max-w-md rounded-3xl bg-surface-container-lowest p-6 shadow-sm ring-1 ring-surface-variant/60">
          {errorCatalogos ? (
            <ErrorBloque mensaje={`No pudimos cargar las opciones del Taller. ${errorCatalogos}`} onReintentar={recargar} />
          ) : (
            <Cargando texto="Preparando el Taller 3D..." />
          )}
        </div>
      </AppShell>
    )
  }

  return (
    <AppShell kicker="Taller 3D" showFab={false}>
      <div className="flex flex-col gap-4 pb-10 md:gap-6">
        {/* Encabezado */}
        <div className="flex flex-col gap-1">
          <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-secondary-container/40 px-3 py-1 text-[11px] font-bold text-primary">
            <Icon name="palette" className="text-[16px]" />
            Configurador Artesanal en Tiempo Real
          </div>
          <h2 className="font-headline text-2xl md:text-3xl font-bold text-on-surface">
            Diseña tu Propio Ramo Eterno
          </h2>
          <p className="text-[12px] md:text-[13px] text-on-surface-variant max-w-2xl leading-relaxed">
            Personaliza el tamaño, combinación de rosas, envoltura coreana y moño satinado con vista previa fotorrealista.
          </p>
        </div>

        {/* Layout en 2 Columnas en lg: */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* COLUMNA IZQUIERDA (lg:col-span-5 lg:sticky lg:top-24): Visualizador por Capas */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 flex flex-col gap-4">
            <div className="relative isolate">
              {/* Bouquet Canvas: Teñido con el primer color seleccionado */}
              <BouquetCanvas
                cantidad={rosas}
                rosaColor={colorRosa1.hex}
                rosaColorNombre={textoColorRosas}
                papelColor1={papel1.hex}
                papelColor1Nombre={textoColorPapel}
                monoColor={colorMono.hex}
                monoColorNombre={colorMono.nombre}
                esPliegoCombinado={esPliegoCombinado}
                papelColor2={papel2.hex}
                papelColor2Nombre={papel2.nombre}
                extras={extrasSeleccionados}
                capas={catalogos.CapasRamo}
              />

              {/* Badges Flotantes Informativos con Especificaciones Claras */}
              <div className="absolute top-3 left-3 flex flex-col items-start gap-1.5 pointer-events-none z-50">
                <span className="rounded-full bg-surface-container-lowest/95 px-3 py-1 text-[11px] font-bold text-primary shadow-sm backdrop-blur-md">
                  🌹 {rosas} Rosas • {textoColorRosas}
                </span>
                <span className="rounded-full bg-black/70 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-sm backdrop-blur-md">
                  📜 Papel: {textoColorPapel}
                </span>
                <span className="rounded-full bg-surface-container-lowest/95 px-2.5 py-0.5 text-[10px] font-bold text-on-surface shadow-sm backdrop-blur-md">
                  🎀 Moño: {colorMono.nombre}
                </span>
              </div>

              {/* Badges de Extras activos */}
              {extrasSeleccionados.length > 0 && (
                <div className="absolute bottom-3 left-3 right-3 flex flex-wrap gap-1.5 pointer-events-none z-50">
                  {extrasSeleccionados.map((id) => {
                    return (
                      <span
                        key={id}
                        className="rounded-full bg-surface-container-lowest/95 px-2.5 py-0.5 text-[9px] font-bold text-tertiary shadow-sm backdrop-blur-md"
                      >
                        ✓ {nombreExtra(id)}
                      </span>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Vista Previa de Tarjeta de Caligrafía */}
            <div className="rounded-2xl border border-secondary-container/50 bg-gradient-to-b from-[#FFFDF9] to-[#F7F2EB] p-4 shadow-sm">
              <div className="flex items-center justify-between border-b border-surface-variant/40 pb-2 mb-2">
                <span className="text-[10px] font-bold text-primary uppercase tracking-wider flex items-center gap-1">
                  <Icon name="history_edu" className="text-[14px]" />
                  Tarjeta Caligrafiada Manuscrita
                </span>
                <span className="text-[10px] text-on-surface-variant font-medium">Incluida</span>
              </div>
              <p className="font-headline text-xs font-semibold text-primary">
                {para ? `Para: ${para}` : 'Para: Tu persona especial'}
              </p>
              <p className="mt-1 font-headline italic text-[13px] text-on-surface leading-snug">
                "{mensajeCaligrafia || 'Escribe aquí tu dedicatoria de amor, aniversario o felicitación...'}"
              </p>
              {de && (
                <p className="mt-1 text-right font-headline text-[11px] text-on-surface-variant">
                  — Con amor, {de}
                </p>
              )}
            </div>
          </div>

          {/* COLUMNA DERECHA (lg:col-span-7): Formulario y Controles */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            {/* 1. Cantidad de Rosas */}
            <section className="rounded-2xl bg-surface-container-lowest p-5 shadow-sm ring-1 ring-surface-variant/60">
              <label className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider block mb-3">
                1. ¿Cuántas rosas deseas en tu ramo?
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {TAMANOS.map((cantidad, indice) => {
                  const selected = rosas === cantidad
                  return (
                    <button
                      key={cantidad}
                      type="button"
                      onClick={() => setRosas(cantidad)}
                      className={`flex flex-col items-center justify-center rounded-2xl py-3 px-2 transition-all ${
                        selected
                          ? 'bg-secondary-container/30 text-primary ring-2 ring-primary shadow-sm'
                          : 'bg-surface-container-low text-on-surface ring-1 ring-surface-variant/60 hover:bg-surface-container'
                      }`}
                    >
                      <span className="text-[18px] font-headline font-bold">{cantidad}</span>
                      <span className="text-[10px] text-on-surface-variant font-bold">Rosas</span>
                      <span className="mt-1 text-[11px] font-bold text-primary">
                        {precios ? formatMxn(precios.items[indice].unit_price) : '—'}
                      </span>
                    </button>
                  )
                })}
              </div>
            </section>

            {/* 2. Color de las Rosas (1 o 2 colores combinados) */}
            <section className="rounded-2xl bg-surface-container-lowest p-5 shadow-sm ring-1 ring-surface-variant/60 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div>
                  <label className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider block">
                    2. Color de las Flores (Rosas Eternas)
                  </label>
                  <span className="text-[11px] font-bold text-primary">
                    {textoColorRosas}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setCombinarRosas(!combinarRosas)}
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold transition-all ${
                    combinarRosas
                      ? 'bg-primary text-on-primary shadow-xs'
                      : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <Icon name={combinarRosas ? 'check_circle' : 'add_circle'} className="text-[14px]" />
                  <span>{combinarRosas ? 'Flores Bicolor (2 tonos)' : 'Combinar 2 colores'}</span>
                </button>
              </div>

              {/* Color Principal */}
              <div>
                <span className="text-[10px] font-bold text-on-surface-variant uppercase block mb-1.5">
                  Tono Principal de Rosas:
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {coloresRosas.map((item) => {
                    const selected = rosaColor1Id === item.id
                    return (
                      <button
                        key={`rosa1-${item.id}`}
                        type="button"
                        onClick={() => setRosaColor1Id(item.id)}
                        className={`flex items-center gap-2.5 rounded-xl p-2.5 text-left transition-all ${
                          selected
                            ? 'bg-secondary-container/30 ring-2 ring-primary shadow-sm'
                            : 'bg-surface-container-low text-on-surface ring-1 ring-surface-variant/60 hover:bg-surface-container'
                        }`}
                      >
                        <span
                          className="h-5 w-5 shrink-0 rounded-full border-2 border-white shadow-sm ring-1 ring-black/10"
                          style={{ backgroundColor: item.hex }}
                        />
                        <span className="truncate text-[12px] font-bold">{item.nombre}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Segundo Tono de Rosas (Solo si activa combinar, máximo 2 colores) */}
              {combinarRosas && (
                <div className="rounded-xl bg-secondary-container/20 border border-primary/20 p-3.5 flex flex-col gap-2 animate-fade-in">
                  <span className="text-[10px] font-bold text-primary uppercase">
                    Segundo Color Combinado de Rosas (Máx. 2 colores):
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {coloresRosas.map((item) => {
                      const selected = rosaColor2Id === item.id
                      return (
                        <button
                          key={`rosa2-${item.id}`}
                          type="button"
                          onClick={() => setRosaColor2Id(item.id)}
                          className={`flex items-center gap-2.5 rounded-xl p-2 text-left transition-all ${
                            selected
                              ? 'bg-primary text-on-primary shadow-xs ring-1 ring-primary'
                              : 'bg-surface-container-lowest text-on-surface ring-1 ring-surface-variant/60 hover:bg-surface-container'
                          }`}
                        >
                          <span
                            className="h-4 w-4 shrink-0 rounded-full border border-white/60 shadow-xs"
                            style={{ backgroundColor: item.hex }}
                          />
                          <span className="truncate text-[11px] font-bold">{item.nombre}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </section>

            {/* 3. Envoltura de Papel Coreano (1 o 2 colores combinados) */}
            <section className="rounded-2xl bg-surface-container-lowest p-5 shadow-sm ring-1 ring-surface-variant/60 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div>
                  <label className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider block">
                    3. Envoltura de Papel Coreano
                  </label>
                  <span className="text-[11px] font-bold text-primary">
                    {textoColorPapel}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setEsPliegoCombinado(!esPliegoCombinado)}
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold transition-all ${
                    esPliegoCombinado
                      ? 'bg-primary text-on-primary shadow-xs'
                      : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <Icon name={esPliegoCombinado ? 'check_circle' : 'add_circle'} className="text-[14px]" />
                  <span>
                    {esPliegoCombinado ? 'Papel Bicolor' : 'Combinar 2 papeles'}
                    {esPliegoCombinado && extraPliego ? ` (+ ${precioExtra(CLAVE_PLIEGO)})` : ''}
                  </span>
                </button>
              </div>

              {/* Pliego Principal */}
              <div>
                <span className="text-[10px] font-bold text-on-surface-variant uppercase block mb-1.5">
                  Pliego Principal de Papel:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {papeles.map((item) => {
                    const selected = papelColor1Id === item.id
                    return (
                      <button
                        key={`papel1-${item.id}`}
                        type="button"
                        onClick={() => setPapelColor1Id(item.id)}
                        className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-left transition-all ${
                          selected
                            ? 'bg-secondary-container/30 text-on-surface ring-2 ring-primary shadow-xs'
                            : 'bg-surface-container-low text-on-surface ring-1 ring-surface-variant/60 hover:bg-surface-container'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-4 w-4 shrink-0 rounded-full border border-black/20"
                            style={{ backgroundColor: item.hex }}
                          />
                          <span className="text-[12px] font-bold">{item.nombre}</span>
                        </div>
                        <span className="text-[10px] font-bold text-on-surface-variant">Incluido</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Pliego Secundario (Si está activo el toggle, límite 2 papeles) */}
              {esPliegoCombinado && (
                <div className="rounded-xl bg-secondary-container/20 border border-primary/20 p-3.5 flex flex-col gap-2.5 animate-fade-in">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-primary uppercase tracking-wider">
                      Pliego Secundario / Interior (Máx. 2 colores):
                    </span>
                    {extraPliego && (
                      <span className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                        + {precioExtra(CLAVE_PLIEGO)} MXN
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {papeles.map((item) => {
                      const selected = papelColor2Id === item.id
                      return (
                        <button
                          key={`papel2-${item.id}`}
                          type="button"
                          onClick={() => setPapelColor2Id(item.id)}
                          className={`flex items-center justify-between rounded-xl px-3 py-2 text-left transition-all ${
                            selected
                              ? 'bg-primary text-on-primary shadow-xs'
                              : 'bg-surface-container-lowest text-on-surface ring-1 ring-surface-variant/60 hover:bg-surface-container'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className="h-4 w-4 shrink-0 rounded-full border border-black/20"
                              style={{ backgroundColor: item.hex }}
                            />
                            <span className="text-[11px] font-bold">{item.nombre}</span>
                          </div>
                          {selected && <Icon name="check" className="text-[15px]" />}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </section>

            {/* 4. Color del Moño de Satín (Selector independiente) */}
            <section className="rounded-2xl bg-surface-container-lowest p-5 shadow-sm ring-1 ring-surface-variant/60">
              <div className="flex items-center justify-between mb-3">
                <label className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">
                  4. Color del Moño de Satín (Listón)
                </label>
                <span className="text-[11px] font-bold text-primary">
                  {colorMono.nombre}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {monos.map((item) => {
                  const selected = monoColorId === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setMonoColorId(item.id)}
                      className={`flex items-center gap-2 rounded-xl p-2.5 text-left transition-all ${
                        selected
                          ? 'bg-secondary-container/30 ring-2 ring-primary shadow-sm'
                          : 'bg-surface-container-low text-on-surface ring-1 ring-surface-variant/60 hover:bg-surface-container'
                      }`}
                    >
                      <span
                        className="h-5 w-5 shrink-0 rounded-full border-2 border-white shadow-sm ring-1 ring-black/10"
                        style={{ backgroundColor: item.hex }}
                      />
                      <span className="truncate text-[11px] font-bold">{item.nombre}</span>
                    </button>
                  )
                })}
              </div>
            </section>

            {/* 5. Toques de Lujo Artesanales (Opcional) */}
            <section className="rounded-2xl bg-surface-container-lowest p-5 shadow-sm ring-1 ring-surface-variant/60">
              <label className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider block mb-3">
                5. Toques de Lujo Artesanales (Opcional)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {extrasDisponibles.map((extra) => {
                  const active = extrasSeleccionados.includes(extra.clave)
                  return (
                    <button
                      key={extra.clave}
                      type="button"
                      onClick={() => toggleExtra(extra.clave)}
                      className={`flex flex-col items-start rounded-xl p-3 text-left transition-all ${
                        active
                          ? 'bg-tertiary-fixed/30 text-tertiary ring-2 ring-tertiary shadow-xs'
                          : 'bg-surface-container-low text-on-surface ring-1 ring-surface-variant/60 hover:bg-surface-container'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <Icon name={extra.icono || 'auto_awesome'} className="text-[16px]" />
                        <span className="text-[11px] font-bold leading-tight">{extra.nombre}</span>
                      </div>
                      <span className="mt-2 text-[10px] font-bold text-primary">
                        + {precioExtra(extra.clave)} MXN
                      </span>
                    </button>
                  )
                })}
              </div>
            </section>

            {/* 6. Dedicatoria para Caligrafía */}
            <section className="rounded-2xl bg-surface-container-lowest p-5 shadow-sm ring-1 ring-surface-variant/60">
              <label className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider block mb-3">
                6. Dedicatoria Manuscrita
              </label>
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="pz-1" className="text-[11px] font-semibold text-on-surface-variant">Para:</label>
                    <input id="pz-1"
                      type="text"
                      name="para"
                      autoComplete="off"
                      enterKeyHint="next"
                      value={para}
                      onChange={(e) => setPara(e.target.value)}
                      placeholder="Ej. Valeria"
                      className="mt-1 w-full rounded-xl bg-surface-container-low px-3 py-2 text-[12px] text-on-surface ring-1 ring-surface-variant/60 outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                  <div>
                    <label htmlFor="pz-2" className="text-[11px] font-semibold text-on-surface-variant">De parte de:</label>
                    <input id="pz-2"
                      type="text"
                      name="de"
                      autoComplete="off"
                      enterKeyHint="next"
                      value={de}
                      onChange={(e) => setDe(e.target.value)}
                      placeholder="Ej. Carlos"
                      className="mt-1 w-full rounded-xl bg-surface-container-low px-3 py-2 text-[12px] text-on-surface ring-1 ring-surface-variant/60 outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="pz-3" className="text-[11px] font-semibold text-on-surface-variant">Mensaje manuscrito:</label>
                  <textarea id="pz-3"
                    rows={3}
                    value={mensajeCaligrafia}
                    onChange={(e) => setMensajeCaligrafia(e.target.value)}
                    placeholder="Escribe el mensaje que nuestra calígrafa plasmará en la tarjeta de regalo..."
                    className="mt-1 w-full rounded-xl bg-surface-container-low px-3 py-2 text-[12px] text-on-surface ring-1 ring-surface-variant/60 outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>
            </section>

            {/* 7. Método de Entrega en CDMX */}
            <section className="rounded-2xl bg-surface-container-lowest p-5 shadow-sm ring-1 ring-surface-variant/60">
              <label className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider block mb-3">
                7. Método de Entrega en CDMX
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setEntrega('envio')}
                  className={`flex flex-col items-center justify-center rounded-xl p-3 text-center transition-all ${
                    entrega === 'envio'
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'bg-surface-container-low text-on-surface ring-1 ring-surface-variant/60 hover:bg-surface-container'
                  }`}
                >
                  <span className="text-[12px] font-bold">🛵 Envío a Domicilio</span>
                  <span className={`text-[10px] mt-0.5 ${entrega === 'envio' ? 'text-on-primary/80' : 'text-on-surface-variant'}`}>
                    {entrega === 'envio' && cotizacion
                      ? `+ ${formatMxn(cotizacion.shipping_cost)} MXN (CDMX)`
                      : 'Con costo de envío (CDMX)'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setEntrega('recoger')}
                  className={`flex flex-col items-center justify-center rounded-xl p-3 text-center transition-all ${
                    entrega === 'recoger'
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'bg-surface-container-low text-on-surface ring-1 ring-surface-variant/60 hover:bg-surface-container'
                  }`}
                >
                  <span className="text-[12px] font-bold">📦 Recoger en Local UPIICSA</span>
                  <span className={`text-[10px] mt-0.5 ${entrega === 'recoger' ? 'text-on-primary/80' : 'text-on-surface-variant'}`}>
                    Sin Costo Extra
                  </span>
                </button>
              </div>
            </section>

            {/* Barra de Cotización en Vivo y Botones de Acción */}
            <div className="rounded-2xl bg-surface-container-low p-5 flex flex-col gap-3 ring-1 ring-surface-variant/60">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">
                    Cotización Total del Ramo
                  </span>
                  <p className="font-headline text-2xl font-bold text-primary">
                    {textoTotal} <span className="text-[12px] font-normal text-on-surface-variant">MXN</span>
                  </p>
                  {cotizacion && (
                    <p className="text-[10px] text-on-surface-variant">
                      IVA incluido {formatMxn(cotizacion.tax_total)}
                      {Number(cotizacion.shipping_cost) > 0
                        ? ` • envío ${formatMxn(cotizacion.shipping_cost)}`
                        : ''}
                    </p>
                  )}
                </div>
                <div className="flex flex-col sm:items-end">
                  {cotizacion?.deposit_allowed && cotizacion.deposit_amount && (
                    <span className="rounded-full bg-tertiary-fixed/40 px-3 py-1 text-[11px] font-bold text-tertiary">
                      Anticipo ({cotizacion.deposit_percent}%): {formatMxn(cotizacion.deposit_amount)} MXN
                    </span>
                  )}
                  <span className="text-[10px] text-on-surface-variant mt-1">
                    {rosas} Rosas ({textoColorRosas}) • {esPliegoCombinado ? 'Papel Bicolor' : 'Papel único'}
                  </span>
                </div>
              </div>

              {errorCotizacion && (
                <div role="alert" className="rounded-xl bg-error-container p-3 text-[12px] font-semibold text-on-error-container">
                  {errorCotizacion}{' '}
                  <button type="button" onClick={recotizar} className="underline">
                    Volver a calcular
                  </button>
                </div>
              )}

              {errorCarrito && (
                <div role="alert" className="rounded-xl bg-error-container p-3 text-[12px] font-semibold text-on-error-container">
                  {errorCarrito}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-surface-variant/40">
                <button
                  type="button"
                  onClick={() => void handleContinuarCheckout()}
                  disabled={!cotizacion}
                  className="flex-1 flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-[14px] font-bold text-on-primary shadow-md hover:opacity-95 active:scale-[0.98] disabled:opacity-60 transition-all"
                >
                  <Icon name="arrow_forward" className="text-[18px]" />
                  Continuar al Checkout
                </button>

                <button
                  type="button"
                  onClick={() => void handleAgregarCarrito()}
                  disabled={!cotizacion}
                  className="flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-primary px-4 py-3 text-[13px] font-bold text-primary hover:bg-primary/5 active:scale-[0.98] disabled:opacity-60 transition-all"
                >
                  <Icon name="add_shopping_cart" className="text-[18px]" />
                  Agregar al carrito
                </button>

                <a
                  href={waUrl(mensajeWhatsApp)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-surface-container-lowest px-4 py-3 text-[13px] font-bold text-tertiary ring-1 ring-surface-variant hover:bg-surface-container active:scale-[0.98] transition-all"
                >
                  <Icon name="chat" className="text-[17px]" />
                  Cotizar vía WhatsApp
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  )
}
