import { useId } from 'react'
import { formatMxnExact } from '../../lib/format'
import { pesosDe, type PlanPago } from '../../hooks/usePlanPago'

const CAMPO = 'min-h-11 w-full rounded-xl bg-surface-container-low px-3 text-base md:text-[14px] ring-1 ring-surface-variant/70'
const ROTULO = 'text-[11px] font-bold uppercase tracking-wider text-on-surface-variant'

export function PlanPagoVenta({ plan }: { plan: PlanPago }) {
  const grupo = useId()
  const idOtro = useId()
  const { modalidad, setModalidad, anticipo, setAnticipo, otroMonto, setOtroMonto, totalC, anticipoC, anticipoValido, seLoLlevaAhora, cotizacion } = plan

  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        {(
          [
            ['full', 'Pago completo'],
            ['deposit', 'Anticipo'],
          ] as const
        ).map(([valor, texto]) => {
          const bloqueada = valor === 'deposit' && seLoLlevaAhora
          return (
            <label key={valor} className={`flex min-h-12 items-center justify-center rounded-xl px-2 text-[13px] font-bold ring-1 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary ${bloqueada ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'} ${modalidad === valor ? 'bg-primary text-on-primary ring-primary' : 'bg-surface-container-low ring-surface-variant'}`}>
              <input type="radio" name={`${grupo}-m`} className="sr-only" disabled={bloqueada} checked={modalidad === valor} onChange={() => setModalidad(valor)} />
              {texto}
            </label>
          )
        })}
      </div>
      {seLoLlevaAhora && <p className="text-[12px] text-on-surface-variant">Si se lo lleva ahora, se paga completo. El anticipo es para entregas posteriores.</p>}

      {modalidad === 'deposit' && (
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Monto del anticipo">
            {(
              [
                ['30', '30%'],
                ['50', '50%'],
                ['otro', 'Otro monto'],
              ] as const
            ).map(([valor, texto]) => (
              <button key={valor} type="button" aria-pressed={anticipo === valor} onClick={() => setAnticipo(valor)} className={`min-h-12 rounded-xl px-2 text-[13px] font-bold ring-1 ${anticipo === valor ? 'bg-primary text-on-primary ring-primary' : 'bg-surface-container-low ring-surface-variant'}`}>
                {texto}
              </button>
            ))}
          </div>
          {anticipo === 'otro' && (
            <div>
              <label htmlFor={idOtro} className={ROTULO}>Monto del anticipo</label>
              <input id={idOtro} type="number" inputMode="decimal" min="0.01" step="0.01" value={otroMonto} onChange={(e) => setOtroMonto(e.target.value)} className={CAMPO} />
            </div>
          )}
          {totalC === null ? (
            <p className="text-[12px] text-on-surface-variant">Agrega un arreglo para ver el anticipo.</p>
          ) : anticipoC === null ? (
            <p role="alert" className="text-[12px] font-semibold text-on-error-container">El servidor no ofreció este anticipo. Usa "Otro monto".</p>
          ) : anticipoValido ? (
            <p role="status" className="rounded-xl bg-secondary-container/30 p-3 text-[13px] font-semibold">
              Anticipo {formatMxnExact(pesosDe(anticipoC))} • Quedaría un saldo de <strong>{formatMxnExact(pesosDe(totalC - anticipoC))}</strong>
              {anticipo === 'otro' && <span className="mt-0.5 block text-[11px] font-normal text-on-surface-variant">Saldo calculado con el total del servidor; se confirma al cobrar.</span>}
            </p>
          ) : (
            <p role="alert" className="text-[12px] font-semibold text-on-error-container">El anticipo debe ser mayor a $0 y menor al total ({cotizacion ? formatMxnExact(cotizacion.total) : ''}).</p>
          )}
        </div>
      )}
    </>
  )
}
