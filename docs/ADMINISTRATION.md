# Operación de Entre Recuerdos

## Acceso inicial

1. En Supabase Auth configura la URL del sitio y permite exactamente la URL HTTPS de la tienda seguida de `/admin` para la recuperación. Deshabilita registros públicos si solo se usan cuentas internas.
2. En una instalación vacía comprueba que el correo aprobado esté reservado en first_admin. En Supabase Authentication → Users, usa Invite user para ese correo y configura el destino HTTPS /admin. Cuando se confirma la invitación, el disparador consume la reserva si aún no hay administradores. El registro normal no concede ese permiso.
3. Comprueba en admins que el UUID coincide con el usuario invitado y revisa el evento first_admin. Si ya existía una cuenta verificada, el propietario debe comprobar su UUID y asignar el rol en Accesos. Nunca publiques el correo ni la contraseña.
4. Abre `/admin`. Para definir o recuperar la contraseña usa «Olvidé mi contraseña» y el enlace de correo. El formulario de recuperación pide al menos 12 caracteres. Vuelve a iniciar sesión cuando expire la sesión y ciérrala al terminar.
5. Configura TOTP escaneando el QR privado en el primer acceso. Nunca compartas ese QR. Para revocar un permiso usa Accesos y cierra las sesiones en Auth. El servidor valida el rol al consultar o modificar información privada.

## Permisos tras aplicar la fase 02

- El propietario asigna roles a usuarios ya confirmados mediante su UUID en Accesos. Verifica la identidad por un canal independiente. La aplicación solicita un código TOTP nuevo para estos cambios y para Configuración. Evita revocar al último propietario desde la consola.
- Catálogo administra productos, categorías, cajas, imágenes y promociones. Pedidos gestiona preparación y entrega. Pagos revisa abonos y comprobantes. Atención responde conversaciones. El propietario conserva configuración, auditoría, reseñas, accesos, registro de reembolsos e historial de clientes agrupado por navegador.
- Para una cuenta nueva, invitar en Auth y completar la confirmación antes de asignar permisos. Si el usuario necesita establecer contraseña después de la asignación, usar recuperación. Probar el ciclo de invitación y recuperación en un entorno aislado antes de habilitar el acceso.

## Apertura de ventas

- En Configuración deja «Aceptar pedidos» desmarcado durante la preparación. Revisa la identidad de la tienda, los canales, los plazos de entrega y reserva, los cargos y los medios de pago oficiales. Comprueba el QR y los datos del receptor antes de publicar. Las imágenes del catálogo, logo y QR se publican. Nunca uses estos campos para comprobantes.
- Crea cajas y productos. Usa la misma unidad para capacidad y espacio. Cada variante con stock propio debe tener una ficha propia. Gestiona la categoría y la subcategoría desde Productos. Si se permite incluir el artículo y no se seleccionan cajas, será compatible con todas. Desactiva antes de archivar. Prioriza archivar frente a eliminar.
- En Inventario introduce el stock físico, incluidas las reservas. El disponible se calcula al restarlas. La confirmación convierte una reserva en venta. Al consultar la tienda se liberan reservas vencidas sin comprobante pendiente de verificación.
- Configura por artículo un descuento fijo unitario o porcentual, su cantidad mínima y las fechas en horario de Lima. Prevalece el descuento más favorable. En Ventas consulta el descuento histórico de cada ticket.
- Confirma los textos legales, condiciones y disponibilidad reales. Habilita la venta solo tras comprobar el recorrido completo en un entorno de pruebas.

## Operación diaria

- En Pagos revisa los comprobantes y las posibles coincidencias. Abre el enlace privado temporal sin compartirlo. Compara referencia, fecha, cuenta e importe con el movimiento recibido. Nunca apruebes solo por una imagen o un código. Introduce la referencia única del movimiento en la cuenta receptora al confirmar. No uses como referencia los tres dígitos de la captura. Si rechazas, escribe un motivo apto para el cliente y confirma antes que no hay ingreso por conciliar.
- En Pedidos y Tickets busca por código, cliente o WhatsApp. Guarda notas internas, actualiza el contacto y avanza pedidos pagados de armado a listo y completado. Solo se cancelan reservas pendientes o rechazadas. Cuando falte evidencia usa Pedir corrección. El panel registra reembolsos manuales y nunca mueve dinero. Archivar conserva el historial.
- Los filtros de ventas usan la fecha de creación del ticket en Lima. Los cobros solo incluyen pagos confirmados. El resumen incluye archivados por defecto.
- En Soporte selecciona la conversación, márcala como leída y responde. Las actualizaciones son periódicas mientras la pestaña permanece visible. En Reseñas publica solo opiniones autorizadas sin datos personales.
- Consulta Auditoría por código o responsable. Mantén el acceso restringido y evita registrar información sensible en notas o motivos.
