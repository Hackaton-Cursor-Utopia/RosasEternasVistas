import type { MetodoEntrega, Producto } from '../../types/models'
import { useId } from 'react'
import { Icon } from '../ui/Icon'
import { Modal } from '../ui/Modal'

type DeliveryModalProps = {
  product: Producto
  choice: MetodoEntrega
  onChoice: (choice: MetodoEntrega) => void
  onClose: () => void
  onConfirm: () => void
}

export function DeliveryModal({ product, choice, onChoice, onClose, onConfirm }: DeliveryModalProps) {
  const titulo = useId()
  return (
    <Modal
      onClose={onClose}
      labelledBy={titulo}
      cerrarAlTocarFuera
      className="items-end justify-center p-0 backdrop:bg-inverse-surface/60 backdrop:backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="flex w-full max-w-lg flex-col gap-3 rounded-t-3xl sm:rounded-2xl bg-surface-container-lowest p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-5 shadow-2xl max-h-[92dvh] overflow-y-auto overscroll-contain">
        <div className="mx-auto h-1.5 w-12 rounded-full bg-surface-variant shrink-0" />
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold tracking-wide text-primary uppercase">Confirmar Entrega</span>
            <h1 id={titulo} className="font-headline text-xl font-semibold text-on-surface">{product.nombre}</h1>
          </div>
          <button
            type="button"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-container text-on-surface-variant hover:bg-surface-variant active:scale-95 transition-all"
            onClick={onClose}
            aria-label="Cerrar"
          >
            <Icon name="close" className="text-[18px]" />
          </button>
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-[12px] font-semibold text-on-surface">¿Cómo deseas recibir tu ramo?</p>
          <button
            type="button"
            onClick={() => onChoice('envio')}
            className={`flex items-center gap-3 rounded-2xl p-3 text-left transition-all active:scale-[0.99] ${
              choice === 'envio'
                ? 'bg-secondary-container/30 ring-2 ring-primary shadow-xs'
                : 'bg-surface-container-low hover:bg-surface-container'
            }`}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Icon name="local_shipping" className="text-[20px]" />
            </div>
            <div className="flex-1">
              <p className="text-[13px] font-bold text-on-surface">Envío a Domicilio en CDMX</p>
              <p className="text-[12px] text-on-surface-variant leading-snug">
                Entrega asegurada en caja protectora con chofer privado
              </p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => onChoice('recoger')}
            className={`flex items-center gap-3 rounded-2xl p-3 text-left transition-all active:scale-[0.99] ${
              choice === 'recoger'
                ? 'bg-secondary-container/30 ring-2 ring-primary shadow-xs'
                : 'bg-surface-container-low hover:bg-surface-container'
            }`}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tertiary/10 text-tertiary">
              <Icon name="storefront" className="text-[20px]" />
            </div>
            <div className="flex-1">
              <p className="text-[13px] font-bold text-on-surface">Pick-up en Atelier (eliges sucursal al pagar)</p>
              <p className="text-[12px] text-on-surface-variant leading-snug">Sin costo adicional, listo para entrega en mano</p>
            </div>
          </button>
        </div>

        <button
          type="button"
          onClick={onConfirm}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-[14px] font-bold text-on-primary shadow-md active:scale-[0.98] transition-all hover:bg-primary/95"
        >
          Continuar al Pago Seguro
          <Icon name="arrow_forward" className="text-[18px]" />
        </button>
      </div>
    </Modal>
  )
}
