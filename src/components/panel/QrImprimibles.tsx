import { useCallback, useEffect, useId, useState } from 'react'
import { Icon } from '../ui/Icon'
import { Cargando, ErrorBloque, Vacio } from '../ui/Estados'
import { QrParaImprimir } from './QrParaImprimir'
import { fetchProductos } from '../../api/products'
import { crearQrImprimible, desactivarQrImprimible, listarQrImprimibles, type QrImprimible } from '../../api/qrImprimible'
import { mensajeError } from '../../api/client'
import { useConsulta } from '../../hooks/useConsulta'
import { USE_MOCKS } from '../../lib/env'
import { useClaveIntento } from '../../lib/idempotencia'
import { formatMxnExact } from '../../lib/format'
import type { Producto } from '../../types/models'

/** QR sin vencimiento por arreglo, listo para imprimir. */
export function QrImprimibles() {
  const [productos, setProductos] = useState<Producto[] | null>(null)
  const [errorProductos, setErrorProductos] = useState<string | null>(null)
  const [elegido, setElegido] = useState('')
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [errorAccion, setErrorAccion] = useState<string | null>(null)
  const [imprimiendo, setImprimiendo] = useState<QrImprimible | null>(null)
  const intento = useClaveIntento()
  const idProducto = useId()

  const { dato: qrs, error, refrescar } = useConsulta('qr-imprimibles', listarQrImprimibles, () => null)

  const cargarProductos = useCallback(() => {
    fetchProductos().then(
      (lista) => {
        setProductos(lista.filter((p) => p.estado !== 'inactivo'))
        setErrorProductos(null)
      },
      (err: unknown) => setErrorProductos(mensajeError(err, 'No se pudo cargar el inventario.')),
    )
  }, [])

  useEffect(cargarProductos, [cargarProductos])

  const crear = async () => {
    if (!elegido || ocupado) return
    setOcupado('crear')
    setErrorAccion(null)
    try {
      const clave = intento.obtener(elegido)
      await crearQrImprimible(Number(elegido), clave)
      intento.soltar()
      refrescar()
    } catch (err) {
      setErrorAccion(mensajeError(err, 'No se pudo generar el QR.'))
    } finally {
      setOcupado(null)
    }
  }

  const desactivar = async (qr: QrImprimible) => {
    if (!window.confirm(`¿Desactivar el QR de "${qr.product_name}"? Dejará de servir para cobrar.`)) return
    setOcupado(`d${qr.id}`)
    setErrorAccion(null)
    try {
      await desactivarQrImprimible(qr.id)
      refrescar()
    } catch (err) {
      setErrorAccion(mensajeError(err, 'No se pudo desactivar el QR.'))
    } finally {
      setOcupado(null)
    }
  }

  return (
    <section aria-labelledby="qrimp-titulo" className="flex flex-col gap-4 pb-8">
      <header>
        <h2 id="qrimp-titulo" className="font-headline text-xl font-bold text-primary">QR imprimible por arreglo</h2>
        <p className="text-[12px] text-on-surface-variant">
          El QR no vence y cobra el precio actual del arreglo. Cada pago crea una venta nueva.
        </p>
      </header>

      {USE_MOCKS && (
        <p role="note" className="rounded-xl border border-tertiary/40 bg-tertiary-fixed/30 p-3 text-[12px] font-semibold text-tertiary">
          Modo demostración: estos QR son de ejemplo y no cobran. Sirven para probar la pantalla y la impresión.
        </p>
      )}

      <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-[12px] font-semibold text-amber-900">
        Antes de imprimir en cantidad, prueba pagar el mismo QR dos veces con $0.01: falta confirmar que un QR admite varios pagos.
      </p>

      <div className="flex flex-col gap-2 rounded-2xl bg-surface-container-low p-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor={idProducto} className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Arreglo</label>
          <select
            id={idProducto}
            value={elegido}
            onChange={(e) => setElegido(e.target.value)}
            disabled={!productos}
            className="min-h-11 w-full rounded-xl bg-white px-3 text-[13px] ring-1 ring-surface-variant"
          >
            <option value="">
              {errorProductos && !productos
                ? 'No se pudo cargar la lista'
                : !productos
                  ? 'Cargando arreglos...'
                  : productos.length === 0
                    ? 'No hay arreglos activos'
                    : 'Elige un arreglo...'}
            </option>
            {(productos ?? []).map((p) => (
              <option key={p.id} value={p.id}>{p.nombre} — {formatMxnExact(p.precioUnitario)}</option>
            ))}
          </select>
          {productos && productos.length === 0 && !errorProductos && (
            <p className="mt-1 text-[12px] font-semibold text-on-surface-variant">
              Primero da de alta un arreglo en Inventario; después podrás generar su QR aquí.
            </p>
          )}
        </div>
        <button type="button" onClick={crear} disabled={!elegido || ocupado !== null} className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-[13px] font-bold text-on-primary disabled:opacity-60">
          <Icon name={ocupado === 'crear' ? 'sync' : 'qr_code_2'} className={`text-[18px] ${ocupado === 'crear' ? 'animate-spin' : ''}`} />
          Generar QR
        </button>
      </div>
      {errorAccion && <p role="alert" className="rounded-xl bg-error-container p-3 text-[12px] font-semibold text-on-error-container">{errorAccion}</p>}

      {error && qrs && <p role="status" className="text-[12px] font-semibold text-on-error-container">{error} Mostrando los últimos datos.</p>}

      {errorProductos && !productos && !(error && !qrs) && (
        <ErrorBloque mensaje={`No se pudo cargar la lista de arreglos. ${errorProductos}`} onReintentar={cargarProductos} />
      )}

      {error && !qrs ? (
        <ErrorBloque
          mensaje={error}
          onReintentar={() => {
            refrescar()
            if (errorProductos) cargarProductos()
          }}
        />
      ) : !qrs ? (
        <Cargando texto="Cargando QR..." />
      ) : qrs.length === 0 ? (
        <Vacio icono="qr_code_2" titulo="Todavía no hay QR imprimibles" texto="Elige un arreglo y genera su QR." />
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {qrs.map((qr) => (
            <li key={qr.id} className="flex items-center justify-between gap-3 rounded-2xl border border-surface-variant bg-surface-container-lowest p-3">
              <div>
                <p className="text-[14px] font-bold">{qr.product_name}</p>
                <p className="text-[13px] font-semibold text-primary">{formatMxnExact(qr.amount)}</p>
                <p className="text-[11px] text-on-surface-variant">Sin vencimiento</p>
              </div>
              <div className="flex flex-col gap-1.5">
                <button type="button" disabled={!qr.qr_string} onClick={() => setImprimiendo(qr)} className="flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-3 text-[12px] font-bold text-on-primary disabled:opacity-60">
                  <Icon name="print" className="text-[16px]" /> Imprimir
                </button>
                <button type="button" disabled={ocupado !== null} onClick={() => desactivar(qr)} className="min-h-11 rounded-xl bg-surface-container px-3 text-[12px] font-bold">
                  Desactivar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {imprimiendo?.qr_string && (
        <QrParaImprimir
          qrString={imprimiendo.qr_string}
          nombre={imprimiendo.product_name}
          monto={imprimiendo.amount}
          nota={USE_MOCKS ? 'DEMOSTRACIÓN: este QR no cobra' : 'Sin vencimiento'}
          alTerminar={() => setImprimiendo(null)}
        />
      )}
    </section>
  )
}
