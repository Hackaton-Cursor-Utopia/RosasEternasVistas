import { useState } from 'react'
import { Resumen } from '../components/panel/Resumen'
import { AgregarProductoForm } from '../components/panel/AgregarProductoForm'
import { CatalogoDescriptivoManager } from '../components/panel/CatalogoDescriptivoManager'
import { LibroPedidos } from '../components/panel/LibroPedidos'
import { ClientesSaldos } from '../components/panel/ClientesSaldos'
import { HistorialVentas } from '../components/panel/HistorialVentas'
import { PuntoDeVenta } from '../components/panel/PuntoDeVenta'
import { QrImprimibles } from '../components/panel/QrImprimibles'
import { TallerPanel } from '../components/panel/TallerPanel'
import { Icon } from '../components/ui/Icon'

/*
 * Cada pantalla vive en un solo modo:
 *  - Vender: lo que Miguel usa con la clienta enfrente o por WhatsApp (vender, encargar, seguir pedidos, cobrar saldos, QR impresos).
 *  - Administrar: lo que mira y ajusta con calma (resumen, historial, clientes, inventario, catálogos).
 */
type ModoPanel = 'vender' | 'administrar'
type SubTabAdmin = 'resumen' | 'historial' | 'clientes' | 'inventario' | 'catalogos'
type SubTabVendedor = 'nueva' | 'encargo' | 'pedidos' | 'cobrar' | 'qr'

function Chip({ activo, onClick, icono, texto }: { activo: boolean; onClick: () => void; icono: string; texto: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={activo ? 'page' : undefined}
      className={`flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 sm:justify-start py-1.5 text-[12px] font-bold transition-all ${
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
  const [tabAdmin, setTabAdmin] = useState<SubTabAdmin>('resumen')
  const [tabVendedor, setTabVendedor] = useState<SubTabVendedor>('nueva')
  // Al venir de un aviso de pagos en revisión, el libro abre ya filtrado.
  const [pedidosEnRevision, setPedidosEnRevision] = useState(false)
  // Folio que el libro abre solo (atajo "Ver pedido en Pedidos" tras una venta).
  const [folioAbrir, setFolioAbrir] = useState<string | undefined>(undefined)

  const irAPedidos = (enRevision: boolean, folio?: string) => {
    setPedidosEnRevision(enRevision)
    setFolioAbrir(folio)
    setTabVendedor('pedidos')
    setModo('vender')
  }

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

        {/* Subpantallas del modo: todas a la vista, sin deslizar de lado */}
        {modo === 'vender' ? (
          <nav aria-label="Pantallas de Vender" className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <Chip activo={tabVendedor === 'nueva'} onClick={() => setTabVendedor('nueva')} icono="add_shopping_cart" texto="Nueva venta" />
            <Chip activo={tabVendedor === 'encargo'} onClick={() => setTabVendedor('encargo')} icono="flash_on" texto="Encargos" />
            <Chip activo={tabVendedor === 'pedidos'} onClick={() => irAPedidos(false)} icono="menu_book" texto="Pedidos" />
            <Chip activo={tabVendedor === 'cobrar'} onClick={() => setTabVendedor('cobrar')} icono="payments" texto="Cobrar saldos" />
            <Chip activo={tabVendedor === 'qr'} onClick={() => setTabVendedor('qr')} icono="qr_code_2" texto="QR imprimible" />
          </nav>
        ) : (
          <nav aria-label="Pantallas de Administrar" className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <Chip activo={tabAdmin === 'resumen'} onClick={() => setTabAdmin('resumen')} icono="bar_chart" texto="Resumen" />
            <Chip activo={tabAdmin === 'historial'} onClick={() => setTabAdmin('historial')} icono="receipt_long" texto="Historial y CSV" />
            <Chip activo={tabAdmin === 'clientes'} onClick={() => setTabAdmin('clientes')} icono="group" texto="Clientes" />
            <Chip activo={tabAdmin === 'inventario'} onClick={() => setTabAdmin('inventario')} icono="inventory_2" texto="Inventario" />
            <Chip activo={tabAdmin === 'catalogos'} onClick={() => setTabAdmin('catalogos')} icono="palette" texto="Catálogos" />
          </nav>
        )}

        {/* Renderizado Dinámico */}
        {modo === 'vender' ? (
          tabVendedor === 'nueva' ? (
            <PuntoDeVenta onVerPedido={(folio) => irAPedidos(false, folio)} />
          ) : tabVendedor === 'encargo' ? (
            <TallerPanel onVerPedido={(folio) => irAPedidos(false, folio)} />
          ) : tabVendedor === 'cobrar' ? (
            <ClientesSaldos soloPendientes />
          ) : tabVendedor === 'qr' ? (
            <QrImprimibles />
          ) : (
            <LibroPedidos key={`${pedidosEnRevision ? 'revision' : 'todos'}-${folioAbrir ?? ''}`} filtroInicial={pedidosEnRevision ? 'revision' : 'todos'} folioInicial={folioAbrir} />
          )
        ) : tabAdmin === 'resumen' ? (
          <Resumen
            onVerClientes={() => setTabAdmin('clientes')}
            onVerInventario={() => setTabAdmin('inventario')}
            onRevisarPagos={() => irAPedidos(true)}
          />
        ) : tabAdmin === 'historial' ? (
          <HistorialVentas />
        ) : tabAdmin === 'clientes' ? (
          <ClientesSaldos />
        ) : tabAdmin === 'inventario' ? (
          <AgregarProductoForm />
        ) : (
          <CatalogoDescriptivoManager />
        )}
      </main>

    </div>
  )
}
