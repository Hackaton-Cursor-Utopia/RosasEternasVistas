import { useCallback, useEffect, useState } from 'react'
import { Icon } from '../ui/Icon'
import { formatMxn } from '../../lib/format'
import { fetchPedidos } from '../../api/orders'
import { resumenPanel, type ResumenPanel } from '../../api/sales'
import { mensajeError } from '../../api/client'
import type { PedidoGuardado } from '../../lib/ordersStorage'

type AdminDashboardProps = {
  onVerPedidos: () => void
  onAgregarRamo: () => void
}

export function AdminDashboard({ onVerPedidos, onAgregarRamo }: AdminDashboardProps) {
  const [datos, setDatos] = useState<{ pedidos: PedidoGuardado[]; resumen: ResumenPanel } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const cargar = useCallback(() => {
    Promise.all([fetchPedidos(), resumenPanel()]).then(
      ([pedidos, resumen]) => {
        setDatos({ pedidos: pedidos.filter((p) => p.activo !== false), resumen })
        setError(null)
      },
      (err: unknown) => setError(mensajeError(err, 'No se pudieron cargar las métricas.')),
    )
  }, [])

  useEffect(() => {
    cargar()
    window.addEventListener('pedidos-updated', cargar)
    return () => window.removeEventListener('pedidos-updated', cargar)
  }, [cargar])

  // El dinero lo suma el servidor; aquí solo se cuentan pedidos por estado.
  const pedidos = datos?.pedidos ?? []
  const ramosTaller = pedidos.filter((p) => p.estado === 'taller').length
  const enviosEnRuta = pedidos.filter((p) => p.estado === 'envio').length
  const dinero = (valor: string | undefined) => (valor === undefined ? '—' : formatMxn(valor))
  const conteo = (valor: number) => (datos ? valor : '—')

  return (
    <div className="flex flex-col gap-6 pb-8">
      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl bg-error-container p-4 text-[12px] font-semibold text-on-error-container">
          <span>{error}</span>
          <button type="button" onClick={cargar} className="shrink-0 rounded-lg bg-primary px-3 py-1.5 text-on-primary">
            Reintentar
          </button>
        </div>
      )}

      {/* 4 Tarjetas de Métricas KPI: 2 en móvil, 4 en lg: */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        {/* Ventas Mes */}
        <div className="flex flex-col justify-between rounded-2xl bg-surface-container-lowest p-4 md:p-5 shadow-sm ring-1 ring-surface-variant/60">
          <div className="flex items-center justify-between">
            <span className="text-[10px] md:text-[11px] font-bold tracking-wider text-on-surface-variant uppercase">
              Ventas Cobradas
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary-container/30 text-primary">
              <Icon name="payments" className="text-[18px]" />
            </span>
          </div>
          <div className="mt-3">
            <span className="font-headline text-xl md:text-2xl font-bold text-primary">
              {dinero(datos?.resumen.ventas.amount_paid)}
            </span>
            <span className="block text-[11px] text-tertiary font-bold mt-0.5">
              {datos?.resumen.ventas.count ?? '—'} ventas registradas
            </span>
          </div>
        </div>

        {/* Taller Ramos Activos */}
        <div
          onClick={onVerPedidos}
          className="flex cursor-pointer flex-col justify-between rounded-2xl bg-surface-container-lowest p-4 md:p-5 shadow-sm ring-1 ring-surface-variant/60 hover:ring-primary transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] md:text-[11px] font-bold tracking-wider text-on-surface-variant uppercase">
              Taller
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary-container/40 text-primary">
              <Icon name="content_cut" className="text-[18px]" />
            </span>
          </div>
          <div className="mt-3">
            <span className="font-headline text-xl md:text-2xl font-bold text-on-surface">
              {conteo(ramosTaller)} Ramos
            </span>
            <span className="block text-[11px] text-on-surface-variant mt-0.5">
              En confección activa
            </span>
          </div>
        </div>

        {/* Por Cobrar */}
        <div
          onClick={onVerPedidos}
          className="flex cursor-pointer flex-col justify-between rounded-2xl bg-surface-container-lowest p-4 md:p-5 shadow-sm ring-1 ring-surface-variant/60 hover:ring-primary transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] md:text-[11px] font-bold tracking-wider text-on-surface-variant uppercase">
              Por Cobrar
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-fixed/50 text-primary">
              <Icon name="pending_actions" className="text-[18px]" />
            </span>
          </div>
          <div className="mt-3">
            <span className="font-headline text-xl md:text-2xl font-bold text-primary">
              {dinero(datos?.resumen.porCobrar.balance)}
            </span>
            <span className="block text-[11px] text-on-surface-variant mt-0.5">
              de {datos?.resumen.porCobrar.customers ?? '—'} clientes con saldo
            </span>
          </div>
        </div>

        {/* Rutas CDMX */}
        <div
          onClick={onVerPedidos}
          className="flex cursor-pointer flex-col justify-between rounded-2xl bg-surface-container-lowest p-4 md:p-5 shadow-sm ring-1 ring-surface-variant/60 hover:ring-tertiary transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] md:text-[11px] font-bold tracking-wider text-on-surface-variant uppercase">
              Rutas CDMX
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-tertiary text-on-tertiary">
              <Icon name="local_shipping" className="text-[18px]" />
            </span>
          </div>
          <div className="mt-3">
            <span className="font-headline text-xl md:text-2xl font-bold text-tertiary">
              {conteo(enviosEnRuta)} Envíos
            </span>
            <span className="block text-[11px] text-on-surface-variant mt-0.5">
              En reparto en ruta
            </span>
          </div>
        </div>
      </div>

      {/* Acciones Rápidas */}
      <section className="flex flex-col justify-between rounded-2xl bg-surface-container-low p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-tertiary-fixed/40 text-tertiary">
              <Icon name="precision_manufacturing" className="text-[22px]" />
            </div>
            <div>
              <h4 className="text-[14px] font-bold text-on-surface">Atelier Coyoacán (Matriz)</h4>
              <p className="text-[12px] text-on-surface-variant">
                Control operativo centralizado en PostgreSQL
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onVerPedidos}
            className="rounded-xl bg-surface-container-lowest px-3.5 py-1.5 text-[11px] font-bold text-primary shadow-sm hover:bg-surface-variant active:scale-95 transition-all"
          >
            Ver Libro de Pedidos
          </button>
        </div>

        <div className="mt-5 flex flex-col sm:flex-row gap-2.5 pt-4 border-t border-surface-variant/40">
          <button
            type="button"
            onClick={onAgregarRamo}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-[12px] font-bold text-on-primary shadow-sm hover:opacity-95 active:scale-95 transition-all"
          >
            <Icon name="add_circle" className="text-[17px]" />
            Dar de Alta Nuevo Ramo
          </button>
          <button
            type="button"
            onClick={onVerPedidos}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-surface-container-lowest px-4 py-2.5 text-[12px] font-bold text-on-surface ring-1 ring-surface-variant active:scale-95 transition-all"
          >
            <Icon name="menu_book" className="text-[17px]" />
            Libro de Pedidos ({conteo(pedidos.length)})
          </button>
        </div>
      </section>
    </div>
  )
}
