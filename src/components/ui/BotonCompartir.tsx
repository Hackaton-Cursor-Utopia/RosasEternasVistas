import { useId, useState } from 'react'
import { compartir, copiarTexto, facebookCompartirUrl, urlAbsoluta, waCompartirUrl } from '../../lib/compartir'
import { Icon } from './Icon'
import { Modal } from './Modal'

type BotonCompartirProps = {
  titulo: string
  texto: string
  /** Ruta ("/ramo/abc") o dirección completa. */
  url: string
  /** Texto visible junto al ícono; sin él el botón es solo el ícono. */
  etiqueta?: string
  /** Nombre accesible cuando no hay texto visible. */
  ariaLabel?: string
  className?: string
}

const OPCION =
  'flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-[14px] font-semibold text-on-surface hover:bg-surface-container-low active:scale-[0.99] transition-all'

/**
 * Comparte con el menú nativo del teléfono (contactos, WhatsApp, Facebook, Instagram…).
 * Sin Web Share (escritorio) abre una ventana con WhatsApp, Facebook y copiar enlace.
 */
export function BotonCompartir({ titulo, texto, url, etiqueta, ariaLabel, className = '' }: BotonCompartirProps) {
  const [abierto, setAbierto] = useState(false)
  const [aviso, setAviso] = useState('')
  const idTitulo = useId()
  const enlace = urlAbsoluta(url)

  const alPulsar = async () => {
    const res = await compartir({ titulo, texto, url })
    if (res === 'alterno') {
      setAviso('')
      setAbierto(true)
    }
  }

  const copiar = async () => {
    setAviso((await copiarTexto(enlace)) ? 'Enlace copiado' : 'No se pudo copiar; mantén pulsado el enlace para copiarlo.')
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void alPulsar()}
        aria-label={etiqueta ? undefined : (ariaLabel ?? `Compartir ${titulo}`)}
        aria-haspopup="dialog"
        className={className}
      >
        <Icon name="share" className="text-[18px]" />
        {etiqueta}
      </button>

      {abierto ? (
        <Modal
          onClose={() => setAbierto(false)}
          labelledBy={idTitulo}
          cerrarAlTocarFuera
          className="items-end justify-center p-0 backdrop:bg-inverse-surface/60 backdrop:backdrop-blur-sm sm:items-center sm:p-4"
        >
          <div className="w-full max-w-sm max-h-full overflow-y-auto rounded-t-3xl bg-surface-container-lowest p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl ring-1 ring-surface-variant/80 sm:rounded-3xl">
            <div className="flex items-center justify-between gap-2 px-1 pb-2">
              <h2 id={idTitulo} className="font-headline text-lg font-bold text-primary">
                Compartir
              </h2>
              <button
                type="button"
                onClick={() => setAbierto(false)}
                aria-label="Cerrar"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-container-high text-on-surface-variant hover:bg-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            <p className="px-1 pb-2 text-[12px] text-on-surface-variant line-clamp-2">{titulo}</p>

            <a href={waCompartirUrl(texto, enlace)} target="_blank" rel="noopener noreferrer" className={OPCION}>
              <Icon name="chat" className="text-[22px] text-tertiary" />
              WhatsApp
            </a>
            <a href={facebookCompartirUrl(enlace)} target="_blank" rel="noopener noreferrer" className={OPCION}>
              <Icon name="forum" className="text-[22px] text-primary" />
              Facebook
            </a>
            <button type="button" onClick={() => void copiar()} className={OPCION}>
              <Icon name="content_copy" className="text-[22px] text-on-surface-variant" />
              Copiar enlace
            </button>

            <p className="mt-2 rounded-xl bg-surface-container-low px-3 py-2.5 text-[12px] leading-relaxed text-on-surface-variant">
              Instagram solo comparte desde su app: copia el enlace y pégalo en tu historia o mensaje.
            </p>
            <div role="status" aria-live="polite" className="min-h-6 px-1 pt-2 text-[12px] font-bold text-primary">
              {aviso ? (
                <span className="inline-flex items-center gap-1">
                  {aviso === 'Enlace copiado' ? <Icon name="check" className="text-[16px]" /> : null}
                  {aviso}
                </span>
              ) : null}
            </div>
          </div>
        </Modal>
      ) : null}
    </>
  )
}
