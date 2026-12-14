import { useId } from 'react'
import { Icon } from '../ui/Icon'
import { SelectorHorario } from '../entrega/SelectorHorario'
import { SUCURSALES } from '../../lib/atelier'
import type { DatosEntrega, ModoEntrega } from '../../lib/entregaVenta'

const CAMPO = 'min-h-11 w-full rounded-xl bg-surface-container-low px-3 text-base md:text-[14px] ring-1 ring-surface-variant/70'
const ROTULO = 'text-[11px] font-bold uppercase tracking-wider text-on-surface-variant'

interface Props {
  valor: DatosEntrega
  onCambio: (d: DatosEntrega) => void
  /** Taller 3D: el ramo se confecciona y necesita más días. */
  porEncargo: boolean
  /** Quita "Se lo lleva ahora" (los encargos siempre llevan horario). */
  sinAhora?: boolean
  deshabilitado?: boolean
  /** Marca en rojo el horario si falta. */
  mostrarFaltantes?: boolean
}

export function EntregaVentaForm({ valor, onCambio, porEncargo, sinAhora = false, deshabilitado = false, mostrarFaltantes = false }: Props) {
  const grupo = useId()
  const set = (parcial: Partial<DatosEntrega>) => onCambio({ ...valor, ...parcial })
  const opciones: Array<[ModoEntrega, string]> = [
    ...(sinAhora ? [] : ([['ahora', 'Se lo lleva ahora']] as Array<[ModoEntrega, string]>)),
    ['local', 'Recoge después en el local'],
    ['domicilio', 'A domicilio'],
  ]

  return (
    <fieldset disabled={deshabilitado} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-surface-variant bg-surface-container-lowest p-4">
      <legend className="px-1 font-headline text-lg font-bold">Entrega</legend>
      <div className={`grid gap-2 ${opciones.length === 3 ? 'grid-cols-1 min-[420px]:grid-cols-3' : 'grid-cols-2'}`} role="radiogroup" aria-label="Tipo de entrega">
        {opciones.map(([id, texto]) => (
          <label key={id} className={`flex min-h-12 cursor-pointer items-center justify-center rounded-xl px-2 text-center text-[13px] font-bold ring-1 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary ${valor.modo === id ? 'bg-primary text-on-primary ring-primary' : 'bg-surface-container-low ring-surface-variant'}`}>
            <input type="radio" name={`${grupo}-modo`} className="sr-only" checked={valor.modo === id} onChange={() => set({ modo: id, horario: null })} />
            {texto}
          </label>
        ))}
      </div>

      {valor.modo === 'local' && (
        <p className="flex items-center gap-1.5 text-[12px] text-on-surface-variant">
          <Icon name="storefront" className="text-[16px] text-primary" /> {SUCURSALES[0].direccion}
        </p>
      )}

      {valor.modo === 'domicilio' && (
        <div className="flex flex-col gap-2">
          <div>
            <label htmlFor={`${grupo}-calle`} className={ROTULO}>Calle y número</label>
            <input id={`${grupo}-calle`} value={valor.calle} onChange={(e) => set({ calle: e.target.value })} maxLength={150} autoComplete="off" className={CAMPO} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor={`${grupo}-int`} className={ROTULO}>Interior</label>
              <input id={`${grupo}-int`} value={valor.interior} onChange={(e) => set({ interior: e.target.value })} maxLength={30} autoComplete="off" placeholder="Opcional" className={CAMPO} />
            </div>
            <div>
              <label htmlFor={`${grupo}-cp`} className={ROTULO}>C.P.</label>
              <input id={`${grupo}-cp`} value={valor.cp} onChange={(e) => set({ cp: e.target.value.replace(/\D/g, '').slice(0, 5) })} inputMode="numeric" autoComplete="off" maxLength={5} className={CAMPO} />
            </div>
          </div>
          <div>
            <label htmlFor={`${grupo}-col`} className={ROTULO}>Colonia / alcaldía</label>
            <input id={`${grupo}-col`} value={valor.colonia} onChange={(e) => set({ colonia: e.target.value })} maxLength={100} autoComplete="off" className={CAMPO} />
          </div>
          <div>
            <label htmlFor={`${grupo}-ref`} className={ROTULO}>Referencias</label>
            <input id={`${grupo}-ref`} value={valor.referencias} onChange={(e) => set({ referencias: e.target.value })} maxLength={500} autoComplete="off" placeholder="Opcional: portón, entre calles…" className={CAMPO} />
          </div>
        </div>
      )}

      {valor.modo !== 'ahora' && (
        <div className="min-w-0 [&>fieldset]:min-w-0">
        <SelectorHorario
          key={valor.modo}
          valor={valor.horario}
          onCambio={(horario) => set({ horario })}
          porEncargo={porEncargo}
          titulo={valor.modo === 'domicilio' ? '¿Cuándo se entrega?' : '¿Cuándo pasa por él?'}
          invalido={mostrarFaltantes && !valor.horario}
        />
        </div>
      )}
    </fieldset>
  )
}
