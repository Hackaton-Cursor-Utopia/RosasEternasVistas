import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AppShell } from '../components/layout/AppShell'
import { Icon } from '../components/ui/Icon'
import { Cargando, ErrorBloque, Vacio } from '../components/ui/Estados'
import { formatMxn } from '../lib/format'
import { buscarMiPedido, misPedidos, type PedidoDispositivo } from '../lib/misPedidos'
import { waUrl } from '../lib/whatsapp'
import { EntregaPedido } from '../components/entrega/EntregaPedido'
import { PaymentModal } from '../components/orders/PaymentModal'
import { usePedidoTienda } from '../hooks/usePedidoTienda'

const PASOS_SEGUIMIENTO = [
  { id: 'taller', label: 'En taller', desc: 'Confección y caligrafía' },
  { id: 'listo', label: 'Listo', desc: 'Empaque protector listo' },
  { id: 'envio', label: 'En ruta', desc: 'Tu pedido va en camino' },
  { id: 'entregado', label: 'Entregado', desc: 'Recibido con éxito' },
]

type Seleccion = { token: string; local?: PedidoDispositivo; verificado: boolean }

// Helper para normalizar dígitos de teléfono
const cleanPhone = (phone: string) => phone.replace(/\D/g, '')

function coincideTelefono(local: PedidoDispositivo, escrito: string): boolean {
  const digitos = cleanPhone(escrito)
  return digitos.length >= 7 && local.clienteTelefono.endsWith(digitos.slice(-7))
}

function getPasoIndice(estado: string): number {
  if (estado === 'Entregado') return 3
  if (estado === 'EnRuta') return 2
  if (estado === 'Listo') return 1
  return 0 // taller
}

/** El enlace con token abre el pedido en cualquier dispositivo; el folio, solo en este. */
function seleccionInicial(token: string | null, folio: string | null): Seleccion | null {
  if (token) {
    return { token, local: misPedidos().find((p) => p.token === token), verificado: true }
  }
  const local = folio ? buscarMiPedido(folio) : undefined
  return local ? { token: local.token, local, verificado: false } : null
}

export function PedidosPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const queryFolio = searchParams.get('folio')
  const queryToken = searchParams.get('token')

  const [folioInput, setFolioInput] = useState(queryFolio || '')
  const [telefonoInput, setTelefonoInput] = useState('')
  const [seleccion, setSeleccion] = useState<Seleccion | null>(() =>
    seleccionInicial(queryToken, queryFolio),
  )
  const [telefonoVerificacionInput, setTelefonoVerificacionInput] = useState('')
  const [errorVerificacionTelefono, setErrorVerificacionTelefono] = useState<string | null>(null)
  const [errorBusqueda, setErrorBusqueda] = useState<string | null>(null)

  const pedidosLocales = misPedidos()

  const cerrar = () => {
    setSeleccion(null)
    setErrorVerificacionTelefono(null)
    if (queryFolio || queryToken) setSearchParams({}, { replace: true })
  }

  const handleBuscar = (e: FormEvent) => {
    e.preventDefault()
    setErrorBusqueda(null)
    setErrorVerificacionTelefono(null)

    const local = buscarMiPedido(folioInput)
    if (!local) {
      setErrorBusqueda(
        'No encontramos ese folio en este dispositivo. Abre el enlace de tu pedido o escríbenos por WhatsApp.',
      )
      return
    }
    setTelefonoVerificacionInput(telefonoInput)
    setSeleccion({ token: local.token, local, verificado: coincideTelefono(local, telefonoInput) })
  }

  // Validación de privacidad por teléfono para los pedidos guardados en este equipo
  const handleVerificarTelefono = (e: FormEvent) => {
    e.preventDefault()
    setErrorVerificacionTelefono(null)
    if (!seleccion?.local) return

    if (coincideTelefono(seleccion.local, telefonoVerificacionInput)) {
      setSeleccion({ ...seleccion, verificado: true })
    } else {
      setErrorVerificacionTelefono(
        'El número telefónico no coincide con el registrado en este encargo (escribe al menos los últimos 7 dígitos).',
      )
    }
  }

  return (
    <AppShell kicker="Mi pedido">
      <div className="flex flex-col gap-6 md:gap-8 pb-12">
        {/* Encabezado */}
        <div>
          <h2 className="font-headline text-2xl md:text-3xl font-bold text-primary">
            Rastreo y Seguimiento
          </h2>
          <p className="mt-1 text-[13px] text-on-surface-variant">
            Consulta el estado de tu ramo artesanal en tiempo real y gestiona tu liquidación.
          </p>
        </div>

        {/* SI HAY UN PEDIDO SELECCIONADO */}
        {seleccion ? (
          <div className="flex flex-col gap-6">
            {/* COMPUERTA DE PRIVACIDAD SI AÚN NO SE HA VERIFICADO EL TELÉFONO */}
            {!seleccion.verificado ? (
              <div className="rounded-3xl bg-surface-container-lowest p-6 md:p-8 shadow-md ring-1 ring-primary/20 max-w-xl mx-auto w-full animate-fade-in">
                <div className="flex flex-col items-center text-center gap-3">
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-secondary-container/40 text-primary">
                    <Icon name="lock" className="text-[28px]" />
                  </span>
                  <div>
                    <h3 className="font-headline text-xl font-bold text-on-surface">
                      Verificación de Privacidad
                    </h3>
                    <p className="text-[12px] text-on-surface-variant mt-1 leading-relaxed">
                      Para proteger los datos de entrega y el mensaje íntimo de la dedicatoria del
                      pedido <span className="font-mono font-bold text-primary">{seleccion.local?.folio}</span>,
                      confirma el número celular registrado al momento de la compra.
                    </p>
                  </div>
                </div>

                <form onSubmit={handleVerificarTelefono} className="mt-6 flex flex-col gap-4">
                  {errorVerificacionTelefono && (
                    <div role="alert" className="rounded-xl bg-error-container p-3 text-[12px] font-semibold text-on-error-container">
                      {errorVerificacionTelefono}
                    </div>
                  )}

                  <div>
                    <label htmlFor="pd-1" className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider block mb-1">
                      Número Celular (10 dígitos):
                    </label>
                    <div className="flex items-center gap-2 rounded-xl bg-surface-container-low px-3.5 py-3 ring-1 ring-surface-variant/70 focus-within:ring-2 focus-within:ring-primary">
                      <Icon name="phone" className="text-[18px] text-primary" />
                      <input id="pd-1"
                        type="tel"
                        name="telefono"
                        autoComplete="tel-national"
                        inputMode="tel"
                        enterKeyHint="done"
                        required
                        autoFocus
                        placeholder="Ej. 55 4912 8840"
                        value={telefonoVerificacionInput}
                        onChange={(e) => setTelefonoVerificacionInput(e.target.value)}
                        className="w-full bg-transparent text-[14px] font-bold text-on-surface outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-[14px] font-bold text-on-primary shadow-md hover:bg-primary/95 active:scale-[0.98] transition-all"
                  >
                    <Icon name="verified_user" className="text-[18px]" />
                    Confirmar y Ver Mi Pedido
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      cerrar()
                    }}
                    className="text-center text-[12px] font-semibold text-on-surface-variant hover:text-primary transition-colors"
                  >
                    ← Consultar otro folio
                  </button>
                </form>
              </div>
            ) : (
              <DetallePedido
                key={seleccion.token}
                token={seleccion.token}
                local={seleccion.local}
                onCerrar={cerrar}
              />
            )}
          </div>
        ) : (
          /* FORMULARIO DE BÚSQUEDA Y PEDIDOS EN ESTE DISPOSITIVO */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Columna Izquierda: Formulario de Búsqueda */}
            <div className="lg:col-span-6 flex flex-col gap-6">
              <form
                onSubmit={handleBuscar}
                className="rounded-3xl bg-surface-container-lowest p-6 shadow-sm ring-1 ring-surface-variant/60 flex flex-col gap-4"
              >
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary-container/30 text-primary">
                    <Icon name="search" className="text-[18px]" />
                  </span>
                  <h3 className="font-headline text-lg font-bold text-on-surface">
                    Buscar un Pedido
                  </h3>
                </div>

                {errorBusqueda && (
                  <div role="alert" className="rounded-xl bg-error-container p-3 text-[12px] font-semibold text-on-error-container">
                    {errorBusqueda}
                  </div>
                )}

                <div>
                  <label htmlFor="pd-2" className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">
                    Folio de Pedido:
                  </label>
                  <input id="pd-2"
                    type="text"
                    name="folio"
                    autoCapitalize="characters"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint="next"
                    required
                    value={folioInput}
                    onChange={(e) => setFolioInput(e.target.value)}
                    placeholder="Ej. DE-261130-7K3QP"
                    className="mt-1 w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 font-mono text-[13px] font-bold text-primary ring-1 ring-surface-variant/70 outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>

                <div>
                  <label htmlFor="pd-3" className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">
                    Teléfono Celular Registrado:
                  </label>
                  <input id="pd-3"
                    type="tel"
                    name="telefono"
                    autoComplete="tel-national"
                    inputMode="tel"
                    enterKeyHint="search"
                    value={telefonoInput}
                    onChange={(e) => setTelefonoInput(e.target.value)}
                    placeholder="Confirma tu número de 10 dígitos"
                    className="mt-1 w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-[13px] text-on-surface ring-1 ring-surface-variant/70 outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-[14px] font-bold text-on-primary shadow-md hover:opacity-95 active:scale-[0.98] transition-all"
                >
                  <Icon name="search" className="text-[18px]" />
                  Buscar Pedido
                </button>

                <p className="text-center text-[11px] text-on-surface-variant pt-2 border-t border-surface-variant/40">
                  ¿No encuentras tu folio?{' '}
                  <a
                    href={waUrl('Hola Dulce Eternidad, no encuentro mi folio de pedido. ¿Me pueden ayudar a rastrearlo?')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-primary hover:underline"
                  >
                    Escríbenos por WhatsApp
                  </a>
                </p>
              </form>
            </div>

            {/* Columna Derecha: Tus Pedidos en este Dispositivo */}
            <div className="lg:col-span-6 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h3 className="font-headline text-lg font-bold text-on-surface">
                  Tus Pedidos en este Dispositivo
                </h3>
                <span className="text-[11px] font-bold text-on-surface-variant">
                  {pedidosLocales.length} guardados
                </span>
              </div>

              {pedidosLocales.length === 0 ? (
                <div className="flex flex-col items-center gap-3">
                  <Vacio
                    icono="all_inbox"
                    titulo="Aún no tienes pedidos aquí"
                    texto="Cuando hagas un encargo desde este navegador, aparecerá aquí automáticamente."
                  />
                  <Link
                    to="/tienda"
                    className="mt-4 inline-flex min-h-10 items-center justify-center rounded-xl bg-primary px-5 text-[12px] font-bold text-on-primary shadow-xs"
                  >
                    Ver Catálogo Floral
                  </Link>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {pedidosLocales.map((ped) => (
                    <div
                      key={ped.token}
                      className="rounded-2xl bg-surface-container-lowest p-4 shadow-sm ring-1 ring-surface-variant/60 flex items-center justify-between gap-3 hover:ring-primary transition-all"
                    >
                      <div className="min-w-0">
                        <span className="font-mono text-[13px] font-bold text-primary">
                          {ped.folio}
                        </span>
                        <p className="text-[12px] font-semibold text-on-surface truncate mt-0.5">
                          {ped.productoNombre}
                        </p>
                        <p className="text-[10px] text-on-surface-variant">{ped.fecha}</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setSeleccion({ token: ped.token, local: ped, verificado: false })
                          setTelefonoVerificacionInput('')
                          setErrorVerificacionTelefono(null)
                        }}
                        className="shrink-0 flex items-center gap-1 rounded-xl bg-surface-container-low px-3 py-2 text-[11px] font-bold text-primary hover:bg-primary hover:text-on-primary transition-all"
                      >
                        <span>Ver</span>
                        <Icon name="arrow_forward" className="text-[14px]" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
        <p className="text-center text-[11px] text-on-surface-variant">
          Tus pedidos se guardan solo en este dispositivo.{' '}
          <Link to="/privacidad" className="font-semibold underline underline-offset-2 hover:text-primary">
            Aviso de privacidad
          </Link>
        </p>
      </div>
    </AppShell>
  )
}

type DetallePedidoProps = {
  token: string
  local?: PedidoDispositivo
  onCerrar: () => void
}

/* DETALLE Y LÍNEA DE TIEMPO, con el estado y los montos del servidor */
function DetallePedido({ token, local, onCerrar }: DetallePedidoProps) {
  const { pedido, error, refrescar } = usePedidoTienda(token)
  const [copiadoFolio, setCopiadoFolio] = useState(false)
  const [mostrarModalLiquidacion, setMostrarModalLiquidacion] = useState(false)

  if (!pedido) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col gap-4 rounded-3xl bg-surface-container-lowest p-6 shadow-sm ring-1 ring-surface-variant/60">
        {error ? (
          <ErrorBloque mensaje={`No pudimos consultar tu pedido. ${error}`} onReintentar={refrescar} />
        ) : (
          <Cargando texto="Consultando tu pedido..." />
        )}
        <button type="button" onClick={onCerrar} className="min-h-11 rounded-xl bg-surface-container px-4 py-2 text-[12px] font-bold text-on-surface">
          Consultar otro folio
        </button>
      </div>
    )
  }

  const saldo = Number(pedido.balance)
  const activo = pedido.status !== 'cancelled'

  const handleCopiarFolio = () => {
    navigator.clipboard.writeText(pedido.folio)
    setCopiadoFolio(true)
    setTimeout(() => setCopiadoFolio(false), 2000)
  }

  return (
    <>
              <div className="rounded-3xl bg-surface-container-lowest p-6 md:p-8 shadow-sm ring-1 ring-surface-variant/60 flex flex-col gap-6 animate-fade-in">
                {/* Encabezado del Detalle */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-surface-variant/40 pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xl md:text-2xl font-bold text-primary">
                        {pedido.folio}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopiarFolio}
                        className="rounded-lg bg-surface-container-low px-2 py-1 text-[11px] font-bold text-primary hover:bg-surface-container"
                      >
                        {copiadoFolio ? '¡Copiado!' : 'Copiar'}
                      </button>
                    </div>
                    <p className="text-[12px] text-on-surface-variant mt-0.5">
                      {local
                ? `Registrado el ${local.fecha} • Cliente: ${local.clienteNombre}`
                : 'Abierto desde el enlace de tu pedido'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={onCerrar}
                    className="inline-flex w-fit items-center gap-1 text-[12px] font-bold text-primary hover:underline"
                  >
                    <Icon name="search" className="text-[15px]" />
                    Consultar otro folio
                  </button>
                </div>

                {/* Línea de Tiempo Visual */}
                <div>
                  <h3 className="font-headline text-base font-bold text-on-surface mb-4">
                    Estado de Confección & Entrega
                  </h3>
                  {pedido.status === 'cancelled' ? (
                    <p className="mb-3 rounded-xl bg-error-container p-3 text-[12px] font-semibold text-on-error-container">
                      Este pedido fue cancelado.
                    </p>
                  ) : pedido.payment_status !== 'revisar' && Number(pedido.amount_paid) <= 0 ? (
                    <p className="mb-3 rounded-xl bg-secondary-container/30 p-3 text-[12px] font-semibold text-primary">
                      Aún no recibimos tu pago.
                    </p>
                  ) : null}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {PASOS_SEGUIMIENTO.map((paso, idx) => {
                      const actualIdx = getPasoIndice(pedido.order_status)
                      const completado = idx <= actualIdx
                      const actual = idx === actualIdx

                      return (
                        <div
                          key={paso.id}
                          className={`rounded-2xl p-4 text-center transition-all ${
                            actual
                              ? 'bg-secondary-container/20 ring-2 ring-primary shadow-xs'
                              : completado
                                ? 'bg-tertiary-fixed/20 text-tertiary'
                                : 'bg-surface-container-low text-on-surface-variant'
                          }`}
                        >
                          <div
                            className={`mx-auto mb-2 flex h-8 w-8 items-center justify-center rounded-full text-[14px] font-bold ${
                              actual
                                ? 'bg-primary text-on-primary'
                                : completado
                                  ? 'bg-tertiary text-on-tertiary'
                                  : 'bg-surface-variant text-on-surface-variant'
                            }`}
                          >
                            {completado ? <Icon name="check" className="text-[18px]" /> : idx + 1}
                          </div>
                          <p className="text-[12px] font-bold text-on-surface">{paso.label}</p>
                          <p className="text-[10px] text-on-surface-variant mt-0.5">{paso.desc}</p>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Entrega y código: solo cuando ya hay algo pagado */}
                {Number(pedido.amount_paid) > 0 && <EntregaPedido pedido={pedido} />}

                {/* Resumen del Ramo y Saldo */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
                  <div className="space-y-2 text-[12px] rounded-2xl bg-surface-container-low p-4">
                    <h4 className="font-bold text-on-surface text-[13px] border-b border-surface-variant/40 pb-1.5">
                      Detalles del Encargo
                    </h4>
                    {pedido.items.map((item, i) => (
                      <div key={`${item.name}-${i}`} className="flex justify-between gap-3">
                        <span className="text-on-surface-variant">Ramo:</span>
                        <span className="text-right font-bold text-on-surface">
                          {item.name}
                          {item.qty > 1 ? ` x${item.qty}` : ''}
                          {item.extras.length > 0 ? ` (+ ${item.extras.join(', ')})` : ''}
                        </span>
                      </div>
                    ))}
                    {local?.colorRosas && (
                      <div className="flex justify-between">
                        <span className="text-on-surface-variant">Tono de Rosas:</span>
                        <span className="font-semibold text-on-surface">{local.colorRosas}</span>
                      </div>
                    )}
                    {local?.direccion && (
                      <div className="flex justify-between gap-3">
                        <span className="text-on-surface-variant">Entrega:</span>
                        <span className="font-semibold text-on-surface text-right">{local.direccion}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-on-surface-variant">Total del Encargo:</span>
                      <span className="font-bold">{formatMxn(pedido.total)} MXN</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-on-surface-variant">Abonado:</span>
                      <span className="font-bold text-tertiary">{formatMxn(pedido.amount_paid)} MXN</span>
                    </div>
                    {saldo > 0 && (
                      <div className="flex justify-between text-primary font-bold pt-1 border-t border-surface-variant/40">
                        <span>Saldo pendiente:</span>
                        <span>{formatMxn(pedido.balance)} MXN</span>
                      </div>
                    )}
                  </div>

                  {pedido.payment_status === 'revisar' ? (
                    <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-center">
                      <Icon name="manage_search" className="text-[32px] text-amber-700" />
                      <p className="font-headline text-lg font-bold text-amber-950">Pago en revisión</p>
                      <p className="text-[12px] text-amber-900">El atelier está comprobando un pago de este pedido.</p>
                    </div>
                  ) : saldo > 0 && activo && pedido.payment_plan === 'deposit' && Number(pedido.amount_paid) > 0 ? (
                    <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5 flex flex-col gap-3">
                      <p className="flex items-start gap-2 text-[13px] leading-relaxed text-on-surface">
                        <Icon name="info" className="mt-0.5 text-[18px] shrink-0 text-primary" />
                        <span>
                          Falta {formatMxn(pedido.balance)} MXN. Te llega la notificación de cobro CoDi a tu celular cuando recibas tu ramo.
                        </span>
                      </p>
                      <button
                        type="button"
                        onClick={() => setMostrarModalLiquidacion(true)}
                        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-primary/40 px-4 py-2 text-[12px] font-bold text-primary hover:bg-primary/5 active:scale-[0.98] transition-all"
                      >
                        Pagar el resto ahora
                      </button>
                    </div>
                  ) : saldo > 0 && activo ? (
                    <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5 flex flex-col justify-between gap-4">
                      <div>
                        <span className="text-[10px] font-bold text-primary uppercase tracking-wider">
                          Saldo Pendiente
                        </span>
                        <p className="font-headline text-2xl font-bold text-primary mt-1">
                          {formatMxn(pedido.balance)} MXN
                        </p>
                        <p className="text-[12px] text-on-surface-variant mt-1.5 leading-relaxed">
                          Paga con CoDi: código QR o notificación a tu celular.
                        </p>
                      </div>

                      <div className="flex flex-col gap-2">
                        <button
                          type="button"
                          onClick={() => setMostrarModalLiquidacion(true)}
                          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-[13px] font-bold text-on-primary shadow-md hover:bg-primary/95 active:scale-[0.98] transition-all"
                        >
                          <Icon name="qr_code_2" className="text-[18px]" />
                          Pagar con CoDi ({formatMxn(pedido.balance)})
                        </button>

                        <a
                          href={waUrl(
                            `Hola Dulce Eternidad, tengo una consulta sobre el pago del pedido ${pedido.folio}.`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-center text-[11px] font-semibold text-on-surface-variant hover:text-primary transition-colors py-1"
                        >
                          ¿Dudas con tu saldo? Escríbenos por WhatsApp
                        </a>
                      </div>
                    </div>
                  ) : pedido.status === 'paid' ? (
                    <div className="rounded-2xl bg-tertiary-fixed/20 p-5 flex flex-col justify-center items-center text-center gap-2">
                      <Icon name="check_circle" className="text-[32px] text-tertiary" />
                      <p className="font-headline text-lg font-bold text-tertiary">100% Liquidado</p>
                      <p className="text-[12px] text-on-surface-variant font-medium">
                        Tu encargo está totalmente pagado.
                      </p>
                    </div>
                  ) : null}
                </div>

                {/* Dedicatoria Caligrafiada si existe (Privada) */}
                {(local?.dedicatoriaMensaje || local?.dedicatoriaPara) && (
                  <div className="rounded-2xl bg-amber-50/80 border border-amber-200/70 p-4 space-y-2">
                    <p className="text-[11px] font-bold text-amber-900 uppercase tracking-wider flex items-center gap-1.5">
                      <Icon name="history_edu" className="text-[16px]" />
                      Tarjeta Caligrafiada Manuscrita Incluida
                    </p>
                    <div className="flex items-center gap-4 text-[12px] text-amber-950">
                      {local.dedicatoriaPara && (
                        <span>
                          Para: <strong>{local.dedicatoriaPara}</strong>
                        </span>
                      )}
                      {local.dedicatoriaDe && (
                        <span>
                          De: <strong>{local.dedicatoriaDe}</strong>
                        </span>
                      )}
                    </div>
                    {local.dedicatoriaMensaje && (
                      <p className="font-serif italic text-amber-950 text-[13px] bg-white/80 p-3 rounded-xl border border-amber-200/50 mt-1">
                        "{local.dedicatoriaMensaje}"
                      </p>
                    )}
                  </div>
                )}

                {/* Botones de Acción */}
                <div className="flex flex-wrap gap-2.5 pt-3 border-t border-surface-variant/40">
                  <a
                    href={waUrl(
                      `Hola Dulce Eternidad, quiero consultar el estado de mi pedido ${pedido.folio}.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-[12px] font-bold text-on-primary shadow-xs hover:opacity-95"
                  >
                    <Icon name="chat" className="text-[15px]" />
                    Escribir al atelier
                  </a>
                  <button
                    type="button"
                    onClick={handleCopiarFolio}
                    className="flex items-center gap-1.5 rounded-xl bg-surface-container px-4 py-2.5 text-[12px] font-bold text-on-surface hover:bg-surface-variant"
                  >
                    <Icon name="content_copy" className="text-[15px]" />
                    Copiar folio
                  </button>
                </div>
      </div>

      {/* Modal de pago del saldo */}
      {mostrarModalLiquidacion && (
        <PaymentModal
          token={token}
          pedido={pedido}
          telefono={local?.clienteTelefono}
          refrescar={refrescar}
          onClose={() => setMostrarModalLiquidacion(false)}
        />
      )}
    </>
  )
}
