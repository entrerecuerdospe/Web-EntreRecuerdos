# Movimiento · Base de fase 03

## Ajustes editoriales · Fase 04

Las fotografías administradas de categoría tienen un acercamiento corto al hover y la flecha acompaña la acción. No hay movimiento automático ni movimiento ligado al scroll. Los enlaces conservan su foco visible y el sistema global anula transiciones con `prefers-reduced-motion`. Las tres filas de guía no dependen de animación para explicar orden o estado.

El objetivo es reconocer una selección y mantener la orientación durante la compra.

- --ease define 180 ms con salida suave para color, bordes, flechas y estados de acción. Las fotos de catálogo admiten un acercamiento de 1.035 durante 360 ms dentro del marco reservado.
- Los pasos del constructor cambian el foco hacia el título. El resumen móvil se abre por acción directa. El total y las restricciones deben actualizarse de inmediato.
- El historial muestra únicamente eventos persistidos. No animar una confirmación antes de la respuesta del servidor. Las transiciones de interfaz se anulan con prefers-reduced-motion. Verificar también los cambios de foco y la impresión.

## Experimentos posteriores

Evaluar fundido de galería o transición compartida entre tarjeta y ficha conservando el foco. Ensayar FLIP al cambiar cantidades y al reordenar líneas solo si evita saltos. Considerar un resorte corto al abrir el resumen. Dejar fuera de pago y formularios los efectos magnéticos, el paralaje y los desplazamientos automáticos. No añadir nuevas bibliotecas sin medir el coste.
