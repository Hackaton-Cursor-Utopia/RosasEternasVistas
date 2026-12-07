import { useId } from 'react'
import { Icon } from '../ui/Icon'
import { Modal } from '../ui/Modal'
import { CobroTienda } from './CobroTienda'
import type { PedidoTienda } from '../../types/models'

type PaymentModalProps = {
  token: string
  pedido: PedidoTienda
  telefono?: string
  refrescar: () => void
  onClose: () => void
}

/** Ventana emergente para pagar el saldo de un pedido de la tienda. */
export function PaymentModal({ onClose, ...cobro }: PaymentModalProps) {
  const titulo = useId()
  return (
    <Modal
      onClose={onClose}
      labelledBy={titulo}
      cerrarAlTocarFuera
      className="items-center justify-center p-2 backdrop:bg-inverse-surface/65 backdrop:backdrop-blur-sm sm:p-4"
    >
      <div className="relative flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-3xl bg-surface-container-lowest shadow-2xl ring-1 ring-surface-variant/80">
        <div className="flex shrink-0 items-center justify-between border-b border-surface-variant/40 px-4 py-2">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
              CoDi • Banco de México
            </span>
            <h1 id={titulo} className="font-headline text-base font-bold leading-tight text-on-surface">Pago de tu pedido</h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana emergente"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-container text-on-surface-variant transition-colors hover:bg-surface-variant active:scale-95"
          >
            <Icon name="close" className="text-[20px]" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-2">
          <CobroTienda {...cobro} />
        </div>
      </div>
    </Modal>
  )
}
