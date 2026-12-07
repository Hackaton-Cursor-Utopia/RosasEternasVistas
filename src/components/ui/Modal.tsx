import { useEffect, useRef, type ReactNode } from 'react'

type ModalProps = {
  /** Se llama al cerrarse: Esc, gesto de volver en el celular o toque fuera. */
  onClose: () => void
  /** Id del encabezado que da nombre accesible a la ventana. */
  labelledBy: string
  /** Clases del contenedor a pantalla completa (relleno, alineación y color del fondo con `backdrop:`). */
  className?: string
  /** Cierra al tocar el fondo, fuera de la tarjeta. Los cobros lo dejan apagado a propósito. */
  cerrarAlTocarFuera?: boolean
  children: ReactNode
}

/**
 * Ventana modal con el elemento nativo <dialog> abierto con showModal(): el navegador
 * aporta la página inerte, el foco contenido, la capa superior, Esc y el gesto de volver,
 * y devuelve el foco a quien la abrió. El <dialog> ocupa toda la pantalla y es transparente;
 * la tarjeta va dentro, así que un toque fuera de ella llega al propio <dialog>.
 * Mide la altura visible (dvh): cada tarjeta usa `max-h-full` y desplaza solo su cuerpo.
 */
export function Modal({ onClose, labelledBy, className = '', cerrarAlTocarFuera = false, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const alCerrar = useRef(onClose)

  useEffect(() => {
    alCerrar.current = onClose
  }, [onClose])

  useEffect(() => {
    const dialogo = ref.current
    if (!dialogo) return
    if (!dialogo.open) dialogo.showModal()
    const manejar = () => alCerrar.current()
    dialogo.addEventListener('close', manejar)
    // Al desmontarse, el <dialog> sale del DOM y con eso deja la capa superior y la página vuelve a ser activa.
    return () => dialogo.removeEventListener('close', manejar)
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      className={`fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden border-0 bg-transparent text-inherit open:flex ${className}`}
      onClick={(e) => {
        if (cerrarAlTocarFuera && e.target === e.currentTarget) onClose()
      }}
    >
      {children}
    </dialog>
  )
}
