import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const __dirname = fileURLToPath(new URL('.', import.meta.url))

const equipoRewritePlugin = (): Plugin => ({
  name: 'equipo-rewrite',
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      if (req.url === '/equipo' || req.url?.startsWith('/equipo?')) {
        req.url = '/equipo.html'
      }
      next()
    })
  },
  configurePreviewServer(server) {
    server.middlewares.use((req, _res, next) => {
      if (req.url === '/equipo' || req.url?.startsWith('/equipo?')) {
        req.url = '/equipo.html'
      }
      next()
    })
  },
})

/*
 * Las funciones `urlPattern` de abajo se copian tal cual al service worker (sw.js): deben ser
 * autosuficientes, sin variables ni funciones de este archivo.
 */

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    equipoRewritePlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      // El service worker lo registra solo la tienda (src/main.tsx), no el panel /equipo.
      injectRegister: false,
      // El manifest es un archivo propio en public/ y solo lo enlaza index.html.
      manifest: false,
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg}', 'manifest.webmanifest', 'icons/*.png'],
        // El panel del equipo es otra entrada: no se precarga ni se sirve como "página sin conexión".
        globIgnores: ['equipo.html', 'assets/equipo-*.js'],
        cleanupOutdatedCaches: true,
        navigateFallback: '/index.html',
        // /api y el panel nunca reciben el index.html de la tienda.
        // Workbox compara contra pathname + search: cubrir también /equipo?x y /equipo.html.
        navigateFallbackDenylist: [/^\/api(?:[/?]|$)/, /^\/equipo(?:[/?.]|$)/],
        runtimeCaching: [
          {
            // Lo único de /api/ que se guarda para verlo sin conexión es el catálogo público, y solo
            // la petición anónima (sin cookies, `credentials: 'omit'`) para no mezclar datos de una
            // sesión del panel. Cobros, ventas, pedidos, sesión y todo lo demás de /api/ va siempre a la red.
            urlPattern: ({ url, request }) =>
              request.method === 'GET' &&
              request.credentials === 'omit' &&
              ['/api/shop/products', '/api/catalogos', '/api/products'].includes(url.pathname),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'catalogo-publico',
              networkTimeoutSeconds: 5,
              expiration: { maxEntries: 12, maxAgeSeconds: 60 * 60 * 24 * 14 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Fotos de R2 (pub-….r2.dev) y el logo: primero la caché, con tope de entradas.
            urlPattern: ({ url, request }) =>
              request.destination === 'image' &&
              (url.hostname.endsWith('.r2.dev') || url.hostname === 'lh3.googleusercontent.com'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'imagenes-r2',
              expiration: { maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 30, purgeOnQuotaError: true },
              // Las imágenes entre dominios llegan como respuestas opacas (estado 0).
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: ({ request, sameOrigin }) => request.destination === 'image' && sameOrigin,
            handler: 'CacheFirst',
            options: {
              cacheName: 'imagenes-locales',
              expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 30, purgeOnQuotaError: true },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            urlPattern: ({ url }) => url.origin === 'https://fonts.googleapis.com',
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'fuentes-css', expiration: { maxEntries: 6 } },
          },
          {
            urlPattern: ({ url }) => url.origin === 'https://fonts.gstatic.com',
            handler: 'CacheFirst',
            options: {
              cacheName: 'fuentes',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        equipo: resolve(__dirname, 'equipo.html'),
      },
    },
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8080',
        changeOrigin: true,
      },
    },
  },
  preview: {
    host: '127.0.0.1',
    port: 8081,
    strictPort: true,
    allowedHosts: ['.trycloudflare.com'],
  },
})