import type { Producto } from '../types/models'

/**
 * Los 9 arreglos de la base de ejemplo (DataBase/seed_data.sql) con las fotos reales de R2
 * (CloudFlareR2/Prueba/imagenes_r2.csv). Solo se usan con VITE_USE_MOCKS=true.
 * El desglose (sin IVA, IVA y final) imita lo que devuelve GET /api/products.
 */
const R2 = 'https://pub-ea21f8c5aabf4d3fadc2ae764e7a3c06.r2.dev/products'
const FECHA = '2026-11-20T16:00:00Z'

type Semilla = {
  sku: string
  nombre: string
  descripcion: string
  color: string
  piezas: number
  stock: number
  foto: string
  neto: string
  iva: string
  final: string
  temporada: boolean
  ocasion: string
  coleccion: string
}

const SEMILLAS: Semilla[] = [
  { sku: 'DE-001', nombre: 'Ramo Noche y Pasión', descripcion: 'Un contraste audaz y lleno de fuerza entre rosas negras y fucsia con centros brillantes, acompañado de una mariposa holográfica y envoltura estampada.', color: 'Negro y fucsia', piezas: 13, stock: 3, foto: '8abf6486-1251-4062-bc0d-b48373279cbc', neto: '330.17', iva: '52.83', final: '383.00', temporada: true, ocasion: 'san-valentin', coleccion: 'gigantes' },
  { sku: 'DE-002', nombre: 'Ramo Bosque Encantado', descripcion: 'Elegancia natural y misterio en tonos verde botella con centros de cristal y una mariposa azul metálico, en papel coreano translúcido.', color: 'Verde botella', piezas: 12, stock: 4, foto: '1d715ab8-2122-48e6-bbc2-33f1ca54ee54', neto: '300.00', iva: '48.00', final: '348.00', temporada: false, ocasion: 'cumpleanos', coleccion: 'coreanos' },
  { sku: 'DE-003', nombre: 'Ramo Lavanda Silvestre', descripcion: 'Delicadeza y romance eterno en rosas lila pastel con centros brillantes, una mariposa tornasol y papel oscuro texturizado.', color: 'Lila pastel', piezas: 12, stock: 5, foto: '480699fb-3b09-4242-a4ec-feb8813f15b7', neto: '300.00', iva: '48.00', final: '348.00', temporada: false, ocasion: 'aniversarios', coleccion: 'clasicos' },
  { sku: 'DE-004', nombre: 'Ramo Océano de Ensueño', descripcion: 'Degradado de azul rey y azul cielo con mariposas plateadas y envoltura oscura translúcida. Incluye luces LED.', color: 'Azul rey y azul cielo', piezas: 18, stock: 2, foto: '283ebda1-cf7d-42a3-b09a-05b3fb0eb711', neto: '400.00', iva: '64.00', final: '464.00', temporada: false, ocasion: 'aniversarios', coleccion: 'gigantes' },
  { sku: 'DE-005', nombre: 'Ramo Dulce Cereza', descripcion: 'Rosas rojo intenso y rosa chicle con centros brillantes, mariposas doradas y envoltura rosa translúcida.', color: 'Rojo intenso y rosa chicle', piezas: 24, stock: 3, foto: 'a9280bdc-6bfe-42c9-9296-f42a4bd2b822', neto: '600.00', iva: '96.00', final: '696.00', temporada: true, ocasion: 'san-valentin', coleccion: 'gigantes' },
  { sku: 'DE-006', nombre: 'Ramo Café Toffee', descripcion: 'Estilo aesthetic en rosas café claro con dos mariposas holográficas y papel coreano con corazones negros.', color: 'Café claro', piezas: 12, stock: 6, foto: '5a6d22bc-d597-46df-8cd9-ec90d7756d50', neto: '300.00', iva: '48.00', final: '348.00', temporada: false, ocasion: 'cumpleanos', coleccion: 'coreanos' },
  { sku: 'DE-007', nombre: 'Ramo Atardecer Rosa', descripcion: 'Tonos rosa coral y fucsia satinado con centros de cristal, mariposas tornasol y envoltura blanca con franjas.', color: 'Rosa coral y fucsia', piezas: 24, stock: 0, foto: '9984c176-95da-444d-b0ad-decd400ad4e0', neto: '600.00', iva: '96.00', final: '696.00', temporada: false, ocasion: 'cumpleanos', coleccion: 'gigantes' },
  { sku: 'DE-008', nombre: 'Ramo Sol de Oro', descripcion: 'Rosas amarillo dorado satinado, una mariposa roja con brillos y envoltura roja intensa.', color: 'Amarillo dorado', piezas: 12, stock: 4, foto: '17831b9e-93d0-4fc8-b406-4eef435c6698', neto: '300.00', iva: '48.00', final: '348.00', temporada: false, ocasion: 'cumpleanos', coleccion: 'clasicos' },
  { sku: 'DE-009', nombre: 'Ramo Destello Amaranto', descripcion: 'Rosas amarillo neón satinado con centros de cristal y dos mariposas color vino, en papel coreano translúcido.', color: 'Amarillo neón', piezas: 12, stock: 8, foto: '413b9dbb-32f3-4191-a17c-739e6f520daf', neto: '300.00', iva: '48.00', final: '348.00', temporada: true, ocasion: 'navidad', coleccion: 'coreanos' },
]

export const PRODUCTOS_MOCK: Producto[] = SEMILLAS.map((s, i) => ({
  id: String(i + 1),
  sku: s.sku,
  nombre: s.nombre,
  descripcion: s.descripcion,
  tipo: 'arreglo',
  categoria: 'Ramos',
  ocasion: s.ocasion,
  coleccion: s.coleccion,
  color: s.color,
  piezas: s.piezas,
  stock: s.stock,
  badge: s.stock === 0 ? 'Agotado' : undefined,
  image_url: `${R2}/${s.foto}.webp`,
  estado: s.stock === 0 ? 'agotado' : 'activo',
  precioUnitario: Number(s.final),
  montoAnticipo: Number((Number(s.final) / 2).toFixed(2)),
  tasaIva: 0.16,
  ivaIncluido: true,
  creadoEn: FECHA,
  actualizadoEn: FECHA,
  esTemporada: s.temporada,
  precioSinIva: s.neto,
  ivaMonto: s.iva,
  precioFinal: s.final,
}))
