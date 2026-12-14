import { useEffect, useRef, useState } from 'react'
import { esDemoJurado } from '../../lib/env'
import { Icon } from './Icon'
import { Modal } from './Modal'

const URL_REAL = 'https://dulce-eternidad.onrender.com'

/** Texto del aviso. Va igual en la ventana y en la franja. */
function Texto() {
  return (
    <>
      Demo para el jurado. Los cobros son reales, con precios reducidos a centavos. Precios reales en{' '}
      <a href={URL_REAL} className="font-bold underline underline-offset-2" target="_blank" rel="noopener noreferrer">
        dulce-eternidad.onrender.com
      </a>
    </>
  )
}

/**
 * Aviso del staging para el jurado: una ventana que sale en cada carga o recarga (no se recuerda)
 * y una franja fija arriba. La franja empuja el encabezado fijo hacia abajo (ver `data-demo-jurado`
 * en index.css) para no tapar la navegación. En producción no pinta nada.
 */
export function AvisoDemoJurado() {
  const activo = esDemoJurado()
  const [ventana, setVentana] = useState(true)
  const franja = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = franja.current
    if (!activo || !el) return
    const raiz = document.documentElement
    const medir = () => raiz.style.setProperty('--demo-franja', `${el.offsetHeight}px`)
    raiz.dataset.demoJurado = ''
    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(el)
    return () => {
      observador.disconnect()
      delete raiz.dataset.demoJurado
      raiz.style.removeProperty('--demo-franja')
    }
  }, [activo])

  if (!activo) return null
  return (
    <>
      <div
        ref={franja}
        role="note"
        className="fixed inset-x-0 top-0 z-50 flex items-start gap-2 bg-amber-100 px-3 pb-1.5 pt-[calc(0.375rem+env(safe-area-inset-top,0px))] text-[11px] font-semibold leading-snug text-amber-950 shadow-sm md:justify-center md:text-[12px]"
      >
        <Icon name="science" className="mt-px shrink-0 text-[16px]" />
        <p>
          <Texto />
        </p>
      </div>
      {ventana && (
        <Modal
          onClose={() => setVentana(false)}
          labelledBy="aviso-demo-titulo"
          cerrarAlTocarFuera
          className="items-center justify-center bg-transparent p-4 backdrop:bg-black/50"
        >
          <div className="flex max-h-full w-full max-w-sm flex-col gap-4 overflow-y-auto rounded-3xl bg-surface-container-lowest p-6 shadow-xl">
            <h2 id="aviso-demo-titulo" className="font-headline flex items-center gap-2 text-xl font-bold text-primary">
              <Icon name="science" className="text-[24px]" />
              Modo demostración
            </h2>
            <p className="text-[14px] leading-relaxed text-on-surface">
              <Texto />
            </p>
            {/* Igual que PEY_MAX_AMOUNT del staging (render.yaml). */}
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-[13px] font-semibold text-amber-950">
              Límite de compra: $5.00 MXN por pedido.
            </p>
            <button
              type="button"
              autoFocus
              onClick={() => setVentana(false)}
              className="rounded-full bg-primary px-5 py-3 text-[14px] font-bold text-on-primary transition-colors hover:bg-primary-hover"
            >
              Entendido
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
