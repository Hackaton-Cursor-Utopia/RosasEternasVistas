import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import { Icon } from './Icon'

export function Cargando({ texto = 'Cargando...' }: { texto?: string }) {
  return (
    <p role="status" className="flex items-center justify-center gap-2 py-10 text-[13px] font-semibold text-on-surface-variant">
      <Icon name="sync" className="animate-spin motion-reduce:[animation-duration:6s] text-[18px]" />
      {texto}
    </p>
  )
}

export function Vacio({ icono = 'inbox', titulo, texto }: { icono?: string; titulo: string; texto?: string }) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-2xl bg-surface-container-low px-4 py-10 text-center">
      <Icon name={icono} className="text-[32px] text-on-surface-variant" />
      <p className="text-[14px] font-bold text-on-surface">{titulo}</p>
      {texto && <p className="max-w-xs text-[12px] text-on-surface-variant">{texto}</p>}
    </div>
  )
}

export function ErrorBloque({ mensaje, onReintentar }: { mensaje: string; onReintentar?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-2 rounded-2xl bg-error-container p-4 text-on-error-container">
      <p className="text-[13px] font-semibold">{mensaje}</p>
      {onReintentar && (
        <button type="button" onClick={onReintentar} className="min-h-10 rounded-xl bg-white/70 px-4 text-[12px] font-bold">
          Reintentar
        </button>
      )}
    </div>
  )
}

type PestanasProps<T extends string> = {
  etiqueta: string
  valor: T
  opciones: ReadonlyArray<{ id: T; texto: string; cuenta?: number | null }>
  onCambiar: (id: T) => void
  /** Prefijo para ids de pestaña y panel. */
  base: string
  children: ReactNode
}

/** Pestañas con selección que sigue al foco (flechas, Inicio y Fin) y un solo panel visible. */
export function Pestanas<T extends string>({ etiqueta, valor, opciones, onCambiar, base, children }: PestanasProps<T>) {
  const lista = useRef<HTMLDivElement>(null)

  const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = opciones.findIndex((o) => o.id === valor)
    let destino = -1
    if (e.key === 'ArrowRight') destino = (i + 1) % opciones.length
    else if (e.key === 'ArrowLeft') destino = (i - 1 + opciones.length) % opciones.length
    else if (e.key === 'Home') destino = 0
    else if (e.key === 'End') destino = opciones.length - 1
    if (destino < 0) return
    e.preventDefault()
    onCambiar(opciones[destino].id)
    lista.current?.querySelectorAll<HTMLElement>('[role="tab"]')[destino]?.focus()
  }

  return (
    <div className="flex flex-col gap-3">
      <div ref={lista} role="tablist" aria-label={etiqueta} onKeyDown={alTeclear} className="flex gap-1 overflow-x-auto rounded-2xl bg-surface-container-high p-1">
        {opciones.map((o) => {
          const activa = o.id === valor
          return (
            <button
              key={o.id}
              type="button"
              role="tab"
              id={`${base}-tab-${o.id}`}
              aria-selected={activa}
              tabIndex={activa ? 0 : -1}
              onClick={() => onCambiar(o.id)}
              className={`relative min-h-11 flex-1 whitespace-nowrap rounded-xl px-4 text-[13px] font-bold transition-colors ${
                activa ? 'bg-primary text-on-primary shadow-sm underline decoration-2 underline-offset-4' : 'text-on-surface-variant hover:bg-surface-variant'
              }`}
            >
              {o.texto}
              {o.cuenta != null && <span className="ml-1.5 font-semibold">({o.cuenta})</span>}
            </button>
          )
        })}
      </div>
      <div role="tabpanel" id={`${base}-panel`} aria-labelledby={`${base}-tab-${valor}`} tabIndex={0}>
        {children}
      </div>
    </div>
  )
}
