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
      className="items-start justify-center overflow-y-auto p-1 backdrop:bg-inverse-surface/65 backdrop:backdrop-blur-sm min-[360px]:p-3 sm:p-4"
    >
      <div className="relative my-auto flex w-full max-w-md flex-col gap-4 rounded-3xl bg-surface-container-lowest p-2 shadow-2xl ring-1 ring-surface-variant/80 min-[360px]:p-4">
        <div className="flex items-center justify-between border-b border-surface-variant/40 pb-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
              CoDi • Banco de México
            </span>
            <h1 id={titulo} className="font-headline text-lg font-bold text-on-surface">Pago de tu pedido</h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana emergente"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-container text-on-surface-variant transition-colors hover:bg-surface-variant active:scale-95"
          >
            <Icon name="close" className="text-[20px]" />
          </button>
        </div>
        <CobroTienda {...cobro} />
      </div>
    </Modal>
  )
}
