import { useEffect, useState } from 'react'
import { obtenerHorarios, type DisponibilidadEntrega } from '../../api/horarios'
import { mensajeError } from '../../api/client'
import { Icon } from '../ui/Icon'

interface SelectorHorarioProps {
  /** Inicio ISO del horario elegido, o null. */
  valor: string | null
  onCambio: (inicioIso: string | null) => void
  /** El ramo se confecciona (Taller 3D / encargo): el servidor da más días de margen. */
  porEncargo: boolean
  /** Texto de la pregunta, p. ej. "¿Cuándo te lo llevamos?". */
  titulo: string
  /** Marca el campo como faltante (borde de error). */
  invalido?: boolean
  id?: string
}

const ZONA = 'America/Mexico_City'

function etiquetaDia(fecha: string) {
  // Mediodía para que el cambio de zona no mueva el día.
  const d = new Date(`${fecha}T12:00:00-06:00`)
  return {
    semana: d.toLocaleDateString('es-MX', { weekday: 'short', timeZone: ZONA }).replace('.', ''),
    numero: d.toLocaleDateString('es-MX', { day: 'numeric', timeZone: ZONA }),
    mes: d.toLocaleDateString('es-MX', { month: 'short', timeZone: ZONA }).replace('.', ''),
  }
}

/**
 * Fecha y horario de entrega o recolección. Los horarios ocupados se ven pero no se pueden elegir.
 * Lo usan Finalizar pedido (tienda) y las ventas del panel.
 */
export function SelectorHorario({ valor, onCambio, porEncargo, titulo, invalido, id }: SelectorHorarioProps) {
  const [datos, setDatos] = useState<DisponibilidadEntrega | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dia, setDia] = useState<string | null>(null)

  useEffect(() => {
    let vigente = true
    setError(null)
    obtenerHorarios(porEncargo)
      .then((res) => {
        if (!vigente) return
        setDatos(res)
        // Si el horario elegido ya no está libre (cambió el tipo de ramo o alguien lo tomó), se quita.
        const sigue = res.days.some((d) => d.slots.some((s) => s.start === valor && s.available))
        if (valor && !sigue) onCambio(null)
        const conLugar = res.days.find((d) => d.slots.some((s) => s.available))
        setDia((actual) => actual ?? (valor ? valor.slice(0, 10) : (conLugar?.date ?? null)))
      })
      .catch((err) => vigente && setError(mensajeError(err, 'No se pudieron cargar los horarios.')))
    return () => {
      vigente = false
    }
    // Solo se recargan al cambiar el tipo de ramo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [porEncargo])

  const diaActual = datos?.days.find((d) => d.date === dia) ?? null

  return (
    <fieldset id={id} className={`flex min-w-0 flex-col gap-2.5 rounded-2xl p-3 ${invalido ? 'ring-2 ring-error' : ''}`}>
      <legend className="flex items-center gap-1.5 text-[12px] font-bold text-on-surface-variant">
        <Icon name="event" className="text-[16px]" />
        {titulo}
      </legend>
      {error ? (
        <p role="alert" className="text-[12px] font-semibold text-error">{error}</p>
      ) : !datos ? (
        <p className="text-[12px] text-on-surface-variant">Cargando horarios…</p>
      ) : (
        <>
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="radiogroup" aria-label="Día">
            {datos.days.map((d) => {
              const libres = d.slots.filter((s) => s.available).length
              const e = etiquetaDia(d.date)
              const activo = d.date === dia
              return (
                <button
                  key={d.date}
                  type="button"
                  role="radio"
                  aria-checked={activo}
                  disabled={libres === 0}
                  onClick={() => setDia(d.date)}
                  className={`flex min-w-15 shrink-0 flex-col items-center rounded-xl px-2 py-2 text-center transition-all disabled:cursor-not-allowed disabled:opacity-40 ${
                    activo ? 'bg-primary text-on-primary shadow-sm' : 'bg-surface-container-low text-on-surface ring-1 ring-surface-variant/60'
                  }`}
                >
                  <span className="text-[10px] font-bold uppercase">{e.semana}</span>
                  <span className="font-headline text-lg font-bold leading-tight">{e.numero}</span>
                  <span className="text-[10px]">{libres === 0 ? 'lleno' : e.mes}</span>
                </button>
              )
            })}
          </div>
          {diaActual && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Horario">
              {diaActual.slots.map((s) => {
                const activo = s.start === valor
                return (
                  <button
                    key={s.start}
                    type="button"
                    role="radio"
                    aria-checked={activo}
                    disabled={!s.available}
                    onClick={() => onCambio(s.start)}
                    className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-3 text-[13px] font-bold transition-all disabled:cursor-not-allowed disabled:line-through disabled:opacity-40 ${
                      activo ? 'bg-primary/10 text-primary ring-2 ring-primary' : 'bg-surface-container-low text-on-surface ring-1 ring-surface-variant/60'
                    }`}
                  >
                    <Icon name={s.available ? 'schedule' : 'event_busy'} className="text-[16px]" />
                    {s.label}
                    {!s.available && <span className="sr-only">(ocupado)</span>}
                  </button>
                )
              })}
            </div>
          )}
        </>
      )}
    </fieldset>
  )
}
