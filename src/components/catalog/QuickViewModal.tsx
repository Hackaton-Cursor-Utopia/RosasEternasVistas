import { useId } from 'react'
import { Icon } from '../ui/Icon'
import { BotonCompartir } from '../ui/BotonCompartir'
import { Modal } from '../ui/Modal'
import { formatMxn } from '../../lib/format'
import { useFavorites } from '../../context/FavoritesContext'
import { waUrl } from '../../lib/whatsapp'
import type { MetodoEntrega, Producto } from '../../types/models'

type QuickViewModalProps = {
  product: Producto
  delivery: MetodoEntrega | null
  onDelivery: (choice: MetodoEntrega | null) => void
  onClose: () => void
  onBuy: (product: Producto, delivery: MetodoEntrega) => void
  onAdd: (product: Producto) => void
  enCarrito?: number
}

export function QuickViewModal({
  product,
  delivery,
  onDelivery,
  onClose,
  onBuy,
  onAdd,
  enCarrito = 0,
}: QuickViewModalProps) {
  const { isFavorite, toggleFavorite } = useFavorites()
  const fav = isFavorite(product.id)
  const isAgotado = product.stock === 0 || product.estado === 'agotado'
  const isPocasPiezas = !isAgotado && product.stock <= 3 && product.stock > 0

  const titulo = useId()

  const handleComprar = () => {
    onBuy(product, delivery ?? 'envio')
    onClose()
  }

  const handleWhatsAppAvisar = () => {
    const mensaje = `Hola Dulce Eternidad, me interesa el ramo *${product.nombre}* que vi agotado en la tienda. ¿Podrían avisarme si lo tendrán disponible pronto?`
    window.open(waUrl(mensaje), '_blank', 'noopener,noreferrer')
  }

  return (
    <Modal
      onClose={onClose}
      labelledBy={titulo}
      cerrarAlTocarFuera
      className="items-end justify-center p-0 backdrop:bg-inverse-surface/60 backdrop:backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="relative flex w-full max-w-2xl max-h-[94dvh] flex-col overflow-y-auto overscroll-contain rounded-t-3xl sm:rounded-3xl bg-surface-container-lowest p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-5 shadow-2xl ring-1 ring-surface-variant/80">
        {/* Botón Cerrar */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar detalle"
          className="absolute top-4 right-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-surface-container-high text-on-surface-variant hover:bg-surface-variant transition-all"
        >
          <Icon name="close" className="text-[20px]" />
        </button>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-5 items-center">
          {/* Foto 4:5 */}
          <div className="relative aspect-[4/5] max-h-[34dvh] w-full overflow-hidden sm:max-h-[70dvh] rounded-2xl bg-surface-container shadow-inner">
            {product.image_url ? (
              <img
                src={product.image_url}
                alt={product.nombre}
                className={`h-full w-full object-cover ${isAgotado ? 'grayscale contrast-75' : ''}`}
              />
            ) : (
              <div className="flex h-full items-center justify-center text-on-surface-variant">
                Sin foto
              </div>
            )}

            {/* Compartir */}
            <BotonCompartir
              titulo={product.nombre}
              texto={`🌸 Mira este ramo eterno: ${product.nombre} (${formatMxn(product.precioUnitario)} MXN) - Dulce Eternidad CDMX`}
              url={`/ramo/${product.id}`}
              ariaLabel={`Compartir ${product.nombre}`}
              className="absolute top-3 left-14 flex h-9 w-9 items-center justify-center rounded-full bg-surface-container-lowest/90 text-primary shadow-sm backdrop-blur-md active:scale-75 transition-all"
            />

            {/* Corazón */}
            <button
              type="button"
              onClick={() => toggleFavorite(product.id)}
              className="absolute top-3 left-3 flex h-9 w-9 items-center justify-center rounded-full bg-surface-container-lowest/90 text-primary shadow-sm backdrop-blur-md active:scale-75 transition-all"
            >
              <Icon name={fav ? 'favorite' : 'favorite_border'} className="text-[20px]" filled={fav} />
            </button>
          </div>

          {/* Información y Compra */}
          <div className="flex flex-col gap-2 justify-between sm:gap-3">
            <div>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-tertiary">
                <Icon name="handyman" className="text-[14px]" />
                Hecho a mano en CDMX
              </span>
              <h1 id={titulo} className="font-headline text-2xl font-bold text-on-surface mt-1 leading-tight">
                {product.nombre}
              </h1>
              <p className="mt-2 text-[13px] text-on-surface-variant leading-relaxed">
                {product.descripcion}
              </p>
            </div>

            <div className="space-y-1.5 py-2 border-y border-surface-variant/50 text-[12px]">
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Composición floral:</span>
                <span className="font-bold text-on-surface">{product.piezas} Rosas Eternas de Satín</span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Durabilidad:</span>
                <span className="font-bold text-tertiary">Más de 3 años</span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Disponibilidad:</span>
                <span className="font-bold text-on-surface">
                  {isAgotado ? (
                    <span className="text-error">Agotado</span>
                  ) : isPocasPiezas ? (
                    <span className="text-error">Últimas {product.stock} piezas</span>
                  ) : (
                    'En stock (Atelier CDMX)'
                  )}
                </span>
              </div>
            </div>

            {/* Precio */}
            <div className="flex items-baseline justify-between">
              <div>
                <span className="text-[10px] font-bold text-on-surface-variant uppercase">Precio Final</span>
                <p className="font-headline text-2xl font-bold text-primary">
                  {formatMxn(product.precioUnitario)} <span className="text-[12px] font-normal text-on-surface-variant">MXN</span>
                </p>
              </div>
            </div>

            {/* Selector de entrega */}
            {!isAgotado && (
              <div className="flex items-center rounded-xl bg-surface-container-low p-1">
                <button
                  type="button"
                  onClick={() => onDelivery(delivery === 'envio' ? null : 'envio')}
                  className={`flex-1 rounded-lg py-2 text-center text-[11px] font-bold transition-all ${
                    delivery === 'envio'
                      ? 'bg-surface-container-lowest font-semibold text-primary shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <Icon name="local_shipping" className="mr-1 align-middle text-[14px]" />
                  A domicilio
                </button>
                <button
                  type="button"
                  onClick={() => onDelivery(delivery === 'recoger' ? null : 'recoger')}
                  className={`flex-1 rounded-lg py-2 text-center text-[11px] font-bold transition-all ${
                    delivery === 'recoger'
                      ? 'bg-surface-container-lowest font-semibold text-primary shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <Icon name="storefront" className="mr-1 align-middle text-[14px]" />
                  En taller
                </button>
              </div>
            )}

            {/* Botón de acción */}
            {isAgotado ? (
              <button
                type="button"
                onClick={handleWhatsAppAvisar}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-surface-container-high px-4 py-3 text-[14px] font-bold text-on-surface hover:bg-surface-variant transition-all"
              >
                <Icon name="chat" className="text-[18px] text-tertiary" />
                Avísame por WhatsApp
              </button>
            ) : (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleComprar}
                  className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-[14px] font-bold text-on-primary shadow-md hover:opacity-95 active:scale-[0.98] transition-all"
                >
                  <Icon name="bolt" className="text-[18px]" />
                  Comprar Ahora
                </button>
                <button
                  type="button"
                  onClick={() => onAdd(product)}
                  className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-primary px-4 py-2.5 text-[13px] font-bold text-primary hover:bg-primary/5 active:scale-[0.98] transition-all"
                >
                  <Icon name="add_shopping_cart" className="text-[18px]" />
                  {enCarrito > 0 ? `Agregar otro (${enCarrito} en tu carrito)` : 'Agregar al carrito'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </Modal>
  )
}
