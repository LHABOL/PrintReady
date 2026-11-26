# Reporte de funcionalidades y pruebas — MVP

Fecha: 25 de noviembre de 2026 · Navegador de prueba: Chromium (Playwright) · Build: Next.js 15.5 estático

## Funcionalidades implementadas (P0)

| # | Requisito | Estado | Notas |
|---|---|---|---|
| 1 | Página principal completa | ✅ | Hero con demo del proceso a escala, buscador funcional con sinónimos, 6 tarjetas, cómo funciona, beneficios, segmentos, FAQ (con JSON-LD FAQPage), pie |
| 2 | Navegación | ✅ | Menú de herramientas por categoría, menú móvil, selector de idioma que conserva la página |
| 3 | Diseño responsivo | ✅ | Sin scroll horizontal a 375 px; en móvil: controles → vista previa → descarga |
| 4 | Sistema de componentes | ✅ | `src/components/ui` + tokens de diseño |
| 5 | Redimensionador | ✅ | cm/mm/in/px, bloqueo de proporciones, 4 modos, DPI con presets y personalizado, recorte arrastrable, fondo/transparencia, medidas frecuentes |
| 6 | Hojas de etiquetas | ✅ | Varios diseños con cantidades, 8 papeles + personalizado, orientación auto, márgenes, separaciones, sangrado, rotación, marcas de corte, área segura, paginación, estadísticas, configuraciones guardadas |
| 7 | Eliminador de bordes | ✅ | Auto/blanco/transparente/color, tolerancia, lados, ajuste manual, deshacer, restablecer, restaurar proporción, envío a otras herramientas |
| 8 | Calculadora de resolución | ✅ | Sin carga obligatoria (opcional leer medidas de una imagen), escenarios orientativos, fórmulas |
| 9 | Exportación de imágenes | ✅ | PNG (pHYs), JPG (JFIF), WEBP |
| 10 | PDF con dimensiones físicas | ✅ | Redimensionar, etiquetas, Imagen→PDF multipágina |
| 11 | Validación de archivos | ✅ | Por firma de bytes; vacíos, dañados, no compatibles, demasiado grandes |
| 12 | Errores y advertencias | ✅ | Por campo y contextuales, con cómo corregir |
| 13 | Procesamiento local | ✅ | Sin peticiones de red con archivos; CSP `connect-src 'self'` |
| 14 | Vista previa interactiva | ✅ | Reglas en la unidad elegida, zoom, comparación con original, descripción textual |
| 15 | SEO inicial | ✅ | 26 URLs descriptivas ES/EN, títulos/descripciones únicos, canonical, hreflang + x-default, sitemap con alternates, robots, Open Graph + imagen, JSON-LD (WebApplication, BreadcrumbList, FAQPage), 404 |

P1 adelantados: página de precios conceptual (claramente sin pagos), i18n completa ES/EN, configuraciones guardadas localmente, centro de ayuda, traspaso entre herramientas sin volver a subir, fachada de analítica respetuosa con la privacidad (desactivada).

## Pruebas unitarias — `npm test` (47/47 ✅)

- **Conversiones (§28):** 4×7 cm → 472×827 px; 6×8.9 cm → 709×1051 px; 6×12 cm → 709×1417 px a 300 DPI; pulgadas, mm, puntos PDF (A4 = 595.276 × 841.890 pt); parseo de “8,9” y “8.9”.
- **Distribución (§12):** 6×8.9 cm en A4, márgenes 0.5 cm, separación 0.3 cm → 3 columnas × 3 filas = 9/hoja; 30 etiquetas → 4 hojas, 3 en la última; ajuste exacto sin pérdida por coma flotante; etiqueta demasiado grande; márgenes mayores que la hoja; valores inválidos; rotación elige la mejor orientación; sangrado; marcas de corte fuera de los diseños y dentro de la hoja.
- **Recorte:** bordes blancos con blanco interior conservado; transparentes; semitransparencias como contenido; marco decorativo conservado; lados desactivados; tolerancia; modo automático; imagen vacía.
- **Metadatos:** detección de formato por bytes (SVG renombrado rechazado), CRC32, escritura/lectura de pHYs y JFIF idempotente.
- **Geometría:** contain/pad/cover/stretch; composición de PDF (orientación automática, cuadrícula, desbordamiento, recorte cover).

## Pruebas E2E — `npm run e2e` (55/55 ✅, también con la CSP de producción)

Las imágenes se generan en el navegador y los archivos descargados se verifican de forma independiente (cabecera PNG, chunk pHYs, `pdf-lib` para páginas y operadores de dibujo).

- Buscador: resultados reales para “quitar bordes” e “imprimir etiquetas”; mensaje honesto sin coincidencias.
- Redimensionar: PNG de **709 × 1051 px con 300 DPI** declarados; PDF de **170.079 × 252.283 pt** (6 × 8.9 cm exactos); casos 4×7 y 6×12; aviso de deformación; aviso de baja resolución; mensaje de éxito solo tras la descarga real.
- Errores: SVG renombrado a .png, archivo vacío, PNG truncado.
- Etiquetas: estadísticas **9 / 4 / 3**; PDF de **4 páginas A4** con **9, 9, 9, 3** imágenes, cada una de **6 × 8.9 cm** exactos, todas dentro de los márgenes de 5 mm; error claro y descarga deshabilitada con etiqueta imposible; con sangrado de 2 mm cada imagen mide 6.4 × 9.3 cm; 16 marcas de corte que no cruzan ningún diseño.
- Bordes: detección 40/50/40/50 px con hueco blanco interior conservado → 300 × 220 px; restaurar proporción → 300 × 225 (4:3); deshacer; bordes transparentes con semitransparencia; traspaso a etiquetas sin volver a subir.
- Calculadora: 3000 px sobre 25.4 cm = 300 DPI; tamaño máximo 25.40 × 16.93 cm; aviso de ampliación del 100 %.
- Imagen→PDF: 5 imágenes en cuadrícula 2×2 → 2 páginas; JPEG original incrustado byte a byte (sin recompresión).
- Responsivo: sin scroll horizontal a 375 px en 5 vistas, incluida la mesa de trabajo de etiquetas.
- Accesibilidad: **0 violaciones axe-core** (WCAG 2.0/2.1/2.2 A y AA) en 6 páginas; el primer Tab enfoca “Saltar al contenido”.
- Sin errores de JavaScript en ninguna página.

## No verificado

Safari/iOS y Firefox reales, lectores de pantalla (manual), Core Web Vitals de campo, impresiones físicas medidas. Ver `LIMITACIONES_Y_ROADMAP.md`.
