import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Icon } from '../components/ui/Icon'
import { ATELIER } from '../lib/atelier'
import { formatMxn, ZONA_MX } from '../lib/format'
import { generarTextoTicket } from '../lib/ordersStorage'
import { buscarMiPedido, comoTicket, guardarMiPedido, type PedidoDispositivo } from '../lib/misPedidos'
import { usePedidoTienda } from '../hooks/usePedidoTienda'
import { TicketModal } from '../components/orders/TicketModal'
import { EntregaPedido } from '../components/entrega/EntregaPedido'
import { CobroTienda } from '../components/orders/CobroTienda'
import { waUrl } from '../lib/whatsapp'

const ESTADOS_TALLER: Record<string, string> = {
  Pendiente: 'Registrado',
  Taller: 'En taller',
  Listo: 'Listo',
  EnRuta: 'En ruta',
  Entregado: 'Entregado',
  Cancelado: 'Cancelado',
}

export function ConfirmacionPage() {
  const { folio = '' } = useParams<{ folio: string }>()
  const [parametros] = useSearchParams()
  const [local, setLocal] = useState<PedidoDispositivo | undefined>(() => buscarMiPedido(folio))
  const token = parametros.get('token') || local?.token

  // Montos y estado del pago: siempre los del servidor.
  const { pedido, error, refrescar } = usePedidoTienda(token)

  const [copiadoFolio, setCopiadoFolio] = useState(false)
  const [mostrarTicketModal, setMostrarTicketModal] = useState(false)
  const [pagarRestoAhora, setPagarRestoAhora] = useState(false)

  // Cuando llega el pago la página cambia de "paga" a "pedido creado": se vuelve arriba para verlo.
  const yaPagado = Boolean(pedido && Number(pedido.amount_paid) > 0)
  const pagoAnterior = useRef(yaPagado)
  useEffect(() => {
    if (yaPagado && !pagoAnterior.current) window.scrollTo({ top: 0, behavior: 'smooth' })
    pagoAnterior.current = yaPagado
  }, [yaPagado])

  const handleCopiarFolio = () => {
    navigator.clipboard.writeText(folio)
    setCopiadoFolio(true)
    setTimeout(() => setCopiadoFolio(false), 2000)
  }

  if (!pedido) {
    const cargando = Boolean(token) && !error
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center bg-surface p-4 text-center">
        <div className="w-full max-w-md rounded-3xl bg-surface-container-lowest p-8 shadow-md ring-1 ring-surface-variant/60">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-secondary-container/30 text-primary">
            <Icon name={cargando ? 'sync' : 'search_off'} className={`text-[30px] ${cargando ? 'animate-spin' : ''}`} />
          </div>
          <h2 className="font-headline text-xl font-bold text-on-surface mt-3">
            {cargando
              ? 'Consultando tu pedido...'
              : token
                ? 'No pudimos consultar tu pedido'
                : 'No encontramos los datos en este dispositivo'}
          </h2>
          <p className="text-[13px] text-on-surface-variant mt-1.5 leading-relaxed">
            {error ??
              (token
                ? `Folio ${folio}`
                : 'Es posible que el pedido se haya generado desde otro navegador o se hayan borrado los datos locales.')}
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            {token && error && (
              <button type="button" onClick={refrescar} className="flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 text-[13px] font-bold text-on-primary shadow-sm">
                Reintentar
              </button>
            )}
            <Link
              to="/pedidos"
              className="flex min-h-11 items-center justify-center rounded-xl bg-surface-container px-4 text-[13px] font-semibold text-on-surface"
            >
              Mis pedidos
            </Link>
            <Link
              to="/tienda"
              className="flex min-h-11 items-center justify-center rounded-xl bg-surface-container px-4 text-[13px] font-semibold text-on-surface hover:bg-surface-variant"
            >
              Volver a la tienda
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const ticket = comoTicket(pedido, local)
  const cancelado = pedido.status === 'cancelled'
  const enRevision = !cancelado && pedido.payment_status === 'revisar'
  const pagado = !cancelado && !enRevision && pedido.status === 'paid'
  const abonado = Number(pedido.amount_paid) > 0
  // Sin ningún pago el pedido todavía no existe para el atelier: solo se muestra el cobro.
  const esperandoPago = !cancelado && !enRevision && !pagado && !abonado

  const marcaDeTiempo = () =>
    new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: ZONA_MX })

  const anotarRecibo = (cambios: Partial<PedidoDispositivo>) => {
    if (!local) return
    const actualizado = { ...local, ...cambios }
    guardarMiPedido(actualizado)
    setLocal(actualizado)
  }

  // Abre WhatsApp con el ticket; el envío lo confirma la persona dentro de WhatsApp.
  const handleEnviarReciboWhatsApp = () => {
    const url = `https://wa.me/${ticket.clienteTelefono}?text=${encodeURIComponent(generarTextoTicket(ticket))}`
    window.open(url, '_blank', 'noopener,noreferrer')
    anotarRecibo({ reciboAbiertoWhatsApp: marcaDeTiempo() })
  }

  // Abre el correo del dispositivo con el ticket
  const handleEnviarReciboCorreo = () => {
    const asunto = `Comprobante Dulce Eternidad - Folio ${ticket.folio}`
    window.location.href = `mailto:${ticket.clienteCorreo || ''}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(generarTextoTicket(ticket))}`
    anotarRecibo({ reciboAbiertoCorreo: marcaDeTiempo() })
  }

  const cabecera = (
    <header className="border-b border-surface-variant/40 bg-surface/90 pt-safe backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4">
        <Link to="/tienda" className="flex items-center gap-2">
          <img src={ATELIER.logoUrl} alt="Dulce Eternidad" className="h-7 w-auto object-contain" />
          <span className="font-headline text-lg font-bold text-primary">Dulce Eternidad</span>
        </Link>
        <span className="flex items-center gap-1 text-[11px] font-bold text-tertiary">
          <Icon name="verified" className="text-[16px]" filled />
          Atelier CDMX
        </span>
      </div>
    </header>
  )

  if (esperandoPago) {
    return (
      <div className="min-h-dvh flex flex-col bg-surface text-on-surface antialiased">
        {cabecera}
        <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 px-2 py-6 min-[360px]:px-4">
          <div className="flex flex-col items-center text-center">
            <span className="text-[11px] font-bold uppercase tracking-wider text-primary">Último paso</span>
            <h1 className="font-headline text-2xl md:text-3xl font-bold text-on-surface mt-0.5">Paga para confirmar tu pedido</h1>
            <p className="mt-1 max-w-sm text-[13px] text-on-surface-variant">
              Tu pedido queda confirmado en cuanto tu banco avise del pago. Esta página se actualiza sola.
            </p>
          </div>

          {/* CAJA DE PAGO CODI */}
          <div className="rounded-3xl border border-primary/20 bg-surface-container-lowest p-3 shadow-md space-y-3 min-[360px]:p-5">
            {error && (
              <p role="alert" className="rounded-xl bg-error-container p-3 text-[12px] font-semibold text-on-error-container">
                {error} Reintentando...
              </p>
            )}
            <CobroTienda token={token!} pedido={pedido} telefono={local?.clienteTelefono} refrescar={refrescar} />
          </div>

          {/* Lo que se va a pagar */}
          <div className="rounded-2xl bg-surface-container-low p-4 ring-1 ring-surface-variant/50 text-[12px] space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">Lo que estás pagando</p>
            {pedido.items.map((item, i) => (
              <div key={`${item.name}-${i}`} className="flex justify-between gap-3">
                <span className="text-on-surface-variant">
                  {item.name}
                  {item.qty > 1 ? ` x${item.qty}` : ''}
                  {item.extras.length > 0 ? ` (+ ${item.extras.join(', ')})` : ''}
                </span>
                <span className="shrink-0 font-semibold text-on-surface">{formatMxn(item.unit_price)}</span>
              </div>
            ))}
            {local && (
              <div className="flex justify-between gap-3">
                <span className="text-on-surface-variant">Entrega</span>
                <span className="text-right font-semibold text-on-surface">
                  {local.entrega === 'envio' ? 'A domicilio' : local.sucursalNombre}
                </span>
              </div>
            )}
            {Number(pedido.shipping_cost) > 0 && (
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Envío</span>
                <span className="font-semibold text-on-surface">{formatMxn(pedido.shipping_cost)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-surface-variant/40 pt-1.5 text-[13px]">
              <span className="font-bold text-on-surface">Total</span>
              <span className="font-headline font-bold text-primary">{formatMxn(pedido.total)} MXN</span>
            </div>
          </div>

          <div className="flex flex-col items-center gap-1 text-center text-[11px] text-on-surface-variant">
            <span>
              Referencia: <span className="font-mono font-bold text-on-surface">{pedido.folio}</span>
            </span>
            <a
              href={waUrl(`Hola Dulce Eternidad, tengo un problema para pagar mi pedido ${pedido.folio}.`)}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-primary underline underline-offset-2"
            >
              ¿Problemas para pagar? Escríbenos por WhatsApp
            </a>
            <Link to="/tienda" className="mt-2 py-2 font-semibold hover:text-primary">
              Volver a la tienda
            </Link>
          </div>
        </main>
      </div>
    )
  }

  const debeSaldo = !cancelado && !enRevision && Number(pedido.balance) > 0
  // Anticipo recibido: el resto se cobra al entregar; la caja de pago solo sale si la persona la pide.
  const anticipoRecibido = debeSaldo && abonado && !pagado

  return (
    <div className="min-h-dvh flex flex-col bg-surface text-on-surface antialiased">
      {cabecera}

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-2 py-8 min-[360px]:px-4">
        {/* Éxito y Folio */}
        <div className="flex flex-col items-center text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-tertiary-fixed/40 text-tertiary shadow-sm">
            <Icon
              name={pagado ? 'check_circle' : enRevision ? 'manage_search' : cancelado ? 'cancel' : 'receipt_long'}
              className="text-[38px]"
            />
          </div>
          <span className="mt-3 text-[11px] font-bold text-tertiary uppercase tracking-wider">
            {pagado ? 'Pago recibido' : enRevision ? 'Pago en revisión' : cancelado ? 'Pedido cancelado' : 'Anticipo recibido'}
          </span>
          <h1 className="font-headline text-3xl font-bold text-on-surface mt-0.5">
            {cancelado
              ? 'Pedido cancelado'
              : enRevision
                ? 'Estamos revisando tu pago'
                : '¡Pedido creado!'}
          </h1>
          <p className="text-[13px] text-on-surface-variant mt-1">
            {cancelado
              ? 'Este pedido ya no admite pagos. Si pagaste, escríbenos por WhatsApp.'
              : enRevision
                ? 'No vuelvas a pagar: el atelier está comprobando el aviso de tu banco.'
                : pagado
                  ? `${local ? `Gracias, ${local.clienteNombre.split(' ')[0]}. ` : ''}Recibimos tu pago y empezamos a preparar tu ramo.`
                  : `${local ? `Gracias, ${local.clienteNombre.split(' ')[0]}. ` : ''}Recibimos tu anticipo y empezamos a preparar tu ramo.`}
          </p>

          {/* Folio Enorme */}
          <div className="mt-5 flex items-center gap-3 rounded-2xl bg-surface-container-low px-5 py-3 ring-1 ring-surface-variant/80">
            <span className="font-mono text-xl md:text-2xl font-bold tracking-wider text-primary">
              {pedido.folio}
            </span>
            <button
              type="button"
              onClick={handleCopiarFolio}
              className="flex items-center gap-1 rounded-lg bg-surface-container-lowest px-2.5 py-1.5 text-[11px] font-bold text-primary shadow-xs hover:bg-primary hover:text-on-primary transition-all active:scale-95"
            >
              <Icon name={copiadoFolio ? 'check' : 'content_copy'} className="text-[14px]" />
              {copiadoFolio ? '¡Copiado!' : 'Copiar'}
            </button>
          </div>

          <div className="mt-2 flex items-center gap-2 text-[11px] text-on-surface-variant">
            <span>{ticket.fecha}</span>
            <span>•</span>
            <span className="rounded-full bg-secondary-container/40 px-2 py-0.5 text-[10px] font-bold text-primary uppercase">
              {(pagado || abonado) && pedido.order_status === 'Pendiente' ? 'Confirmado' : (ESTADOS_TALLER[pedido.order_status] ?? pedido.order_status)}
            </span>
          </div>
        </div>

        <EntregaPedido pedido={pedido} />

        {/* Tarjeta Resumen */}
        <div className="rounded-2xl bg-surface-container-lowest p-5 shadow-sm ring-1 ring-surface-variant/60 space-y-3">
          <h2 className="font-headline text-base font-bold text-on-surface border-b border-surface-variant/40 pb-2">
            Resumen del Encargo
          </h2>
          <div className="space-y-1.5 text-[12px]">
            {pedido.items.map((item, i) => (
              <div key={`${item.name}-${i}`} className="flex justify-between gap-3">
                <span className="text-on-surface-variant">
                  {item.name}
                  {item.qty > 1 ? ` x${item.qty}` : ''}
                  {item.extras.length > 0 ? ` (+ ${item.extras.join(', ')})` : ''}
                </span>
                <span className="shrink-0 font-bold text-on-surface">{formatMxn(item.unit_price)} c/u</span>
              </div>
            ))}
            {local && (
              <div className="flex justify-between gap-3">
                <span className="text-on-surface-variant">Entrega:</span>
                <span className="font-semibold text-on-surface text-right">
                  {local.entrega === 'envio' ? `Domicilio (${local.direccion})` : `Pick-up (${local.sucursalNombre})`}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-on-surface-variant">Envío:</span>
              <span className="font-semibold text-on-surface">{formatMxn(pedido.shipping_cost)} MXN</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-surface-variant/30 text-[13px]">
              <span className="font-bold text-on-surface">Total:</span>
              <span className="font-headline font-bold text-on-surface">{formatMxn(pedido.total)} MXN</span>
            </div>
            <div className="flex justify-between text-[13px]">
              <span className="font-bold text-primary">Pagado:</span>
              <span className="font-headline font-bold text-primary">{formatMxn(pedido.amount_paid)} MXN</span>
            </div>
            <div className="flex justify-between text-[11px] text-on-surface-variant">
              <span>Saldo pendiente:</span>
              <span className="font-semibold">{formatMxn(pedido.balance)} MXN</span>
            </div>
          </div>
        </div>

        {/* CAJA DE PAGO CODI: solo si queda saldo después de un anticipo */}
        {anticipoRecibido && (
        <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 space-y-3">
          <p className="flex items-start gap-2 text-[13px] leading-relaxed text-on-surface">
            <Icon name="info" className="mt-0.5 text-[18px] shrink-0 text-primary" />
            <span>
              Falta {formatMxn(pedido.balance)} MXN. Te llega la notificación de cobro CoDi a tu celular cuando recibas tu ramo.
            </span>
          </p>
          {!pagarRestoAhora && (
            <button
              type="button"
              onClick={() => setPagarRestoAhora(true)}
              className="flex min-h-11 w-full items-center justify-center rounded-xl border border-primary/40 px-4 py-2 text-[12px] font-bold text-primary hover:bg-primary/5 active:scale-[0.98] transition-all"
            >
              Pagar el resto ahora
            </button>
          )}
        </div>
        )}

        {debeSaldo && (!anticipoRecibido || pagarRestoAhora) && (
        <div className="rounded-2xl border border-primary/20 bg-surface-container-low p-2 shadow-sm space-y-3 min-[360px]:p-4">
          {error && (
            <p role="alert" className="rounded-xl bg-error-container p-3 text-[12px] font-semibold text-on-error-container">
              {error} Reintentando...
            </p>
          )}
          <CobroTienda
            token={token!}
            pedido={pedido}
            telefono={local?.clienteTelefono}
            refrescar={refrescar}
          />
          {!local && pedido.status === 'pending' && (
            <p className="text-center text-[11px] text-on-surface-variant">
              Si no puedes pagar desde aquí, escríbenos por WhatsApp con tu folio.
            </p>
          )}
        </div>
        )}

        {/* SECCIÓN DE ENTREGA DE RECIBO / COMPROBANTE AL CLIENTE: solo con un pago recibido */}
        {(pagado || abonado) && !cancelado && (
        <div className="rounded-2xl bg-surface-container-lowest p-5 shadow-sm ring-1 ring-surface-variant/60 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[10px] font-bold text-primary uppercase tracking-wider">
                Comprobante Oficial
              </span>
              <h3 className="font-headline text-base font-bold text-on-surface">
                Guarda o comparte tu recibo
              </h3>
              <p className="text-[12px] text-on-surface-variant mt-0.5">
                El recibo muestra el estado de pago confirmado por el atelier en este momento.
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary-container/40 text-primary">
              <Icon name="receipt_long" className="text-[20px]" />
            </div>
          </div>

          {/* Datos del comprador: solo si este dispositivo hizo el pedido */}
          {local && (
            <div className="rounded-xl bg-surface-container-low p-3 text-[12px] space-y-1">
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Cliente Comprador:</span>
                <span className="font-semibold text-on-surface">{ticket.clienteNombre}</span>
              </div>
              {ticket.clienteTelefono && (
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Celular registrado:</span>
                  <span className="font-mono font-semibold text-on-surface">+{ticket.clienteTelefono}</span>
                </div>
              )}
              {ticket.clienteCorreo && (
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Correo Electrónico:</span>
                  <span className="font-semibold text-on-surface">{ticket.clienteCorreo}</span>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            {local?.reciboAbiertoWhatsApp && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-on-surface-variant bg-surface-container px-2.5 py-1 rounded-lg">
                <Icon name="open_in_new" className="text-[14px]" />
                Abriste WhatsApp con el recibo el {local.reciboAbiertoWhatsApp}
              </span>
            )}
            {local?.reciboAbiertoCorreo && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-on-surface-variant bg-surface-container px-2.5 py-1 rounded-lg">
                <Icon name="open_in_new" className="text-[14px]" />
                Abriste tu correo con el recibo el {local.reciboAbiertoCorreo}
              </span>
            )}
          </div>

          {/* Botones de Envío y Descarga del Recibo */}
          <div className="flex flex-col gap-2.5 pt-1">
            {/* 1. Enviar recibo al WhatsApp del cliente */}
            <button
              type="button"
              onClick={handleEnviarReciboWhatsApp}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-[14px] font-bold text-on-primary shadow-md hover:bg-primary/95 active:scale-[0.98] transition-all"
            >
              <Icon name="chat" className="text-[20px]" />
              Abrir recibo en WhatsApp
            </button>

            {/* 2. Enviar por correo si no tiene WhatsApp o como respaldo */}
            <button
              type="button"
              onClick={handleEnviarReciboCorreo}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-surface-container px-4 py-2.5 text-[13px] font-semibold text-on-surface hover:bg-surface-variant active:scale-[0.98] transition-all"
            >
              <Icon name="mail" className="text-[18px] text-primary" />
              Preparar recibo por Correo Electrónico
            </button>

            {/* 3. Ver / Imprimir Ticket Digital */}
            <button
              type="button"
              onClick={() => setMostrarTicketModal(true)}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-surface-variant/80 px-4 py-2.5 text-[13px] font-bold text-primary hover:bg-surface-container-high transition-all"
            >
              <Icon name="receipt" className="text-[18px]" />
              Ver / Imprimir Ticket Digital de Compra
            </button>
          </div>
        </div>
        )}

        {/* Acciones de Navegación Finales */}
        <div className="flex flex-col gap-2">
          {/* Rastrear mi pedido */}
          {!cancelado && (
          <Link
            to={`/pedidos?token=${encodeURIComponent(token!)}`}
            className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-surface-container-high px-4 py-2.5 text-[12px] font-bold text-on-surface hover:bg-surface-variant transition-all"
          >
            <Icon name="local_shipping" className="text-[16px] text-tertiary" />
            Rastrear progreso de mi ramo en taller
          </Link>
          )}

          {/* Volver a la tienda */}
          <Link
            to="/tienda"
            className="text-center text-[12px] font-semibold text-on-surface-variant hover:text-primary py-2"
          >
            Volver a la tienda
          </Link>
        </div>
      </main>

      {/* MODAL DEL TICKET DIGITAL IMPRIMIBLE EN 1 SOLA HOJA */}
      {mostrarTicketModal && (
        <TicketModal pedido={ticket} onClose={() => setMostrarTicketModal(false)} />
      )}
    </div>
  )
}
