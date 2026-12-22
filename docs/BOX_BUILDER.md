# Constructor y carrito · Fase 03

## Decisiones de interacción

La captura inicial de 390 px mostraba el modelo, la capacidad y el precio como texto. Faltaban una acción explícita por caja, un indicador de avance y una forma de comprobar el contenido sin perder el punto de edición.

- Desde «Arma tu caja» se abre /crear?modo=caja. Los modelos proceden del catálogo disponible. Cada opción muestra la foto real cuando existe o un icono neutro, variante, medidas registradas, capacidad, límite opcional, precio y acción. Un enlace /crear?caja=ID abre el modelo si sigue disponible.
- «Llena tu caja» combina búsqueda, categorías, cantidades y motivo de cada restricción. El total contempla todo el carrito. La capacidad y los artículos del modelo actual se muestran aparte. Los productos repetidos en varias cajas o como artículos individuales comparten existencias y descuentos.
- La dedicatoria opcional solo aparece en cajas habilitadas. No se ofrecen destinatario, ocasión ni otras opciones sin configuración comercial. La revisión muestra una composición referencial con los artículos y permite modificar el contenido. La caja permanece editable en el carrito.
- /crear?modo=carrito abre el carrito aunque esté vacío. /crear sin parámetros recupera la selección de la pestaña. Se permite quitar artículos y editar cantidades incluso si cambió la disponibilidad. La compra individual no exige elegir una caja.
- Escritorio mantiene el resumen lateral. En móvil, el total y la acción permanecen abajo con margen de seguridad. «Ver resumen» abre un diálogo nativo con el detalle y controles de eliminación. Escape devuelve el foco al disparador. En pantallas muy bajas se evita la barra fija. No se requiere arrastrar ni reconocer colores.

## Límites

La selección y la dedicatoria se guardan en sessionStorage de la pestaña. El formulario de contacto se mantiene solo en memoria. Cambiar la selección genera una clave de intento nueva. Reintentar sin editarla mantiene la misma clave. La reserva depende de la validación SQL descrita en DATABASE.md. La simulación de navegador en tests/browser.mjs usa datos sintéticos y llamadas interceptadas. No verifica disponibilidad ni pagos reales.
