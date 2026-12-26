# Movimiento · Base de fase 03

## Ajustes editoriales · Fase 04

Las fotografías administradas de categoría tienen un acercamiento corto al hover y la flecha acompaña la acción. No hay reproducción automática, paralaje ni progreso ligado al scroll; los reveals editoriales se activan una vez al entrar en viewport. Los enlaces conservan su foco visible y el sistema global anula transiciones con `prefers-reduced-motion`. Las tres filas de guía no dependen de animación para explicar orden o estado.

El objetivo es reconocer una selección y mantener la orientación durante la compra.

- --ease define 180 ms con salida suave para color, bordes, flechas y estados de acción. Las fotos de catálogo admiten un acercamiento de 1.035 durante 360 ms dentro del marco reservado.
- Los pasos del constructor cambian el foco hacia el título. El resumen móvil se abre por acción directa. El total y las restricciones deben actualizarse de inmediato.
- El historial muestra únicamente eventos persistidos. No animar una confirmación antes de la respuesta del servidor. Las transiciones de interfaz se anulan con prefers-reduced-motion. Verificar también los cambios de foco y la impresión.

## Principios que se mantienen

Las transiciones de ruta y resumen no deben tapar navegación, formularios o mensajes operativos. Las animaciones contextuales no anticipan confirmaciones del servidor y mantienen el foco y la altura del contenido.
## Capa implementada · fase 04 complementaria

- La navegación pública usa `React.ViewTransition` con un crossfade breve del contenido; el encabezado queda estable. La compatibilidad es progresiva: navegadores sin View Transitions mantienen su navegación normal. Las imágenes de productos comparten identidad entre ficha de catálogo y detalle, y las imágenes de cajas enlazan selección y constructor cuando el navegador puede emparejar ambos elementos.
- El hero combina revelado editorial del titular y máscara vertical de su ilustración. Las categorías y colecciones usan stagger discreto al entrar en viewport, sin animar todas las secciones ni alterar su altura reservada.
- El CTA principal usa un desplazamiento magnético de hasta 5 px solo con puntero no táctil. Los controles de caja tienen respuesta de resorte al presionar. En el constructor, las filas de productos usan FLIP mediante Web Animations API cuando la lista refluye; los artículos añadidos aparecen en la composición del resumen, y total/capacidad tienen crossfade asociado a transiciones React.
- El movimiento se desactiva con `prefers-reduced-motion`; las acciones no esperan a que terminen animaciones. No se añadió ninguna dependencia de animación.
- Verificación: `npm test` (17/17), lint, typecheck y `next build --webpack` pasaron. La inspección renderizada con `scripts/look.mjs` quedó bloqueada porque Chromium cerró el pipe CDP; no se pudo comprobar la apariencia en navegador local. El catálogo consultado no tenía artículos/categorías activos, por lo que las transiciones con productos reales requieren revisión cuando el catálogo tenga contenido.

### Refinamiento para fase 06

Revisar el ritmo y el recorte de las máscaras en Safari y Firefox, comprobar el emparejamiento de imágenes compartidas entre rutas con datos comerciales reales y calibrar el FLIP en móviles de gama media. Mantener las transiciones fuera de la aprobación de pago, autenticación y mensajes de estado operativo. Evitar añadir otro motor de animación.
### Recuperacion de contenido visible

Los reveals ya no ocultan contenido esperando a IntersectionObserver. El hero, las categorias y los productos permanecen visibles aun si JavaScript, hidratacion u observadores fallan; la clase observada solo activa una animacion de entrada breve cuando el usuario no reduce el movimiento.

## Fase 05

La animación er-editorial-reveal conserva el desplazamiento y la opacidad durante 620 ms, con relleno backwards. No aplicar clip-path al texto, ni siquiera inset(0). Las máscaras corresponden a la acuarela y las fotos. La cascada se limita a 165 ms. FLIP mide posiciones relativas al selector al filtrar, sin incluir el desplazamiento de página. La fase 06 puede animar el valor mostrado en respuesta a un cambio, manteniendo síncronos los controles. Se reutilizan CSS, IntersectionObserver, Web Animations y React ViewTransition.
