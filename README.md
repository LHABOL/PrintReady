# PrintReady — MVP

> Todo lo que necesitas antes de imprimir. · *From digital to print.*

Plataforma web para preparar imágenes para impresión física: medidas exactas, hojas de etiquetas, eliminación de bordes, cálculo de resolución y PDF en tamaño real. **Todo el procesamiento ocurre en el navegador**: los archivos no se suben a ningún servidor.

## Herramientas incluidas (operativas)

| Herramienta | ES | EN |
|---|---|---|
| Redimensionar imagen para impresión | `/es/cambiar-tamano-imagen` | `/en/resize-image-in-cm` |
| Generador de hojas de etiquetas | `/es/crear-hoja-etiquetas` | `/en/sticker-sheet-maker` |
| Eliminador de bordes | `/es/quitar-bordes-imagen` | `/en/remove-image-borders` |
| Calculadora de resolución | `/es/calcular-resolucion-impresion` | `/en/print-resolution-calculator` |
| Imagen a PDF de impresión | `/es/imagen-a-pdf-impresion` | `/en/image-to-print-pdf` |

Además: página principal, índice de herramientas, precios (conceptual, sin pagos), centro de ayuda, aviso de privacidad, términos, cookies y accesibilidad (borradores), `sitemap.xml`, `robots.txt`.

## Requisitos

- Node.js 20 o superior (probado con 22)
- npm

## Instalación y ejecución

```bash
npm install
```

```bash
npm run dev        # desarrollo en http://localhost:3000
```

```bash
npm run build      # genera el sitio estático en ./out
```

```bash
npm start          # sirve ./out en http://localhost:3000
```

Variable opcional: `NEXT_PUBLIC_SITE_URL` (dominio para URLs canónicas, hreflang y sitemap; por defecto `https://printready.example`).

## Pruebas

```bash
npm test           # 47 pruebas unitarias (conversiones, distribución, recorte, metadatos, PDF)
```

```bash
npm run build && npm start   # en otra terminal:
npm run e2e                  # 55 comprobaciones en navegador real (Playwright + axe-core)
```

`npm run e2e` necesita Playwright con Chromium disponible (`require('playwright')`). Resultados en `test-results.json`.

## Despliegue

Es un sitio 100 % estático (`./out`). Funciona en Cloudflare Pages, Netlify (usa `public/_headers`) o Vercel (usa `vercel.json`), ambos con cabeceras de seguridad y CSP sin orígenes externos.

## Documentación

- [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md) — arquitectura, decisiones técnicas y sistema de diseño
- [`docs/REPORTE.md`](docs/REPORTE.md) — funcionalidades implementadas y reporte de pruebas
- [`docs/LIMITACIONES_Y_ROADMAP.md`](docs/LIMITACIONES_Y_ROADMAP.md) — limitaciones conocidas y hoja de ruta
