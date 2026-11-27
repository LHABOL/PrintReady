# Limitaciones conocidas y hoja de ruta

## Limitaciones conocidas

- **Metadatos de resolución:** PNG (pHYs) y JPEG (JFIF) se escriben correctamente, pero algunos programas los ignoran. WEBP no tiene un campo estándar y no se escribe. Se recomienda PDF para un tamaño físico fiable (se indica en la interfaz).
- **Lectura de DPI de origen:** solo de PNG pHYs y JPEG JFIF. No se lee la resolución EXIF.
- **Exportar WEBP** depende del navegador (Safari antiguo no lo genera); en ese caso se muestra un error claro.
- **Remuestreo:** usa el escalado de Canvas (`imageSmoothingQuality: 'high'` con reducción por pasos). No es Lanczos. Ampliar no añade detalle real (se advierte).
- **Color:** solo RGB/sRGB. Sin perfiles ICC, CMYK, PDF/X ni tintas directas. Los perfiles de color incrustados pueden no preservarse al rasterizar.
- **Distribución de etiquetas:** un único tamaño de etiqueta por documento (varios diseños sí). Sin empaquetado 2D de tamaños mixtos. Máximo 2000 etiquetas por PDF.
- **Recorte de etiquetas en modo “Llenar”** se centra; no hay selección de foco por diseño.
- **Eliminador de bordes:** recorte rectangular; no elimina fondos (no es un removedor de fondo).
- **Memoria:** límites de 60 MB por archivo, 100 MP de entrada y 64 MP de lienzo (16.7 MP en iOS). Imágenes enormes pueden ser lentas en móviles de gama baja.
- **No se probó** en Safari/iOS ni Firefox reales (solo Chromium vía Playwright). Debe verificarse antes del lanzamiento.
- **Impresión física:** la precisión depende de la impresora y su configuración; no se ha medido con impresiones reales.
- **Accesibilidad:** sin violaciones axe WCAG A/AA en las páginas probadas y navegación por teclado verificada, pero no hay auditoría manual con lectores de pantalla. No se declara cumplimiento certificado.
- **Rendimiento:** no se midieron Core Web Vitals reales en campo; el JS inicial es ~103 kB compartido + ~30 kB por página.
- **Sin conexión:** solo funcionan offline las herramientas abiertas antes con conexión en ese dispositivo.
- **Legales:** borradores; requieren revisión profesional.
- **CSP** requiere `'unsafe-inline'` en scripts por el arranque de Next.js en exportación estática (mejorable con nonces si se usa servidor).

## Hoja de ruta

### P1 (siguiente)
- Pruebas en Safari iOS, Firefox, Edge y dispositivos reales; impresión de prueba medida.
- Selección de foco de recorte por diseño en hojas de etiquetas; arrastrar para reordenar.
- Procesamiento múltiple básico en Redimensionar (misma configuración a varias imágenes, ZIP).
- Lectura de DPI EXIF; exportación TIFF opcional.
- Medición de Core Web Vitals (RUM sin cookies) y analítica autorizada con consentimiento.
- Mover diccionarios a carga por idioma para reducir JS.
- Revisión legal; canal de contacto.

### P2 (evolución comercial)
- Cuentas (Supabase Auth / Auth.js), configuraciones y plantillas sincronizadas.
- Pagos (Stripe) y planes Pro/Business; precios configurables y multimoneda.
- Distribución optimizada con tamaños mixtos (empaquetado 2D con rotación).
- Generación de variantes de etiquetas desde plantillas y Excel/CSV; códigos QR y de barras.
- Procesamiento masivo avanzado (Workers dedicados u OffscreenCanvas).
- Verificación de PDF para imprenta; posteriormente gestión de color (ICC/CMYK) con bibliotecas validadas.
- Espacios publicitarios no intrusivos (sin CLS), solo con configuración autorizada.
- API e integraciones.
