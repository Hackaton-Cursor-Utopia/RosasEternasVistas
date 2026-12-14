import type { DashboardMetricas, PedidoOperativo } from '../types/models'

export const METRICAS_MOCK: DashboardMetricas = {
  ventasMes: 0,
  ventasMesDelta: '0 pedidos',
  ramosTaller: 0,
  porCobrar: 0,
  anticiposAbiertos: 0,
  enviosHoy: 0,
  demanda: [],
  mesasActivas: 0,
  mesasTotales: 4,
}

/**
 * Pedidos de ejemplo del libro (solo con VITE_USE_MOCKS=true). Los folios coinciden con las
 * ventas de `semilla.mock.ts`, así que el saldo y el estado de cada uno cuadran con el historial.
 */
export const PEDIDOS_MOCK: PedidoOperativo[] = [
  {
    id: '9002',
    folio: '#DE-DEMO-9002',
    clienteNombre: 'Laura Pérez',
    clienteTelefono: '5512345678',
    descripcion: 'Ramo Noche y Pasión',
    entregaEtiqueta: 'Recoger en Local Dulce Eternidad (UPIICSA)',
    hora: 'Hoy',
    estados: ['taller'],
    badge: 'En taller',
    badgeTone: 'taller',
    total: 383,
    montoCobrado: 114.9,
    saldoPendiente: 268.1,
    nota: 'Anticipo del 30 %. Entrega con papel negro.',
  },
  {
    id: '9003',
    folio: '#DE-DEMO-9003',
    clienteNombre: 'Cliente de mostrador',
    clienteTelefono: '',
    descripcion: 'Ramo por encargo (venta express)',
    entregaEtiqueta: 'Recoger en Local Dulce Eternidad (UPIICSA)',
    hora: 'Hoy',
    estados: ['taller'],
    badge: 'Listo para entregar',
    badgeTone: 'listo',
    total: 450,
    montoCobrado: 450,
    saldoPendiente: 0,
    nota: '',
  },
  {
    id: '9006',
    folio: '#DE-DEMO-9006',
    clienteNombre: 'Carlos Hernández',
    clienteTelefono: '5543218765',
    descripcion: 'Ramo Océano de Ensueño',
    entregaEtiqueta: 'Envío a Av. Universidad 1200, Del Valle',
    hora: 'Ayer',
    estados: ['envio'],
    badge: 'En ruta',
    badgeTone: 'pendiente',
    total: 464,
    montoCobrado: 232,
    saldoPendiente: 232,
    nota: 'Cobrar el saldo al entregar.',
  },
]
