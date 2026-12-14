import { useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { MarcaPeyCodi } from '../components/ui/MarcaPeyCodi'
import { Icon } from '../components/ui/Icon'
import { AvisoDemo } from '../components/ui/AvisoDemo'
import { AvisoSimplificado } from '../components/privacidad/AvisoSimplificado'
import { Cargando } from '../components/ui/Estados'
import { useCart } from '../context/CartContext'
import { useCheckout } from '../context/CheckoutContext'
import { ATELIER, SUCURSALES } from '../lib/atelier'
import { formatMxn, ZONA_MX } from '../lib/format'
import { guardarMiPedido } from '../lib/misPedidos'
import { waUrl } from '../lib/whatsapp'
import { crearPedidoTienda, type MetodoTienda, type NuevoPedidoTienda } from '../api/shop'
import { isApiError, mensajeError, pushPudoLlegar, segundosDeEspera } from '../api/client'
import { useEspera } from '../hooks/useEspera'
import { useCotizacion } from '../hooks/useCotizacion'
import { useEnLinea } from '../hooks/useEnLinea'
import { notaDePersonalizado, renglonDe } from '../lib/renglones'
import type { MetodoEntrega, ModalidadPago, Producto } from '../types/models'

type LineaCompra = { key: string; product: Producto; qty: number }

/** Canal por el que el atelier se comunica con quien compra. */
type CanalContacto = 'whatsapp' | 'messenger'

export function CheckoutPage() {
  const { product } = useCheckout()
  const { lineas: carrito } = useCart()
  const [params] = useSearchParams()
  // Desde el carrito se pagan todos sus renglones; "Comprar ahora" paga un solo ramo.
  const desdeCarrito = params.get('origen') === 'carrito'

  const lineas = useMemo<LineaCompra[]>(
    () => (desdeCarrito ? carrito : product ? [{ key: product.id, product, qty: 1 }] : []),
    [desdeCarrito, carrito, product],
  )

  // Sin un ramo elegido (entrada directa o datos viejos) no hay nada que cobrar.
  const incompleto = !desdeCarrito && product?.id.startsWith('custom-') && !product.personalizacion
  if (lineas.length === 0 || incompleto) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center bg-surface p-4 text-center">
        <div className="w-full max-w-md rounded-3xl bg-surface-container-lowest p-8 shadow-md ring-1 ring-surface-variant/60">
          <Icon name="local_florist" className="text-[34px] text-primary" />
          <h2 className="font-headline text-xl font-bold text-on-surface mt-3">
            {desdeCarrito ? 'Tu carrito está vacío' : 'Elige primero tu ramo'}
          </h2>
          <p className="text-[13px] text-on-surface-variant mt-1.5">
            {desdeCarrito
              ? 'Agrega ramos para continuar con el pago.'
              : 'Escoge un ramo del catálogo o diseña el tuyo para continuar con el pago.'}
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Link to="/tienda" className="flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 text-[13px] font-bold text-on-primary shadow-sm">
              Ver el catálogo
            </Link>
            <Link to="/personalizar" className="flex min-h-11 items-center justify-center rounded-xl bg-surface-container px-4 text-[13px] font-semibold text-on-surface">
              Diseñar mi ramo
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return <FormularioCheckout lineas={lineas} desdeCarrito={desdeCarrito} />
}

function FormularioCheckout({ lineas, desdeCarrito }: { lineas: LineaCompra[]; desdeCarrito: boolean }) {
  const navigate = useNavigate()
  const { vaciar } = useCart()
  const enLinea = useEnLinea()
  const {
    entrega: contextEntrega,
    modalidad: contextModalidad,
    sucursalId,
    setEntrega,
    setModalidad,
    setSucursalId,
  } = useCheckout()

  const entrega: MetodoEntrega = contextEntrega ?? 'envio'

  // Campos de Datos del Comprador
  const [nombre, setNombre] = useState('')
  const [telefono, setTelefono] = useState('')
  const [correo, setCorreo] = useState('')
  const [aceptaWhatsApp, setAceptaWhatsApp] = useState(false)
  const [canal, setCanal] = useState<CanalContacto>('whatsapp')
  const [messenger, setMessenger] = useState('')
  const [notasCliente, setNotasCliente] = useState('')
  const [tocadoMessenger, setTocadoMessenger] = useState(false)
  // Aviso de privacidad: nunca viene marcada; vale mientras dure este checkout.
  const [aceptaPrivacidad, setAceptaPrivacidad] = useState(false)
  const [faltaPrivacidad, setFaltaPrivacidad] = useState(false)

  // Campos de Envío
  const [calleNumero, setCalleNumero] = useState('')
  const [interior, setInterior] = useState('')
  const [colonia, setColonia] = useState('')
  const [codigoPostal, setCodigoPostal] = useState('')
  const [referencias, setReferencias] = useState('')

  // En el celular conviene la notificación; en pantalla grande, el QR.
  const [metodo, setMetodo] = useState<MetodoTienda>(() =>
    window.matchMedia('(min-width: 768px)').matches ? 'qr' : 'push',
  )

  // Estados de validación y confirmación
  const [tocadoNombre, setTocadoNombre] = useState(false)
  const [tocadoTelefono, setTocadoTelefono] = useState(false)
  const [tocadoCalle, setTocadoCalle] = useState(false)
  const [creando, setCreando] = useState(false)
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null)
  const [pushDudoso, setPushDudoso] = useState(false)
  const enCurso = useRef(false)
  const espera = useEspera()
  // El servidor pide esperar (429): vale para el QR y para la notificación.
  const pushEnEspera = espera.segundos > 0

  const renglones = useMemo(() => lineas.map((l) => renglonDe(l.product, l.qty)), [lineas])
  const unico = lineas.length === 1 ? lineas[0].product : null
  // Precios, IVA, envío y anticipo salen de la cotización del servidor.
  const {
    cotizacion,
    error: errorCotizacion,
    recargar: recotizar,
  } = useCotizacion(renglones, entrega === 'envio' ? 'delivery' : 'pickup', true)

  const permiteAnticipo = cotizacion?.deposit_allowed === true && cotizacion.deposit_amount !== null
  const modalidad: ModalidadPago = permiteAnticipo ? contextModalidad : 'completo'
  const pesos = (valor: string | number | null | undefined) =>
    valor == null ? '—' : formatMxn(valor)
  const costoEnvio = cotizacion?.shipping_cost
  const total = cotizacion?.total
  const montoAnticipo = cotizacion?.deposit_amount
  const pagasHoy = modalidad === 'anticipo' ? montoAnticipo : total
  const saldoAlRecibir =
    modalidad === 'anticipo' && total && montoAnticipo
      ? (Math.round(Number(total) * 100) - Math.round(Number(montoAnticipo) * 100)) / 100
      : 0

  const sucursalSeleccionada = SUCURSALES.find((s) => s.id === sucursalId) ?? SUCURSALES[0]
  const postalValido = /^[0-9]{5}$/.test(codigoPostal)

  // Validaciones
  const errorNombre = !nombre.trim() && tocadoNombre ? 'Por favor escribe tu nombre.' : null
  const errorTelefono =
    telefono.length < 10 && tocadoTelefono ? 'Ingresa un número celular de 10 dígitos.' : null
  const errorCalle =
    entrega === 'envio' && !calleNumero.trim() && tocadoCalle
      ? 'Por favor escribe tu calle y número.'
      : null

  const paso1Completado = Boolean(nombre.trim() && telefono.length >= 10)
  const paso2Completado =
    entrega === 'recoger' || Boolean(calleNumero.trim() && colonia.trim() && postalValido)
  const pasos = [
    { id: 'ck-sec-datos', texto: 'Datos', completo: paso1Completado },
    { id: 'ck-sec-entrega', texto: 'Entrega', completo: paso2Completado },
    { id: 'ck-sec-pago', texto: 'Pago', completo: false },
  ]
  // El paso actual es el primero que falta.
  const pasoActual = !paso1Completado ? 0 : !paso2Completado ? 1 : 2
  const textoBoton = creando
    ? 'Creando tu cobro...'
    : !enLinea
      ? 'Sin conexión'
      : pushEnEspera
        ? `Espera ${espera.texto}`
        : `Pagar ${pagasHoy ? formatMxn(pagasHoy) : ''} con CoDi`.replace('  ', ' ')

  // Formateador de WhatsApp con +52
  const handleTelefonoChange = (valor: string) => {
    const digitos = valor.replace(/\D/g, '').slice(0, 10)
    setTelefono(digitos)
  }

  /**
   * El contrato no tiene campo para Messenger, las notas del cliente ni el bicolor: viajan en `notes`
   * (máx. 500). Primero lo que escribió la persona, después el detalle de los ramos del Taller.
   */
  const armarNotas = () => {
    const partes = [
      canal === 'messenger' ? `Contacto: Messenger ${messenger.trim()}` : '',
      notasCliente.trim() ? `Notas: ${notasCliente.trim()}` : '',
    ].filter(Boolean)
    for (const l of lineas) {
      const detalle = notaDePersonalizado(l.product)
      if (detalle) partes.push(lineas.length > 1 ? `${l.product.nombre} x${l.qty}: ${detalle}` : detalle)
    }
    return partes.join(' | ').slice(0, 500)
  }

  const handleConfirmarPedido = async (e?: FormEvent) => {
    if (e) e.preventDefault()
    if (enCurso.current || pushEnEspera) return
    setTocadoNombre(true)
    setTocadoTelefono(true)
    setTocadoCalle(true)
    setTocadoMessenger(true)

    // Tras un intento fallido el foco va al primer campo por corregir, para que se anuncie su error.
    const corregir = (id: string, mensaje: string) => {
      setErrorGeneral(mensaje)
      document.getElementById(id)?.focus()
    }

    if (!nombre.trim() || telefono.length < 10) {
      corregir(!nombre.trim() ? 'ck-1' : 'ck-2', 'Por favor completa tus datos de contacto.')
      return
    }

    if (canal === 'messenger' && messenger.trim().length < 3) {
      corregir('ck-msn', 'Escribe tu usuario o enlace de Messenger para escribirte por ahí.')
      return
    }

    if (!paso2Completado) {
      corregir(!calleNumero.trim() ? 'ck-4' : !colonia.trim() ? 'ck-6' : 'ck-7', 'Escribe calle y número, colonia y un código postal de 5 dígitos.')
      return
    }

    if (!aceptaPrivacidad) {
      setFaltaPrivacidad(true)
      corregir('ck-privacidad', 'Para pagar, acepta el aviso de privacidad.')
      return
    }

    if (!enLinea) {
      setErrorGeneral('Sin conexión: necesitas internet para crear el pedido y el cobro.')
      return
    }

    if (!cotizacion) {
      setErrorGeneral(errorCotizacion ?? 'Espera a que se calcule el total.')
      return
    }

    setCreando(true)
    setErrorGeneral(null)
    setPushDudoso(false)

    const p = unico?.personalizacion
    const direccionCompleta =
      entrega === 'envio'
        ? `${calleNumero.trim()}${interior.trim() ? ` Int ${interior.trim()}` : ''}, Col. ${colonia.trim()}, C.P. ${codigoPostal}. Ref: ${referencias || 'Ninguna'}`
        : sucursalSeleccionada.direccion

    const body: NuevoPedidoTienda = {
      items: renglones,
      customer: {
        name: nombre.trim(),
        phone: telefono,
        email: correo.trim() || undefined,
        accepts_whatsapp: canal === 'whatsapp' && aceptaWhatsApp,
      },
      delivery:
        entrega === 'envio'
          ? {
              type: 'delivery',
              address: {
                street: calleNumero.trim(),
                interior: interior.trim() || undefined,
                neighborhood: colonia.trim(),
                postal_code: codigoPostal,
                references: referencias.trim() || undefined,
              },
            }
          : { type: 'pickup', branch_name: sucursalSeleccionada.nombre },
      pay_method: metodo,
      payment_plan: modalidad === 'anticipo' ? 'deposit' : 'full',
      expected_total: cotizacion.total,
      notes: armarNotas() || undefined,
      acepta_privacidad: true,
    }

    enCurso.current = true
    try {
      const pedido = await crearPedidoTienda(body)
      guardarMiPedido({
        token: pedido.order_token,
        folio: pedido.folio,
        fecha: new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric', timeZone: ZONA_MX }),
        clienteNombre: nombre.trim(),
        clienteTelefono: telefono,
        clienteCorreo: correo.trim() || undefined,
        productoNombre: lineas.map((l) => (l.qty > 1 ? `${l.product.nombre} x${l.qty}` : l.product.nombre)).join(', '),
        productoPiezas: lineas.reduce((suma, l) => suma + l.product.piezas * l.qty, 0),
        entrega,
        direccion: direccionCompleta,
        sucursalNombre: sucursalSeleccionada.nombre,
        modalidad,
        colorRosas: p?.textoRosas,
        colorPapel: p?.textoPapel,
        dedicatoriaPara: p?.dedicatoria?.to,
        dedicatoriaDe: p?.dedicatoria?.from,
        dedicatoriaMensaje: p?.dedicatoria?.message,
      })
      navigate(`/confirmacion/${pedido.folio}?token=${encodeURIComponent(pedido.order_token)}`)
      // El pedido ya existe: el carrito se vacía (un "Comprar ahora" no lo toca).
      if (desdeCarrito) vaciar()
    } catch (err) {
      // Si falla, el servidor no guarda nada: se puede reintentar con el mismo formulario.
      // Si pey no confirmó una notificación, puede haber llegado: se avisa aparte.
      espera.iniciar(segundosDeEspera(err))
      if (pushPudoLlegar(err)) setPushDudoso(true)
      else setErrorGeneral(mensajeError(err, 'No se pudo crear el pedido. Intenta de nuevo.'))
      if (isApiError(err) && (err.code === 'PRICE_CHANGED' || err.code === 'OUT_OF_STOCK')) recotizar()
      setCreando(false)
      enCurso.current = false
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-surface text-[15px] leading-6 text-on-surface antialiased pb-[calc(6rem+env(safe-area-inset-bottom,0px))] lg:pb-12">
      {/* Cabecera simplificada sin cuenta */}
      <header className="sticky top-0 z-40 w-full border-b border-surface-variant/40 bg-surface/90 pt-safe backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 md:px-8">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-surface-variant/40 active:scale-95 transition-all"
            aria-label="Regresar"
          >
            <Icon name="arrow_back_ios_new" className="text-[18px] text-on-surface" />
          </button>

          <div className="flex items-center gap-2">
            <img src={ATELIER.logoUrl} alt="Dulce Eternidad" className="h-6 w-auto object-contain" />
            <h1 className="font-headline text-lg md:text-xl font-semibold tracking-tight text-primary">
              Finalizar pedido
            </h1>
          </div>

          <div className="flex items-center gap-1.5 text-tertiary text-[12px] font-bold">
            <Icon name="qr_code_2" className="text-[16px]" />
            <span>Pago con CoDi</span>
          </div>
        </div>
      </header>

      {/* Pasos: hechos, el actual y los que faltan. Tocar uno lleva a su sección. */}
      <nav aria-label="Pasos de la compra" className="border-b border-surface-variant/30 bg-surface-container-low px-4 md:px-8 py-2.5">
        <ol className="mx-auto flex max-w-6xl items-center justify-center gap-2 md:gap-6 text-[12px] font-bold">
          {pasos.map((paso, i) => {
            const hecho = paso.completo
            const actual = i === pasoActual
            return (
              <li key={paso.id} className="flex items-center gap-2 md:gap-6">
                {i > 0 && <span aria-hidden="true" className="h-px w-5 md:w-10 bg-surface-variant" />}
                <button
                  type="button"
                  onClick={() => document.getElementById(paso.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                  aria-current={actual ? 'step' : undefined}
                  className={`flex items-center gap-1.5 rounded-full px-2 py-1 ${
                    actual ? 'text-primary' : hecho ? 'text-tertiary' : 'text-on-surface-variant'
                  }`}
                >
                  <Icon
                    name={hecho && !actual ? 'check_circle' : actual ? 'radio_button_checked' : 'radio_button_unchecked'}
                    className="text-[16px]"
                    filled={hecho && !actual}
                  />
                  {paso.texto}
                </button>
              </li>
            )
          })}
        </ol>
      </nav>

      {/* Contenido Principal en 2 Columnas en lg: */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 md:px-8 pt-6">
        <div className="mb-6 empty:hidden">
          <AvisoDemo />
        </div>

        {pushDudoso && (
          <div role="alert" className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-[13px] font-semibold text-amber-900 shadow-xs">
            <p>
              La notificación puede haber llegado: revisa tu celular antes de intentar de nuevo. Tu pedido
              no quedó registrado; si la recibiste, escríbenos antes de pagar.
            </p>
            <a
              href={waUrl('Hola Dulce Eternidad, intenté pagar y no se registró mi pedido, pero pudo llegarme la notificación CoDi.')}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-block underline"
            >
              Escribir por WhatsApp
            </a>
          </div>
        )}

        {(errorGeneral || errorCotizacion) && (
          <div role="alert" className="mb-6 rounded-2xl bg-error-container p-4 text-[13px] font-semibold text-on-error-container shadow-xs">
            <p>{errorGeneral ?? `No pudimos calcular tu total. ${errorCotizacion}`}</p>
            {errorCotizacion && (
              <button type="button" onClick={recotizar} className="mt-1 underline">
                Volver a calcular
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* COLUMNA IZQUIERDA (lg:col-span-7): Resumen, Datos, Entrega y Pago */}
          <div className="flex flex-col gap-6 lg:col-span-7">
            {/* 1. Ramos del pedido con opción de cambiar */}
            <section className="flex flex-col gap-3 rounded-2xl bg-surface-container-lowest p-4 shadow-sm ring-1 ring-surface-variant/60">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-headline text-base font-bold text-on-surface">
                  {lineas.length > 1 || lineas[0].qty > 1 ? 'Tus ramos' : 'Tu ramo'}
                </h2>
                <Link
                  to={desdeCarrito ? '/carrito' : '/tienda'}
                  className="shrink-0 px-2 py-2 text-[12px] font-bold text-primary hover:underline"
                >
                  {desdeCarrito ? 'Editar carrito' : 'Cambiar ramo'}
                </Link>
              </div>
              <ul className="flex flex-col gap-3">
                {lineas.map((l, i) => (
                  <li key={l.key} className="flex items-center gap-3.5">
                    <div className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-surface-container">
                      {l.product.image_url ? (
                        <img src={l.product.image_url} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full items-center justify-center text-[10px] text-on-surface-variant">Sin foto</div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-headline text-[15px] font-semibold text-on-surface">{l.product.nombre}</h3>
                      <p className="text-[12px] text-on-surface-variant">
                        {l.product.piezas} Rosas Eternas{l.qty > 1 ? ` · ${l.qty} piezas` : ''}
                      </p>
                    </div>
                    <p className="shrink-0 text-right font-headline text-[15px] font-bold text-primary">
                      {cotizacion?.items[i] ? `${pesos(cotizacion.items[i].line_total)} MXN` : '—'}
                    </p>
                  </li>
                ))}
              </ul>
            </section>

            {/* 2. Tus Datos */}
            <section id="ck-sec-datos" className="scroll-mt-36 rounded-2xl bg-surface-container-lowest p-5 shadow-sm ring-1 ring-surface-variant/60 flex flex-col gap-3.5">
              <h2 className="font-headline text-base font-bold text-on-surface">
                1. Tus datos
              </h2>

              <AvisoSimplificado />
              <div>
                <label htmlFor="ck-1" className="text-[11px] font-bold text-on-surface-variant">
                  Nombre Completo:
                </label>
                <input id="ck-1"
                  type="text"
                  name="nombre"
                  autoComplete="name"
                  enterKeyHint="next"
                  required
                  aria-invalid={errorNombre ? true : undefined}
                  aria-describedby={errorNombre ? 'ck-1-error' : undefined}
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  onBlur={() => setTocadoNombre(true)}
                  placeholder="Tu nombre o cómo llamarte"
                  className="mt-1 w-full rounded-xl bg-surface-container-low px-3.5 py-3 text-base md:text-[14px] text-on-surface ring-1 ring-surface-variant/70 outline-none focus:ring-2 focus:ring-primary"
                />
                {errorNombre && <p id="ck-1-error" className="mt-1 text-[11px] font-bold text-error">{errorNombre}</p>}
              </div>

              <div>
                <label htmlFor="ck-2" className="text-[11px] font-bold text-on-surface-variant">
                  Celular a 10 dígitos (con clave lada):
                </label>
                <div className="mt-1 flex items-center rounded-xl bg-surface-container-low px-3.5 py-3 ring-1 ring-surface-variant/70 focus-within:ring-2 focus-within:ring-primary">
                  <span className="text-[12px] font-bold text-on-surface-variant mr-1.5">+52</span>
                  <input id="ck-2"
                    type="tel"
                    name="telefono"
                    autoComplete="tel-national"
                    inputMode="tel"
                    enterKeyHint="next"
                    required
                    aria-invalid={errorTelefono ? true : undefined}
                    aria-describedby={errorTelefono ? 'ck-2-error' : undefined}
                    value={telefono}
                    onChange={(e) => handleTelefonoChange(e.target.value)}
                    onBlur={() => setTocadoTelefono(true)}
                    placeholder="55 1234 5678"
                    className="w-full bg-transparent text-base md:text-[14px] text-on-surface outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
                {errorTelefono && <p id="ck-2-error" className="mt-1 text-[11px] font-bold text-error">{errorTelefono}</p>}
              </div>

              <div>
                <label htmlFor="ck-3" className="text-[11px] font-bold text-on-surface-variant">
                  Correo Electrónico (Opcional):
                </label>
                <input id="ck-3"
                  type="email"
                  name="correo"
                  autoComplete="email"
                  spellCheck={false}
                  enterKeyHint="done"
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                  placeholder="Para enviarte copia del folio si deseas"
                  className="mt-1 w-full rounded-xl bg-surface-container-low px-3.5 py-3 text-base md:text-[14px] text-on-surface ring-1 ring-surface-variant/70 outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <fieldset className="flex flex-col gap-2 pt-1">
                <legend className="text-[11px] font-bold text-on-surface-variant">¿Por dónde te escribimos sobre tu pedido?</legend>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['whatsapp', 'chat', 'WhatsApp'],
                      ['messenger', 'forum', 'Messenger'],
                    ] as const
                  ).map(([valor, icono, texto]) => (
                    <label
                      key={valor}
                      className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-3 text-[13px] font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary ${
                        canal === valor ? 'bg-secondary-container/30 ring-2 ring-primary' : 'bg-surface-container-low ring-1 ring-surface-variant/60'
                      }`}
                    >
                      <input
                        type="radio"
                        name="canal-contacto"
                        value={valor}
                        checked={canal === valor}
                        onChange={() => setCanal(valor)}
                        className="size-4 accent-primary"
                      />
                      <Icon name={icono} className="text-[18px] text-primary" />
                      {texto}
                    </label>
                  ))}
                </div>
              </fieldset>

              {canal === 'messenger' ? (
                <div>
                  <label htmlFor="ck-msn" className="text-[11px] font-bold text-on-surface-variant">
                    Tu usuario o enlace de Messenger:
                  </label>
                  <input
                    id="ck-msn"
                    type="text"
                    name="messenger"
                    autoComplete="off"
                    spellCheck={false}
                    enterKeyHint="next"
                    maxLength={100}
                    required
                    aria-invalid={tocadoMessenger && messenger.trim().length < 3 ? true : undefined}
                    aria-describedby={tocadoMessenger && messenger.trim().length < 3 ? 'ck-msn-error' : undefined}
                    value={messenger}
                    onChange={(e) => setMessenger(e.target.value)}
                    onBlur={() => setTocadoMessenger(true)}
                    placeholder="Ej. m.me/tunombre"
                    className="mt-1 w-full rounded-xl bg-surface-container-low px-3.5 py-3 text-base md:text-[14px] text-on-surface ring-1 ring-surface-variant/70 outline-none focus:ring-2 focus:ring-primary"
                  />
                  {tocadoMessenger && messenger.trim().length < 3 && (
                    <p id="ck-msn-error" className="mt-1 text-[11px] font-bold text-error">
                      Escribe tu usuario o enlace de Messenger.
                    </p>
                  )}
                  <p className="mt-1 text-[11px] text-on-surface-variant">
                    El celular sigue siendo necesario para tu folio y el cobro CoDi.
                  </p>
                </div>
              ) : (
                <label className="flex items-start gap-2.5 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={aceptaWhatsApp}
                    onChange={(e) => setAceptaWhatsApp(e.target.checked)}
                    className="mt-1 h-4 w-4 rounded text-primary focus:ring-primary"
                  />
                  <span className="text-[11px] text-on-surface-variant leading-relaxed">
                    Acepto recibir mensajes de WhatsApp sobre mi pedido (únicamente notificaciones sobre el estado de confección y la entrega).
                  </span>
                </label>
              )}

              <div>
                <label htmlFor="ck-notas" className="text-[11px] font-bold text-on-surface-variant">
                  Notas para el atelier (opcional):
                </label>
                <textarea
                  id="ck-notas"
                  name="notas"
                  rows={2}
                  maxLength={250}
                  value={notasCliente}
                  onChange={(e) => setNotasCliente(e.target.value)}
                  placeholder="Ej. Entregar después de las 5 pm, es sorpresa"
                  className="mt-1 w-full resize-none rounded-xl bg-surface-container-low px-3.5 py-3 text-base md:text-[14px] text-on-surface ring-1 ring-surface-variant/70 outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

            </section>

            {/* 3. Entrega */}
            <section id="ck-sec-entrega" className="scroll-mt-36 rounded-2xl bg-surface-container-lowest p-5 shadow-sm ring-1 ring-surface-variant/60 flex flex-col gap-3.5">
              <h2 className="font-headline text-base font-bold text-on-surface">
                2. Entrega en CDMX
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setEntrega('envio')}
                  className={`rounded-2xl p-4 text-left transition-all ${
                    entrega === 'envio'
                      ? 'bg-secondary-container/20 ring-2 ring-primary shadow-xs'
                      : 'bg-surface-container-low ring-1 ring-surface-variant/60 hover:bg-surface-container'
                  }`}
                >
                  <p className="flex items-center gap-2 text-[14px] font-bold text-on-surface">
                    <Icon name="local_shipping" className="text-[20px] text-primary" />
                    Envío a domicilio
                  </p>
                  <p className="mt-1 text-[12px] text-on-surface-variant leading-relaxed">
                    Entrega en toda la CDMX
                    {entrega === 'envio' && cotizacion ? ` · ${formatMxn(cotizacion.shipping_cost)} MXN` : ''}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setEntrega('recoger')}
                  className={`rounded-2xl p-4 text-left transition-all ${
                    entrega === 'recoger'
                      ? 'bg-secondary-container/20 ring-2 ring-primary shadow-xs'
                      : 'bg-surface-container-low ring-1 ring-surface-variant/60 hover:bg-surface-container'
                  }`}
                >
                  <p className="flex items-center gap-2 text-[14px] font-bold text-on-surface">
                    <Icon name="storefront" className="text-[20px] text-primary" />
                    Recoger en el local
                  </p>
                  <p className="mt-1 text-[12px] text-on-surface-variant leading-relaxed">
                    Sin costo · Local UPIICSA, Iztacalco
                  </p>
                </button>
              </div>

              {/* Subformulario según entrega */}
              {entrega === 'envio' ? (
                <div className="mt-2 space-y-3 rounded-2xl bg-surface-container-low p-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label htmlFor="ck-4" className="text-[11px] font-bold text-on-surface-variant">Calle y Número Exterior:</label>
                      <input id="ck-4"
                        type="text"
                        name="calle"
                        autoComplete="address-line1"
                        enterKeyHint="next"
                        aria-invalid={errorCalle ? true : undefined}
                        aria-describedby={errorCalle ? 'ck-4-error' : undefined}
                        value={calleNumero}
                        onChange={(e) => setCalleNumero(e.target.value)}
                        onBlur={() => setTocadoCalle(true)}
                        placeholder="Ej. Av. Álvaro Obregón 150"
                        className="mt-1 w-full rounded-xl bg-surface-container-lowest px-3.5 py-3 text-base md:text-[14px] text-on-surface ring-1 ring-surface-variant/70 outline-none focus:ring-2 focus:ring-primary"
                      />
                      {errorCalle && <p id="ck-4-error" className="mt-1 text-[10px] font-bold text-error">{errorCalle}</p>}
                    </div>
                    <div>
                      <label htmlFor="ck-5" className="text-[11px] font-bold text-on-surface-variant">Interior (Opcional):</label>
                      <input id="ck-5"
                        type="text"
                        name="interior"
                        autoComplete="address-line2"
                        enterKeyHint="next"
                        value={interior}
                        onChange={(e) => setInterior(e.target.value)}
                        placeholder="Depto 4B"
                        className="mt-1 w-full rounded-xl bg-surface-container-lowest px-3.5 py-3 text-base md:text-[14px] text-on-surface ring-1 ring-surface-variant/70 outline-none focus:ring-2 focus:ring-primary"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="ck-6" className="text-[11px] font-bold text-on-surface-variant">Colonia / Alcaldía:</label>
                      <input id="ck-6"
                        type="text"
                        name="colonia"
                        autoComplete="address-level3"
                        enterKeyHint="next"
                        value={colonia}
                        onChange={(e) => setColonia(e.target.value)}
                        placeholder="Ej. Roma Norte, Cuauhtémoc"
                        className="mt-1 w-full rounded-xl bg-surface-container-lowest px-3.5 py-3 text-base md:text-[14px] text-on-surface ring-1 ring-surface-variant/70 outline-none focus:ring-2 focus:ring-primary"
                      />
                    </div>
                    <div>
                      <label htmlFor="ck-7" className="text-[11px] font-bold text-on-surface-variant">Código Postal:</label>
                      <input id="ck-7"
                        type="text"
                        name="codigo-postal"
                        autoComplete="postal-code"
                        enterKeyHint="next"
                        value={codigoPostal}
                        inputMode="numeric"
                        onChange={(e) => setCodigoPostal(e.target.value.replace(/\D/g, '').slice(0, 5))}
                        placeholder="06700"
                        className="mt-1 w-full rounded-xl bg-surface-container-lowest px-3.5 py-3 text-base md:text-[14px] text-on-surface ring-1 ring-surface-variant/70 outline-none focus:ring-2 focus:ring-primary"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="ck-8" className="text-[11px] font-bold text-on-surface-variant">Referencias para la entrega:</label>
                    <input id="ck-8"
                      type="text"
                      name="referencias"
                      enterKeyHint="done"
                      value={referencias}
                      onChange={(e) => setReferencias(e.target.value)}
                      placeholder="Ej. Fachada blanca, entre calle Mérida y Frontera"
                      className="mt-1 w-full rounded-xl bg-surface-container-lowest px-3.5 py-3 text-base md:text-[14px] text-on-surface ring-1 ring-surface-variant/70 outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>

                  <p className="flex items-center gap-1.5 text-[11px] text-on-surface-variant">
                    <Icon name="info" className="text-[15px]" />
                    El costo de envío que ves es el precio final.
                  </p>
                </div>
              ) : (
                <div className="mt-1 flex flex-col gap-2">
                  {SUCURSALES.map((suc) =>
                    SUCURSALES.length === 1 ? (
                      <div key={suc.id} className="rounded-2xl bg-surface-container-low p-4 ring-1 ring-surface-variant/60">
                        <p className="text-[13px] font-bold text-on-surface">{suc.nombre}</p>
                        <p className="mt-0.5 text-[12px] text-on-surface-variant">{suc.direccion}</p>
                        <p className="mt-1 text-[11px] font-semibold text-tertiary">Punto exacto y horario: {suc.horario.charAt(0).toLowerCase() + suc.horario.slice(1)}</p>
                      </div>
                    ) : (
                      <button
                        key={suc.id}
                        type="button"
                        onClick={() => setSucursalId(suc.id)}
                        className={`rounded-2xl p-3.5 text-left transition-all ${
                          sucursalId === suc.id
                            ? 'bg-primary text-on-primary shadow-sm'
                            : 'bg-surface-container-low text-on-surface ring-1 ring-surface-variant/60 hover:bg-surface-container'
                        }`}
                      >
                        <p className="text-[12px] font-bold">{suc.nombre}</p>
                        <p className={`text-[11px] mt-0.5 ${sucursalId === suc.id ? 'text-on-primary/80' : 'text-on-surface-variant'}`}>
                          {suc.direccion}
                        </p>
                        <p className={`text-[10px] mt-1 font-semibold ${sucursalId === suc.id ? 'text-on-primary/70' : 'text-tertiary'}`}>
                          Horario: {suc.horario}
                        </p>
                      </button>
                    ),
                  )}
                </div>
              )}
            </section>

            {/* 4. Pago / Anticipo */}
            <section id="ck-sec-pago" className="scroll-mt-36 rounded-2xl bg-surface-container-lowest p-5 shadow-sm ring-1 ring-surface-variant/60 flex flex-col gap-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-headline text-base font-bold text-on-surface">3. Pago con CoDi</h2>
                <MarcaPeyCodi />
              </div>

              {/* El anticipo solo aparece si el servidor lo acepta en la tienda. */}
              {permiteAnticipo && (
                <div className="grid grid-cols-2 gap-3">
                  {(
                    [
                      ['completo', 'Pago completo', total, 'Todo hoy'],
                      ['anticipo', `Anticipo ${cotizacion?.deposit_percent}%`, montoAnticipo, 'El resto al recibir'],
                    ] as const
                  ).map(([valor, titulo, monto, nota]) => (
                    <button
                      key={valor}
                      type="button"
                      aria-pressed={modalidad === valor}
                      onClick={() => setModalidad(valor)}
                      className={`rounded-2xl p-4 text-center transition-all ${
                        modalidad === valor
                          ? 'bg-primary/5 ring-2 ring-primary shadow-xs'
                          : 'bg-surface-container-low ring-1 ring-surface-variant/60 hover:bg-surface-container'
                      }`}
                    >
                      <span className="text-[11px] font-semibold text-on-surface-variant">{titulo}</span>
                      <p className="font-headline text-xl font-bold text-primary mt-0.5">{pesos(monto)} MXN</p>
                      <span className="text-[10px] text-on-surface-variant font-medium mt-1 block">{nota}</span>
                    </button>
                  ))}
                </div>
              )}

              <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-[12px] font-bold text-on-surface-variant">¿Cómo quieres recibir el cobro?</legend>
                {(
                  [
                    ['push', 'send_to_mobile', 'Notificación a mi celular', 'Te llega a la app de tu banco y solo la aceptas.'],
                    ['qr', 'qr_code_2', 'Código QR', 'Lo escaneas con la app de tu banco desde otro celular.'],
                  ] as const
                ).map(([valor, icono, titulo, nota]) => (
                  <label
                    key={valor}
                    className={`flex cursor-pointer items-center gap-3 rounded-2xl p-3.5 transition-all has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary ${
                      metodo === valor
                        ? 'bg-primary/5 ring-2 ring-primary'
                        : 'bg-surface-container-low ring-1 ring-surface-variant/60 hover:bg-surface-container'
                    }`}
                  >
                    <input
                      type="radio"
                      name="metodo-cobro"
                      value={valor}
                      checked={metodo === valor}
                      onChange={() => setMetodo(valor)}
                      className="size-4 shrink-0 accent-primary"
                    />
                    <Icon name={icono} className="text-[24px] text-primary" />
                    <span className="min-w-0">
                      <span className="block text-[14px] font-bold text-on-surface">{titulo}</span>
                      <span className="block text-[12px] leading-snug text-on-surface-variant">
                        {valor === 'push' && telefono.length === 10 ? `Llegará al ${telefono.slice(0, 2)} ${telefono.slice(2, 6)} ${telefono.slice(6)}. ` : ''}
                        {nota}
                      </span>
                    </span>
                  </label>
                ))}
              </fieldset>

              <label
                htmlFor="ck-privacidad"
                className={`flex cursor-pointer items-start gap-3 rounded-2xl p-3.5 text-[13px] font-semibold text-on-surface ring-1 ${
                  faltaPrivacidad ? 'bg-error-container/40 ring-error' : 'bg-surface-container-low ring-surface-variant/60'
                }`}
              >
                <input
                  id="ck-privacidad"
                  type="checkbox"
                  checked={aceptaPrivacidad}
                  onChange={(e) => {
                    setAceptaPrivacidad(e.target.checked)
                    if (e.target.checked) {
                      setFaltaPrivacidad(false)
                      setErrorGeneral(null)
                    }
                  }}
                  aria-invalid={faltaPrivacidad ? true : undefined}
                  className="mt-0.5 size-5 shrink-0 accent-primary"
                />
                <span>
                  Acepto el{' '}
                  <a href="/privacidad" target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">
                    aviso de privacidad
                  </a>{' '}
                  y el uso de mis datos para este pedido.
                </span>
              </label>
              {faltaPrivacidad && (
                <p role="alert" className="-mt-2 text-[12px] font-bold text-error">Marca la casilla para poder pagar.</p>
              )}
            </section>
          </div>

          {/* COLUMNA DERECHA (lg:col-span-5 lg:sticky lg:top-24): Resumen Financiero y Confirmación */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 flex flex-col gap-5">
            <section className="rounded-3xl bg-surface-container-lowest p-6 shadow-md ring-1 ring-surface-variant/70 flex flex-col gap-4">
              <h3 className="font-headline text-lg font-bold text-on-surface border-b border-surface-variant/40 pb-2">
                Resumen del Pedido
              </h3>

              <div className="space-y-2 text-[13px]">
                {cotizacion?.items.map((item, i) => (
                  <div key={`${item.name}-${i}`} className="space-y-1">
                    <div className="flex justify-between gap-3">
                      <span className="text-on-surface-variant">
                        {item.name}
                        {item.qty > 1 ? ` x${item.qty}` : ''}
                      </span>
                      <span className="shrink-0 font-semibold">{pesos(item.line_total)} MXN</span>
                    </div>
                    {item.extras.map((extra) => (
                      <div key={extra.key} className="flex justify-between gap-3 text-[12px]">
                        <span className="text-on-surface-variant">+ {extra.name}</span>
                        <span className="shrink-0 font-semibold">{pesos(extra.line_total)} MXN</span>
                      </div>
                    ))}
                  </div>
                ))}
                {!cotizacion && !errorCotizacion && <Cargando texto="Calculando tu total..." />}
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Envío:</span>
                  <span className="font-semibold">
                    {entrega === 'envio' ? `+ ${pesos(costoEnvio)} MXN` : 'Sin costo extra'}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-surface-variant/30 font-bold text-[14px]">
                  <span>Total:</span>
                  <span className="font-headline text-base text-on-surface">{pesos(total)} MXN</span>
                </div>
                {cotizacion && (
                  <div className="flex justify-between text-[11px] text-on-surface-variant">
                    <span>IVA incluido:</span>
                    <span>{pesos(cotizacion.tax_total)} MXN</span>
                  </div>
                )}
                <div className="flex justify-between text-primary font-bold text-[15px] pt-1">
                  <span>Pagas hoy:</span>
                  <span className="font-headline text-xl text-primary">{pesos(pagasHoy)} MXN</span>
                </div>
                {saldoAlRecibir > 0 && (
                  <div className="flex justify-between text-[11px] text-on-surface-variant">
                    <span>Saldo al recibir:</span>
                    <span className="font-semibold">{formatMxn(saldoAlRecibir)} MXN</span>
                  </div>
                )}
              </div>

              {/* Sellos (solo promesas confirmadas con Miguel) */}
              <div className="space-y-1.5 py-3 border-y border-surface-variant/40 text-[11px] text-on-surface-variant">
                <div className="flex items-center gap-2">
                  <Icon name="all_inclusive" className="text-[15px] text-primary" />
                  <span>Garantía floral de más de 3 años de duración</span>
                </div>
                <div className="flex items-center gap-2">
                  <Icon name="local_shipping" className="text-[15px] text-tertiary" />
                  <span>Entrega cuidadosa en CDMX con empaque rígido</span>
                </div>
              </div>

              {/* Botón de pago en escritorio */}
              <div className="hidden lg:flex flex-col gap-2">
                <button
                  type="button"
                  disabled={creando || !cotizacion || pushEnEspera || !enLinea}
                  onClick={() => handleConfirmarPedido()}
                  className="flex min-h-13 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-[15px] font-bold text-on-primary shadow-md hover:opacity-95 active:scale-[0.98] disabled:opacity-50 transition-all"
                >
                  <Icon name={creando ? 'sync' : metodo === 'qr' ? 'qr_code_2' : 'send_to_mobile'} className={`text-[20px] ${creando ? 'animate-spin' : ''}`} />
                  {textoBoton}
                </button>
                <p className="text-center text-[11px] leading-snug text-on-surface-variant">
                  {metodo === 'qr'
                    ? 'En el siguiente paso verás el código QR para pagar.'
                    : 'En unos segundos te llega el cobro a la app de tu banco.'}{' '}
                  Tu pedido se confirma cuando tu banco avisa del pago.
                </p>
              </div>
            </section>
          </div>
        </div>
      </main>

      {/* Barra fija inferior en móvil con total y botón de pago */}
      <div className="fixed inset-x-0 bottom-0 z-40 lg:hidden border-t border-surface-variant/40 bg-surface/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-lg backdrop-blur-xl">
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <div className="shrink-0">
            <span className="block text-[10px] font-bold uppercase text-on-surface-variant">Total</span>
            <span className="font-headline text-lg font-bold leading-tight text-primary">{pesos(pagasHoy)}</span>
          </div>
          <button
            type="button"
            disabled={creando || !cotizacion || pushEnEspera || !enLinea}
            onClick={() => handleConfirmarPedido()}
            className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-[15px] font-bold text-on-primary shadow-md hover:opacity-95 active:scale-[0.98] disabled:opacity-50 transition-all"
          >
            <Icon name={creando ? 'sync' : metodo === 'qr' ? 'qr_code_2' : 'send_to_mobile'} className={`text-[19px] ${creando ? 'animate-spin' : ''}`} />
            {creando ? 'Creando tu cobro...' : !enLinea ? 'Sin conexión' : pushEnEspera ? `Espera ${espera.texto}` : 'Pagar con CoDi'}
          </button>
        </div>
      </div>
    </div>
  )
}
