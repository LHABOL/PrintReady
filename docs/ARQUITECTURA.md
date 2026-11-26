# Arquitectura y decisiones técnicas

## Pila

| Capa | Elección | Motivo |
|---|---|---|
| Framework | Next.js 15 (App Router) con `output: 'export'` | HTML prerenderizado por ruta (SEO) sin servidor; costo de infraestructura ≈ 0 |
| Lenguaje | TypeScript estricto | |
| Estilos | Tailwind CSS 4 con tokens en `@theme` | |
| Iconos | lucide-react (ISC) | |
| Tipografía | Inter Variable autoalojada (`@fontsource-variable/inter`) | Sin peticiones a Google Fonts → privacidad y CSP estricta |
| PDF | pdf-lib (MIT), cargado bajo demanda | Solo se descarga al generar un PDF |
| Imagen | Canvas API, `createImageBitmap`, Web Worker | Procesamiento local |
| Pruebas | Vitest (unitarias), Playwright + axe-core (E2E) | |

**Decisión importante:** no hay backend. Todas las herramientas del MVP funcionan sin servidor, lo que cumple la prioridad de procesamiento local, elimina costos de procesamiento y simplifica la privacidad. Cuentas, pagos y procesamiento masivo pesado (P2) requerirán backend (ver roadmap).

## Estructura

```
app/
  (root)/            "/" → selector de idioma (redirige según navigator.language, funciona sin JS)
  [locale]/          layout raíz por idioma (<html lang>), home, 404
  [locale]/[slug]/   todas las páginas; el slug se traduce a un PageId (src/i18n/routes.ts)
  sitemap.ts, robots.ts
src/
  lib/               lógica pura y de navegador, sin UI
    units.ts         conversiones mm/cm/in/px/pt, parseo decimal "," o "."
    layout.ts        cuadrícula de etiquetas, estadísticas, marcas de corte, paginación
    trim.ts          detección de bordes  (+ trim.worker.ts)
    resize.ts        geometría de ajuste (contain/pad/cover/stretch)
    pdfLayout.ts     composición de páginas para Imagen→PDF
    metadata.ts      detección de formato por bytes, pHYs (PNG), JFIF (JPEG), CRC32
    image.ts         carga/validación, límites de memoria, codificación, descarga
    pdf.ts           generación PDF con tamaño físico exacto
    quality.ts       bandas orientativas de calidad y presets DPI
    analytics.ts     fachada de eventos (desactivada; lista blanca de propiedades)
    prefs.ts         preferencias en localStorage + traspaso entre herramientas en memoria
    seo.tsx          metadatos, canonical, hreflang, Open Graph, JSON-LD
  i18n/              es.ts (fuente del tipo Dict), en.ts, rutas y slugs por idioma
  components/ui/     sistema de componentes (botones, campos, selectores, alertas, dropzone, vista previa con reglas)
  components/site/   cabecera, pie, buscador, tarjetas, demo del hero
  components/tools/  una herramienta por archivo, cargada como chunk independiente
  components/pages/  páginas compuestas
tests/               pruebas unitarias
scripts/e2e.mjs      pruebas de extremo a extremo
```

## Fórmulas

- `px = mm ÷ 25.4 × DPI` (cm ÷ 2.54 × DPI; in × DPI)
- `mm = px ÷ DPI × 25.4`
- `pt = mm ÷ 25.4 × 72` (puntos PDF; nunca se confunden con píxeles)
- Redondeo a píxeles enteros con `Math.round` solo al rasterizar; si cambia el tamaño físico efectivo se informa al usuario.

## Decisiones con consecuencias

1. **PDF conserva los píxeles originales.** En Redimensionar y en Imagen→PDF el PDF incrusta la imagen original (o el recorte a resolución nativa) y la escala físicamente; no se remuestrea. Si el original es JPEG/PNG sin recorte, se incrustan sus bytes tal cual (sin recompresión; verificado en E2E).
2. **Hojas de etiquetas: cada diseño se rasteriza una vez** al tamaño de la etiqueta (con sangrado) a `min(DPI objetivo, DPI reales del archivo)` — nunca se amplía artificialmente — y se reutiliza como un único XObject en todas las posiciones. PNG si hay transparencia, JPEG 95 % si no.
3. **Marcas de corte solo en el margen exterior**, alineadas con cada línea de corte. Garantiza que nunca invaden diseños vecinos (probado). Si el margen es pequeño se acortan/omiten y se avisa.
4. **Distribución determinista** (cuadrícula uniforme, opción de girar 90° si caben más, orientación automática). No se afirma optimalidad.
5. **Eliminador de bordes por escaneo de líneas completas** desde cada lado: se detiene en la primera fila/columna con contenido, por lo que el blanco interior y los marcos decorativos se conservan. Corre en un Web Worker (los píxeles se transfieren una vez).
6. **Validación por contenido** (firma de bytes), no por extensión. Límites: 60 MB, 100 MP de entrada, 64 MP de lienzo (16.7 MP en iOS).
7. **Idioma y unidad son independientes.** Valores iniciales por idioma (es → cm/A4, en → in/Letter), recordados en localStorage.
8. **“Oficio”** se define como 216 × 340 mm (México) con aviso de verificar; el usuario puede usar tamaño personalizado.
9. **No hay “Iniciar sesión”.** El brief pedía el botón, pero también prohíbe simular cuentas; se omitió hasta que exista autenticación real. “Ver Premium” lleva a la página de precios conceptual.
10. **Publicidad:** no se reservaron huecos visibles para no provocar CLS ni mostrar marcadores vacíos; las ubicaciones previstas son bajo los resultados y en páginas educativas.

## Sistema de diseño

Tokens en `src/styles/globals.css`. Ajustes a la paleta del brief por contraste (WCAG AA):

| Uso | Brief | Implementado | Contraste sobre blanco |
|---|---|---|---|
| Primario | #176B57 | #176B57 | 6.41:1 |
| Texto secundario | #64748B | #64748B | 4.76:1 |
| Advertencia (texto) | #B86B12 | **#9A5A0F** | 5.46:1 (el original: 4.08) |
| Error (texto) | #DC3545 | **#C82333** | 5.61:1 |
| Éxito (texto) | #16865A | **#13764E** | 5.63:1 |
| Borde de controles | #E2E8F0 | **#8A929E** | 3.14:1 (requisito 3:1 para componentes) |

`#E2E8F0` se mantiene para separadores decorativos.
