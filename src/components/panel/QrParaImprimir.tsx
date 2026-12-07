import { useId, useState } from 'react'
import { createPortal } from 'react-dom'
import { QRCodeSVG } from 'qrcode.react'
import { Icon } from '../ui/Icon'
import { Modal } from '../ui/Modal'
import { ATELIER } from '../../lib/atelier'
import { formatMxnExact } from '../../lib/format'
import { USE_MOCKS } from '../../lib/env'

type Formato = 'ticket' | 'media-hoja'

type Props = {
  /** Texto de pey tal cual lo entregó el servidor. */
  qrString: string
  nombre: string
  monto: string | number
  /** Texto bajo el monto, p. ej. "Sin vencimiento". */
  nota?: string
  alTerminar: () => void
}

/** Hoja que solo existe al imprimir (ver `#print-qr-root` en index.css). */
function Hoja({ qrString, nombre, monto, nota, formato }: Omit<Props, 'alTerminar'> & { formato: Formato }) {
  return (
    <div className="hoja-qr" data-formato={formato}>
      <img src={ATELIER.logoUrl} alt="" className="hoja-qr__logo" />
      <p className="hoja-qr__marca">{ATELIER.nombre}</p>
      <p className="hoja-qr__nombre">{nombre}</p>
      <p className="hoja-qr__monto">{formatMxnExact(monto)}</p>
      {/* Nivel M y borde blanco de 4 módulos: lo pide el lector de la app del banco. */}
      <QRCodeSVG value={qrString} level="M" size={320} marginSize={4} className="hoja-qr__qr" title={`QR de pago: ${nombre}`} />
      {!USE_MOCKS && <p className="hoja-qr__pie">Escanéalo desde tu app bancaria (CoDi)</p>}
      {nota && <p className="hoja-qr__pie">{nota}</p>}
    </div>
  )
}

export function QrParaImprimir({ qrString, nombre, monto, nota, alTerminar }: Props) {
  const titulo = useId()
  const grupo = useId()
  const [formato, setFormato] = useState<Formato>('ticket')

  return (
    <>
      <Modal
        onClose={alTerminar}
        labelledBy={titulo}
        cerrarAlTocarFuera
        className="items-center justify-center p-2 backdrop:bg-inverse-surface/60 backdrop:backdrop-blur-sm sm:p-4"
      >
        <div className="flex max-h-full w-full max-w-sm flex-col overflow-hidden rounded-3xl bg-surface-container-lowest shadow-2xl ring-1 ring-surface-variant/80 md:max-w-2xl">
          <h1 id={titulo} className="shrink-0 border-b border-surface-variant/40 px-4 py-2.5 font-headline text-base font-bold text-primary">Imprimir QR</h1>
          <div className="grid min-h-0 flex-1 gap-3 overflow-y-auto overscroll-contain px-4 py-3 md:grid-cols-2 md:items-start">
            <div className="rounded-2xl bg-white p-1 ring-1 ring-black/10">
              <Hoja qrString={qrString} nombre={nombre} monto={monto} nota={nota} formato={formato} />
            </div>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Tamaño</legend>
              {(
                [
                  ['ticket', 'Ticket (80 mm)'],
                  ['media-hoja', 'Media hoja (carta a la mitad)'],
                ] as const
              ).map(([valor, texto]) => (
                <label key={valor} className="flex min-h-11 items-center gap-2 rounded-xl bg-surface-container-low px-3 text-[13px] font-semibold">
                  <input type="radio" name={grupo} checked={formato === valor} onChange={() => setFormato(valor)} />
                  {texto}
                </label>
              ))}
            </fieldset>
          </div>
          <div className="flex shrink-0 gap-2 border-t border-surface-variant/40 px-4 py-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-[13px] font-bold text-on-primary"
            >
              <Icon name="print" className="text-[18px]" />
              Imprimir
            </button>
            <button type="button" onClick={alTerminar} className="min-h-11 rounded-xl bg-surface-container px-4 text-[13px] font-bold">
              Cerrar
            </button>
          </div>
        </div>
      </Modal>
      {createPortal(
        <div id="print-qr-root" data-formato={formato}>
          <style>{`@media print { @page { size: ${formato === 'ticket' ? '80mm auto' : '140mm 216mm'}; margin: 4mm; } }`}</style>
          <Hoja qrString={qrString} nombre={nombre} monto={monto} nota={nota} formato={formato} />
        </div>,
        document.body,
      )}
    </>
  )
}
