# React + TypeScript + Vite

## Cómo correrlo (solo pnpm)

Este proyecto usa únicamente **pnpm 11.10.0** (fijado en `package.json`; otro gestor de paquetes falla al instalar a propósito).

```sh
pnpm install --frozen-lockfile   # dependencias exactas del pnpm-lock.yaml
pnpm dev                         # servidor de desarrollo en http://localhost:5173
pnpm build                       # tsc + vite build
pnpm lint                        # oxlint
```

Una vez instalado, los scripts se ejecutan siempre con `pnpm <script>`.

## Aviso de la demo para el jurado

`src/components/ui/AvisoDemoJurado.tsx` muestra una ventana (en cada carga o recarga, no se recuerda) y una franja fija con el texto "Demo para el jurado...". Solo aparece cuando `location.hostname` es `rosas-eternas-staging.onrender.com` (`esDemoJurado()` en `src/lib/env.ts`); en producción no pinta nada. En `pnpm dev` se puede forzar con `?demo=1`. Está montado en la tienda (`App.tsx`) y en `/equipo` (`src/equipo.tsx`). Los precios en centavos del staging salen de `DataBase/sql/2026-12-13_demo_staging_centavos.sql`; el tope de cobro de staging es `PEY_MAX_AMOUNT=5.00`.

## Imágenes y la carpeta `public/`

Las fotos de los productos **no** viven en el repositorio: su URL pública de R2 llega por la API (`image_url`, de la columna `imageurl` de la base). En `public/` solo quedan:

- `favicon.svg`, `manifest.webmanifest` e `icons/` (PWA).
- `ramo/` (12 PNG: `06|12|24|50` x `papel|rosas|mono`). Son las **máscaras del teñido** de las capas del Taller (`BouquetCanvas`): CSS (`mask-image`) exige mismo origen o CORS y el bucket de R2 no envía cabeceras CORS. También son el respaldo si una capa de R2 no carga. Son idénticas byte a byte a las de R2.

**Se podrá quitar `public/ramo/`** cuando el bucket tenga una regla CORS para el dominio de la app (`Access-Control-Allow-Origin`) y `capaLocal()` de `src/lib/imagenes.ts` apunte a la URL de R2 con `crossOrigin`. Las imágenes de extras del Taller (`extra-perlas`, `extra-mariposas`, `extra-led`) ya no se referencian: los extras se dibujan en SVG (`ExtrasOverlaySvg`), así que no hace falta subirlas.

El precache del service worker (`vite.config.ts`) solo incluye `js, css, html, svg`, el manifest y `icons/*.png`; las fotos y las máscaras se guardan al usarse (caché en ejecución con tope de entradas), nunca en el precache.

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `oxlint-tsgolint` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.
