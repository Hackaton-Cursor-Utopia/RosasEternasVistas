import { useState } from 'react'
import { Inicio } from '../components/panel/Inicio'
import { AdminDashboard } from '../components/panel/AdminDashboard'
import { AgregarProductoForm } from '../components/panel/AgregarProductoForm'
import { CatalogoDescriptivoManager } from '../components/panel/CatalogoDescriptivoManager'
import { LibroPedidos } from '../components/panel/LibroPedidos'
import { ClientesSaldos } from '../components/panel/ClientesSaldos'
import { HistorialVentas } from '../components/panel/HistorialVentas'
import { PuntoDeVenta } from '../components/panel/PuntoDeVenta'
import { QrImprimibles } from '../components/panel/QrImprimibles'
import { VendedorExpress } from '../components/panel/VendedorExpress'
import { Icon } from '../components/ui/Icon'
import { ZONA_MX } from '../lib/format'

type ModoPanel = 'vender' | 'administrar'
type SubTabAdmin = 'dashboard' | 'pedidos' | 'historial' | 'clientes' | 'inventario' | 'agregar' | 'qr' | 'materiales'
type SubTabVendedor = 'inicio' | 'nueva' | 'rapida' | 'pedidos' | 'clientes' | 'historial'

function Chip({ activo, onClick, icono, texto }: { activo: boolean; onClick: () => void; icono: string; texto: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activo}
      className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-[12px] font-bold transition-all ${
        activo ? 'bg-primary text-on-primary shadow-sm' : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
      }`}
    >
      <Icon name={icono} className="text-[16px]" />
      {texto}
    </button>
  )
}

export function PanelPage() {
  const [modo, setModo] = useState<ModoPanel>('vender')
  const [tabAdmin, setTabAdmin] = useState<SubTabAdmin>('dashboard')
  const [tabVendedor, setTabVendedor] = useState<SubTabVendedor>('inicio')

  const [fechaHoy] = useState(
    () =>
      `Hoy: ${new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric', timeZone: ZONA_MX })}`,
  )

  return (
    <div className="flex flex-col bg-surface text-[15px] leading-6 text-on-surface antialiased">
      {/* Contenido Principal Centrado en Escritorio */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-3 px-4 pb-10 pt-3 md:gap-4 md:px-8">
        {/* SWITCH PRINCIPAL: Modo Vender vs Modo Administrar */}
        <div className="mx-auto flex w-full max-w-md rounded-2xl bg-surface-container-high p-1 shadow-inner">
          <button
            type="button"
            onClick={() => setModo('vender')}
            className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-[13px] font-bold transition-all ${
              modo === 'vender'
                ? 'bg-tertiary text-on-tertiary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <Icon name="storefront" className="text-[18px]" />
            Modo Vender
          </button>

          <button
            type="button"
            onClick={() => setModo('administrar')}
            className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-[13px] font-bold transition-all ${
              modo === 'administrar'
                ? 'bg-tertiary text-on-tertiary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <Icon name="tune" className="text-[18px]" />
            Modo Administrar
          </button>
        </div>

        <p className="-mb-2 text-center text-[12px] font-semibold text-on-surface-variant">{fechaHoy}</p>

        {/* Subtabs Contextuales */}
        {modo === 'vender' ? (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <Chip activo={tabVendedor === 'inicio'} onClick={() => setTabVendedor('inicio')} icono="home" texto="Inicio" />
            <Chip activo={tabVendedor === 'nueva'} onClick={() => setTabVendedor('nueva')} icono="add_shopping_cart" texto="Nueva Venta" />
            <Chip activo={tabVendedor === 'rapida'} onClick={() => setTabVendedor('rapida')} icono="flash_on" texto="Toma Rápida" />
            <Chip activo={tabVendedor === 'pedidos'} onClick={() => setTabVendedor('pedidos')} icono="menu_book" texto="Libro Pedidos" />
            <Chip activo={tabVendedor === 'clientes'} onClick={() => setTabVendedor('clientes')} icono="group" texto="Clientes y Saldos" />
            <Chip activo={tabVendedor === 'historial'} onClick={() => setTabVendedor('historial')} icono="receipt_long" texto="Historial" />
            <button
              type="button"
              onClick={() => {
                setModo('administrar')
                setTabAdmin('agregar')
              }}
              className="flex shrink-0 items-center gap-1.5 rounded-full bg-surface-container-low px-3.5 py-1.5 text-[12px] font-bold text-on-surface-variant hover:bg-surface-container"
            >
              <Icon name="add" className="text-[16px]" />
              Agregar Ramo
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <Chip activo={tabAdmin === 'dashboard'} onClick={() => setTabAdmin('dashboard')} icono="bar_chart" texto="Dashboard" />
            <Chip activo={tabAdmin === 'pedidos'} onClick={() => setTabAdmin('pedidos')} icono="menu_book" texto="Libro de Pedidos" />
            <Chip activo={tabAdmin === 'historial'} onClick={() => setTabAdmin('historial')} icono="receipt_long" texto="Historial de Ventas" />
            <Chip activo={tabAdmin === 'clientes'} onClick={() => setTabAdmin('clientes')} icono="group" texto="Clientes y Saldos" />
            <Chip activo={tabAdmin === 'inventario'} onClick={() => setTabAdmin('inventario')} icono="inventory_2" texto="Inventario" />
            <Chip activo={tabAdmin === 'agregar'} onClick={() => setTabAdmin('agregar')} icono="add" texto="Agregar arreglo" />
            <Chip activo={tabAdmin === 'qr'} onClick={() => setTabAdmin('qr')} icono="qr_code_2" texto="QR Imprimible" />
            <Chip activo={tabAdmin === 'materiales'} onClick={() => setTabAdmin('materiales')} icono="palette" texto="Colores, Papeles & Extras" />
          </div>
        )}

        {/* Renderizado Dinámico */}
        {modo === 'vender' ? (
          tabVendedor === 'inicio' ? (
            <Inicio onNuevaVenta={() => setTabVendedor('nueva')} onVerHistorial={() => setTabVendedor('historial')} onVerSaldos={() => setTabVendedor('clientes')} />
          ) : tabVendedor === 'nueva' ? (
            <PuntoDeVenta />
          ) : tabVendedor === 'rapida' ? (
            <VendedorExpress />
          ) : tabVendedor === 'clientes' ? (
            <ClientesSaldos />
          ) : tabVendedor === 'historial' ? (
            <HistorialVentas />
          ) : (
            <LibroPedidos />
          )
        ) : tabAdmin === 'dashboard' ? (
          <AdminDashboard
            onNuevaVenta={() => {
              setModo('vender')
              setTabVendedor('nueva')
            }}
            onVerPedidos={() => setTabAdmin('pedidos')}
            onVerHistorial={() => setTabAdmin('historial')}
            onVerSaldos={() => setTabAdmin('clientes')}
            onAgregarRamo={() => setTabAdmin('agregar')}
          />
        ) : tabAdmin === 'pedidos' ? (
          <LibroPedidos />
        ) : tabAdmin === 'historial' ? (
          <HistorialVentas />
        ) : tabAdmin === 'clientes' ? (
          <ClientesSaldos />
        ) : tabAdmin === 'qr' ? (
          <QrImprimibles />
        ) : tabAdmin === 'materiales' ? (
          <CatalogoDescriptivoManager />
        ) : (
          <AgregarProductoForm
            vista={tabAdmin === 'agregar' ? 'alta' : 'inventario'}
            onVista={(v) => setTabAdmin(v === 'alta' ? 'agregar' : 'inventario')}
          />
        )}
      </main>

    </div>
  )
}
