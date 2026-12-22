# Panel administrativo · Fase 03

La guía de acceso, roles y apertura sigue en ADMINISTRATION.md. Esta página describe los cambios de interfaz sobre la lógica de la fase 02.

## Orientación

La captura inicial mostraba un acceso sin contexto de equipo. En pantallas pequeñas el menú anterior requería desplazar una fila horizontal. Las listas de pedidos e inventario mezclaban estados, precio y acciones en texto continuo. El comprobante se consultaba en una pestaña separada.

UI/UX Pro Max sugirió una barra lateral con búsqueda, tabla y detalle. El panel conserva el marfil y el vino, con DM Sans para cifras, etiquetas y acciones y Cormorant Garamond para encabezados. Los iconos Lucide acompañan texto visible. Por debajo de 55 rem, Secciones despliega las opciones autorizadas y Buscar y filtrar indica cuántos filtros están activos. Al navegar entre módulos el foco pasa al título. El acceso conserva usuarios, contraseña, recuperación y TOTP.

## Trabajo diario

- Resumen y Ventas calculan cobros confirmados y recuentos sobre los pedidos filtrados. Todos los estados despliega el desglose. Los filtros de fecha usan el horario de Lima. Limpiar filtros también incluye los pedidos archivados.
- Inventario, Cajas y Productos comparten búsqueda por nombre, categoría, variante y SKU. La tabla se reorganiza en móvil. Disponible significa stock físico menos reservas. Revisar también las categorías superiores para comprobar la visibilidad pública.
- En Pagos abrir un pedido y elegir Consultar comprobante. Solo el personal autorizado recibe el enlace temporal por ID. La comparación presenta el importe esperado, la referencia declarada, la hora y la imagen solicitada. La imagen en el panel se retira a los 110 segundos o al pulsar Ocultar imagen. La vista ampliada puede permanecer visible en una pestaña abierta y debe cerrarse manualmente.
- Confirmar abono exige la referencia receptora y marcar que se verificó el ingreso. Pedir corrección y Rechazar requieren un motivo visible para el cliente. Una última confirmación precede al envío de cualquiera de las tres decisiones. La revisión se asocia al comprobante vigente. Las coincidencias de imagen solo generan avisos. Los demás permisos y transiciones se comprueban en servidor.

## Validación local

Con Chromium, el build local y la API interceptada se inspeccionaron acceso, resumen, pagos, productos, inventario, cajas, descuentos, soporte, accesos, clientes y pedidos a 360, 390, 430, 768, 1024, 1440 y 1920 px. Sin desbordamientos horizontales ni errores de página observados en esas vistas. Se comprobó abrir y ocultar una imagen sintética de prueba, cambiar entre decisiones y rechazar un formulario de aprobación incompleto. No se confirmó ningún pago. Pasaron las cinco pruebas de admin.test.mjs y ESLint dirigido. Las capturas locales de comparación están en output/phase3.

Quedan por verificar los recorridos completos con servicios aislados de Auth y Storage, la caducidad efectiva de firmas y el uso con lectores de pantalla. Evitar capturas con datos reales. Para detalles de controles consultar SECURITY.md.
