# Decisiones de producto · Fase 03

## Dirección artística · Fase 04

1. Se conserva la acuarela editorial existente y la marca original; no se reemplaza por fotos generadas ni por una identidad nueva.
2. Las categorías muestran solo su imagen administrada. Al no haber catálogo ni categorías activos en la base consultada, no se agregan productos de demostración para llenar el espacio.
3. La navegación de categorías adopta anchos alternos y el proceso de compra se dispone como lista editorial. La jerarquía y el CTA siguen siendo convenciones comerciales claras.
4. Referencias observadas: [Papier](https://www.papier.com/stationery/) organiza la exploración por familias y razones de uso; [Capella Box](https://capellabox.com/) conecta selección con armado de regalo; [Fracy Detalles](https://fracydetalles.com/) prioriza un catálogo legible y el acceso a compra. Se toma la relación entre descubrimiento, producto y acción, sin copiar sus copy, claims, fotografías ni términos.

1. UI/UX Pro Max orientó la jerarquía comercial, los estados de foco, las imágenes en Next.js y las pruebas táctiles. Las consultas de sistema sugirieron un escaparate comercial y una variante de vidrio. Se conservó la jerarquía del primero y se descartaron vidrio, naranja de urgencia y sustitución de tipografías por incompatibilidad con la marca.
2. Sin fotos comerciales disponibles, se utilizan acuarelas en portada y guía. La ilustración vectorial anterior permanece en el proyecto para las páginas de error. La inspección de los seis commits locales no acreditó un catálogo o un diseño anterior más completo.
3. Se mantienen las categorías dinámicas. El menú usa categorías raíz y el filtro incluye subcategorías. Los nombres de las 16 líneas iniciales pertenecen al alcance comercial documentado en la auditoría. Ningún nombre, precio o inventario de ejemplo se publica automáticamente.
4. Una ficha corresponde a una variante con su propio stock. Sin identificador compartido de producto, agrupar por parecido del nombre puede confundir precios o existencias. Mostrar el nombre exacto de cada variante, permitir búsqueda y recomendar fichas de la misma categoría.
5. El carrito y el constructor comparten el borrador de la pestaña y la función de estimación. El servidor sigue determinando importes y reservas. Las vistas de caja y de carrito se distinguen por modo en /crear. El sitemap enlaza el catálogo y excluye el checkout marcado noindex.
6. La cuenta de esta fase es el área de pedidos de invitado. No hay autenticación de comprador ni endpoint de lectura de capturas para el comprador. El flujo conserva la consulta individual autorizada, los datos de contacto del pedido, el historial de la sesión y el cierre de acceso. No almacenar perfiles en el dispositivo para suplir una cuenta de servidor.
7. El modo de venta cerrado muestra alternativas de contacto. El chat pasó al pie para no tapar cantidades, formularios o acciones inferiores. No se tocaron permisos, tablas, configuración de cobro ni el despliegue. La integración externa de fase 02 sigue pendiente.

## Fase 05

Se conserva la escala original. El recorte se reprodujo con la máscara final incluso en reposo. Un aumento de interlínea por sí solo seguiría dependiendo de las métricas de cada fuente. Por ello se retiró la máscara del texto. Las altas de productos y la escritura de dedicatorias no deben pasar por startTransition porque una segunda interacción puede leer la selección anterior.
