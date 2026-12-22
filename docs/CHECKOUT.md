# Compra, pago y seguimiento · Fase 03

## Del carrito al pedido

El importe se presenta en soles con dos decimales. El servidor valida los céntimos de todas las líneas, las promociones, la disponibilidad y el cargo configurado antes de reservar. Enviar una vez por intención y revisar el historial ante una respuesta perdida. El navegador conserva el borrador de la compra por pestaña. La tienda solicita datos de contacto y condiciona la dirección a la configuración comercial.

## Ticket y pago

- El ticket muestra código, importe y estados de pago y pedido por separado. El QR, el número y el titular proceden de los datos del pedido autorizado. Las nuevas compras usan Yape. El soporte visual de otros métodos queda reservado a pedidos históricos.
- El formulario de pago distingue el código de la operación de la clave privada del ticket. Etiquetas visibles, ayuda asociada, formato de tres dígitos en Yape y validación del tamaño de la captura. La comprobación definitiva se hace en el servidor.
- Un envío aceptado acredita recepción y pasa a revisión. La aprobación solo se muestra al recibirla del servidor. Una corrección mantiene la reserva sin mostrar una fecha de vencimiento obsoleta. El rechazo incluye el motivo cuando se ha registrado. En ambos casos se recuerda evitar un segundo pago.
- Las actualizaciones periódicas se realizan cada diez segundos con la pestaña visible. Se descartan respuestas antiguas cuando se superponen consultas. Un fallo mantiene el último estado, advierte al comprador y bloquea el envío hasta poder actualizar.
- La línea de tiempo presenta solo eventos registrados y diferencias entre eventos sucesivos. Las horas se muestran en Lima. No se generan predicciones, fechas simuladas ni fases de preparación ajenas al pedido.

## Sesión de invitado

En /ticket se puede consultar mediante el navegador de compra o el código con clave privada. El historial requiere una petición explícita, muestra resúmenes del navegador y vuelve a comprobar cada pedido al abrirlo. En un dispositivo compartido, guardar la clave antes de cerrar la sesión. Esa acción elimina el acceso local por cookie y el borrador de esta pestaña. Las claves emitidas siguen vigentes.

Los datos de contacto del pedido y la clave, si está disponible, permanecen plegados y se excluyen de la impresión. WhatsApp inicia una consulta general sin adjuntar código, importe, dirección, credenciales o capturas. El PDF es un resumen de compra, sin valor de boleta tributaria.

No hay cuenta autenticada de cliente, perfil editable ni endpoint para descargar comprobantes del comprador. Se conserva la autorización existente. Cualquier incorporación futura requiere primero un contrato del servidor con pruebas de propiedad por recurso.

## Validación

En Chromium sobre la compilación local se revisaron seis estados con API y datos de prueba aislados. El acceso inicial, historial, pago Yape, revisión, corrección y armado se comprobaron a 360, 390, 430, 768, 1024, 1440 y 1920 px. Se verificó un encabezado principal por vista, ausencia de desbordamiento horizontal del documento y altura de al menos 44 px en controles visibles de la zona privada. El foco volvió al título tras enviar la captura y la clave quedó oculta al emular impresión. Las capturas comparativas de 390 y 1440 px se guardaron en output/phase3. Quedan pendientes lectura asistida en dispositivos reales y conciliación en un entorno autorizado.

Comprobar el recorrido móvil con tests/browser.mjs tras la compilación. Ensayar el historial desde un navegador nuevo y otro ya utilizado, el reenvío por corrección, la impresión sin clave, el retorno de foco y el funcionamiento del resumen en anchos pequeños. Mantener separadas las pruebas simuladas de las validaciones reales de Auth, Storage y conciliación.
