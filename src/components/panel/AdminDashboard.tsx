import { Icon } from '../ui/Icon'
import { Cargando, ErrorBloque } from '../ui/Estados'
import { Inicio } from './Inicio'
import { fetchPedidos } from '../../api/orders'
import { useListaViva } from '../../hooks/useListaViva'

type AdminDashboardProps = {
  onNuevaVenta: () => void
  onVerPedidos: () => void
  onVerHistorial: () => void
  onVerSaldos: () => void
  onAgregarRamo: () => void
}

const rotulo = 'text-[11px] font-bold uppercase tracking-wider text-on-surface-variant'

export function AdminDashboard({ onNuevaVenta, onVerPedidos, onVerHistorial, onVerSaldos, onAgregarRamo }: AdminDashboardProps) {
  const { dato, error, refrescar } = useListaViva('pedidos-dashboard', fetchPedidos, 30000)
  const pedidos = (dato ?? []).filter((p) => p.activo !== false)
  const enTaller = pedidos.filter((p) => p.estado === 'taller').length
  const enRuta = pedidos.filter((p) => p.estado === 'envio').length

  return (
    <div className="flex flex-col gap-6 pb-8">
      <Inicio onNuevaVenta={onNuevaVenta} onVerHistorial={onVerHistorial} onVerSaldos={onVerSaldos} />

      <section aria-labelledby="taller-titulo" className="flex flex-col gap-3">
        <h3 id="taller-titulo" className="font-headline text-lg font-bold text-on-surface">Taller y entregas</h3>
        {error && !dato ? (
          <ErrorBloque mensaje={error} onReintentar={refrescar} />
        ) : !dato ? (
          <Cargando texto="Cargando pedidos..." />
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(
              [
                ['Taller', 'content_cut', `${enTaller} ${enTaller === 1 ? 'ramo' : 'ramos'}`, 'En confección activa'],
                ['Rutas CDMX', 'local_shipping', `${enRuta} ${enRuta === 1 ? 'envío' : 'envíos'}`, 'En reparto en ruta'],
              ] as const
            ).map(([titulo, icono, valor, nota]) => (
              <button
                key={titulo}
                type="button"
                onClick={onVerPedidos}
                className="flex min-h-11 flex-col gap-1 rounded-2xl bg-surface-container-lowest p-4 text-left shadow-sm ring-1 ring-surface-variant/60 hover:ring-primary"
              >
                <span className="flex items-center justify-between">
                  <span className={rotulo}>{titulo}</span>
                  <Icon name={icono} className="text-[20px] text-primary" />
                </span>
                <span className="font-headline text-2xl font-bold text-on-surface">{valor}</span>
                <span className="text-[12px] text-on-surface-variant">{nota}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="atajos-titulo" className="flex flex-col gap-3 rounded-2xl bg-surface-container-low p-5">
        <div>
          <h3 id="atajos-titulo" className="text-[15px] font-bold text-on-surface">Atelier Coyoacán (Matriz)</h3>
          <p className="text-[12px] text-on-surface-variant">Atajos del taller.</p>
        </div>
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <button type="button" onClick={onAgregarRamo} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-[13px] font-bold text-on-primary shadow-sm">
            <Icon name="add_circle" className="text-[18px]" />
            Dar de alta un arreglo
          </button>
          <button type="button" onClick={onVerPedidos} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-surface-container-lowest px-4 text-[13px] font-bold text-on-surface ring-1 ring-surface-variant">
            <Icon name="menu_book" className="text-[18px]" />
            Libro de pedidos{dato ? ` (${pedidos.length})` : ''}
          </button>
        </div>
      </section>
    </div>
  )
}
