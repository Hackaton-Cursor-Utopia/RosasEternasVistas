import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AppShell } from '../components/layout/AppShell'
import { Icon } from '../components/ui/Icon'
import { RESPONSABLE, RESPONSABLE_COMPLETO, telefonoLegible } from '../lib/responsable'
import { waUrl } from '../lib/whatsapp'

/** Fecha de la última actualización del aviso. */
const ACTUALIZADO = '13 de diciembre de 2026'

function Seccion({ id, titulo, children }: { id: string; titulo: string; children: ReactNode }) {
  return (
    <section
      aria-labelledby={id}
      className="rounded-2xl bg-surface-container-lowest p-5 shadow-sm ring-1 ring-surface-variant/60"
    >
      <h2 id={id} className="font-headline text-lg font-bold text-primary">
        {titulo}
      </h2>
      <div className="mt-2 flex flex-col gap-2.5 text-[13px] leading-6 text-on-surface-variant md:text-[14px]">
        {children}
      </div>
    </section>
  )
}

const Lista = ({ children }: { children: ReactNode }) => (
  <ul className="list-disc space-y-1 pl-5">{children}</ul>
)

export function PrivacidadPage() {
  const { nombre, domicilio, correoArco, whatsapp, nombreComercial } = RESPONSABLE
  const wa = whatsapp ? telefonoLegible(whatsapp.replace(/\D/g, '')) : null
  const medioArco = [correoArco ? 'correo electrónico' : null, whatsapp ? 'WhatsApp' : null].filter(Boolean).join(' o ')

  return (
    <AppShell kicker="Aviso de privacidad">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
        <div>
          <h1 className="font-headline text-2xl font-bold text-primary md:text-3xl">Aviso de privacidad</h1>
          <p className="mt-0.5 text-[12px] text-on-surface-variant md:text-[13px]">
            Última actualización: {ACTUALIZADO}
          </p>
          <p className="mt-2 text-[13px] leading-6 text-on-surface-variant md:text-[14px]">
            Este aviso explica qué datos personales pedimos al comprar en {nombreComercial}, para qué los usamos, con
            quién los compartimos y cómo puedes ejercer tus derechos, conforme a la Ley Federal de Protección de Datos
            Personales en Posesión de los Particulares (LFPDPPP).
          </p>
        </div>

        <Seccion id="pv-responsable" titulo="1. Quién es el responsable de tus datos">
          <p>
            {RESPONSABLE_COMPLETO && nombre && nombre !== nombreComercial ? (
              <>
                <strong className="text-on-surface">{nombre}</strong>, que opera la tienda en línea de arreglos de rosas
                eternas {nombreComercial} en la Ciudad de México, es responsable del tratamiento de tus datos personales.
              </>
            ) : (
              <>
                {nombreComercial}, tienda en línea de arreglos de rosas eternas en la Ciudad de México, es responsable del
                tratamiento de tus datos personales.
              </>
            )}
          </p>
          <Lista>
            {nombre && (
              <li>
                <strong className="text-on-surface">Responsable:</strong> {nombre}
              </li>
            )}
            {domicilio && (
              <li>
                <strong className="text-on-surface">Domicilio:</strong> {domicilio}
              </li>
            )}
            {correoArco && (
              <li>
                <strong className="text-on-surface">Correo para privacidad y derechos ARCO:</strong>{' '}
                <a className="font-semibold text-primary underline" href={`mailto:${correoArco}`}>
                  {correoArco}
                </a>
              </li>
            )}
            {whatsapp && wa && (
              <li>
                <strong className="text-on-surface">WhatsApp:</strong>{' '}
                <a
                  className="font-semibold text-primary underline"
                  href={waUrl('Hola Dulce Eternidad, tengo una duda sobre mi privacidad y mis datos personales.')}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {wa}
                </a>
              </li>
            )}
          </Lista>
        </Seccion>

        <Seccion id="pv-datos" titulo="2. Qué datos personales tratamos">
          <p>Los datos que tú nos das al hacer un pedido:</p>
          <Lista>
            <li>
              <strong className="text-on-surface">Identificación y contacto:</strong> nombre, celular de 10 dígitos y,
              si quieres, correo electrónico. Si eliges Messenger como medio de contacto, tu usuario o enlace.
            </li>
            <li>
              <strong className="text-on-surface">Entrega:</strong> si es a domicilio, calle y número, interior, colonia,
              código postal y referencias; si recoges, la sucursal elegida.
            </li>
            <li>
              <strong className="text-on-surface">Contenido del pedido:</strong> ramos y extras elegidos, colores y
              detalles de personalización, y las notas que escribas.
            </li>
            <li>
              <strong className="text-on-surface">Dedicatoria:</strong> para quién es, de parte de quién y el mensaje.
            </li>
            <li>
              <strong className="text-on-surface">Preferencia de WhatsApp:</strong> si aceptas que te escribamos por ahí
              y la fecha en que lo aceptaste.
            </li>
          </Lista>
          <p>Datos que se generan o recibimos por el pedido y el pago:</p>
          <Lista>
            <li>Folio, montos, estado del pedido y del pago, fechas y el historial de cobros.</li>
            <li>
              Datos del cobro CoDi: referencia, identificador de la transacción, clave de rastreo y monto. Cuando
              pey avisa que se pagó, ese aviso puede incluir datos de quien paga (por ejemplo, nombre, banco o cuenta).
              Guardamos una copia del aviso con la CLABE, el teléfono y el RFC ocultos salvo sus últimos cuatro dígitos.
            </li>
            <li>
              Para frenar abusos (no mandar muchas notificaciones de cobro al mismo número) guardamos una huella (hash)
              irreversible de tu celular y de tu dirección IP, no los datos en claro.
            </li>
          </Lista>
          <p>
            <strong className="text-on-surface">Datos sensibles:</strong> no pedimos datos personales sensibles (salud,
            origen étnico, creencias, preferencia sexual, etc.). Pero la dedicatoria y las notas son texto libre: si
            escribes ahí información de ese tipo, la guardaremos tal cual para elaborar tu pedido. Te pedimos no
            incluirla.
          </p>
          <p>
            No pedimos tus datos bancarios. El pago se hace desde tu app bancaria con CoDi; nosotros nunca vemos tu
            contraseña ni tu tarjeta.
          </p>
        </Seccion>

        <Seccion id="pv-finalidades" titulo="3. Para qué usamos tus datos">
          <p>
            <strong className="text-on-surface">Finalidades primarias</strong> (necesarias para darte el servicio; sin
            ellas no podemos atender tu pedido, por lo que no requieren un consentimiento aparte, solo que aceptes este
            aviso):
          </p>
          <Lista>
            <li>Registrar tu pedido, prepararlo y elaborar el ramo con tu personalización y dedicatoria.</li>
            <li>Generar y confirmar el cobro por CoDi, y conciliar los pagos.</li>
            <li>Entregar tu pedido a domicilio o coordinar que lo recojas.</li>
            <li>
              Contactarte sobre tu pedido (confirmaciones, dudas, entrega), por llamada, mensaje o por WhatsApp si lo
              aceptaste, y darte seguimiento o atender aclaraciones y garantía.
            </li>
            <li>Cumplir obligaciones contables y fiscales y atender requerimientos de autoridad.</li>
          </Lista>
          <p>
            <strong className="text-on-surface">Finalidades secundarias:</strong> no tenemos. No usamos tus datos para
            publicidad, promociones, perfiles, estudios de mercado ni los cedemos con fines comerciales. Si algún día
            las tuviéramos, te lo avisaremos aquí y te pediremos tu consentimiento por separado, que podrás negar sin
            que afecte tus compras.
          </p>
        </Seccion>

        <Seccion id="pv-limitar" titulo="4. Cómo limitar el uso o la divulgación de tus datos">
          <p>
            Puedes pedirnos que dejemos de contactarte por WhatsApp o por correo, o que limitemos el uso de tus datos
            a lo estrictamente necesario para tu pedido
            {medioArco ? `, escribiéndonos por ${medioArco}` : ''}. También puedes revocar tu consentimiento cuando la
            ley lo permita. Si lo revocas, es posible que no podamos seguir con un pedido en curso.
          </p>
          <p>
            Además, la LFPDPPP prevé inscribirte en el registro de exclusión de la autoridad para no recibir publicidad;
            nosotros no enviamos publicidad.
          </p>
        </Seccion>

        <Seccion id="pv-arco" titulo="5. Derechos ARCO">
          <p>
            Tienes derecho a <strong className="text-on-surface">Acceder</strong> a tus datos y saber cómo los usamos,{' '}
            <strong className="text-on-surface">Rectificarlos</strong> si están mal o incompletos,{' '}
            <strong className="text-on-surface">Cancelarlos</strong> (suprimirlos) y{' '}
            <strong className="text-on-surface">Oponerte</strong> a su uso para fines específicos.
          </p>
          {medioArco ? (
            <>
              <p>
                Para ejercerlos, mándanos tu solicitud por {medioArco}
                {correoArco ? <> a <strong className="text-on-surface">{correoArco}</strong></> : null} indicando: tu
                nombre y el celular con el que compraste, un medio para responderte, qué derecho quieres ejercer y
                sobre qué datos, y el folio del pedido si lo tienes. Podemos pedirte que acredites tu identidad.
              </p>
              <p>
                Te responderemos en un máximo de 20 días contados desde que recibamos tu solicitud y, si procede, la
                haremos efectiva en los 15 días siguientes a esa respuesta. Estos plazos son los que marca la ley y pueden
                ampliarse una sola vez por un periodo igual cuando el caso lo justifique.
              </p>
            </>
          ) : null}
          <p>
            Si consideras que tu derecho no fue atendido, puedes acudir a la autoridad competente en materia de
            protección de datos personales en posesión de particulares (en 2026, la Secretaría Anticorrupción y Buen
            Gobierno).
          </p>
        </Seccion>

        <Seccion id="pv-transferencias" titulo="6. Con quién compartimos tus datos">
          <p>
            No vendemos tus datos. Para operar la tienda intervienen estos proveedores, que los reciben solo para prestarnos su servicio:
          </p>
          <Lista>
            <li>
              <strong className="text-on-surface">pey (cobro CoDi):</strong> recibe tu celular (si pagas con
              notificación), el monto y el folio del pedido para generar el cobro. Según sus términos de uso de la API,
              actúa como encargado nuestro y nosotros somos responsables de tus datos; usa los datos solo para generar,
              transmitir y dar seguimiento a los cobros, guarda confidencialidad y nos avisa de cualquier vulneración.
              Tu banco y la cámara de pagos intervienen al hacer tu pago con CoDi, bajo sus propios avisos.
            </li>
            <li>
              <strong className="text-on-surface">Render</strong> (alojamiento de la tienda) y{' '}
              <strong className="text-on-surface">Neon</strong> (base de datos): procesan y almacenan la información de la
              tienda y de tus pedidos.
            </li>
            <li>
              <strong className="text-on-surface">Cloudflare R2:</strong> guarda las fotografías de los ramos. No
              guarda tus datos de compra.
            </li>
            <li>
              <strong className="text-on-surface">Google Fonts:</strong> la tienda carga las tipografías y los íconos
              desde los servidores de Google, que por ello pueden recibir tu dirección IP y los datos técnicos de tu
              navegador cuando abres la página. No les enviamos datos de tus pedidos.
            </li>
            <li>
              <strong className="text-on-surface">WhatsApp (Meta):</strong> solo si tú nos escribes o nos aceptas
              contactarte por ahí; la conversación queda sujeta a sus condiciones.
            </li>
          </Lista>
          <p>
            Estos terceros están fuera de México en parte o en su totalidad, por lo que tus datos pueden tratarse en el
            extranjero. También los compartiremos si una autoridad competente nos lo exige. Fuera de esos casos, no los
            transferimos sin tu consentimiento.
          </p>
        </Seccion>

        <Seccion id="pv-local" titulo="7. Almacenamiento en tu dispositivo y cookies">
          <p>
            No usamos cookies de publicidad ni de rastreo, ni herramientas de analítica de terceros. La tienda guarda en
            tu navegador, solo en tu dispositivo, lo necesario para funcionar:
          </p>
          <Lista>
            <li>Tu carrito y tus ramos favoritos.</li>
            <li>
              «Mis pedidos»: folio, enlace de seguimiento y lo que capturaste (nombre, celular, correo, dirección y
              dedicatoria) para que puedas consultar tu pedido sin crear una cuenta.
            </li>
            <li>Los datos de la compra en curso y una copia del catálogo para verlo con mala conexión.</li>
          </Lista>
          <p>
            Puedes borrarlo cuando quieras desde la configuración de tu navegador (datos del sitio). Si compartes el
            dispositivo, eso incluye tus datos de «Mis pedidos». Los vendedores de la tienda usan una cookie de sesión
            solo para entrar a su panel.
          </p>
        </Seccion>

        <Seccion id="pv-cambios" titulo="8. Cambios a este aviso">
          <p>
            Si cambiamos este aviso, publicaremos la nueva versión en esta misma página con su fecha de actualización.
            Si el cambio afecta las finalidades o requiere tu consentimiento, te lo pediremos antes de usar tus datos de la
            nueva manera.
          </p>
        </Seccion>

        <Link
          to="/tienda"
          className="mb-2 inline-flex w-fit items-center gap-1.5 rounded-full bg-secondary-container/40 px-4 py-2 text-[12px] font-bold text-primary transition-all hover:bg-secondary-container"
        >
          <Icon name="arrow_back_ios_new" className="text-[14px]" />
          Volver a la tienda
        </Link>
      </div>
    </AppShell>
  )
}
