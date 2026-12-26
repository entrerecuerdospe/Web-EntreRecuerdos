# Arquitectura

Next.js App Router sirve páginas estáticas y POST /api. Los componentes consultan el servidor por acciones JSON o multipart. El servidor valida origen, sesión y formato. La función shop solo admite rutas específicas de Storage y PostgREST. Auth responde directamente al servidor Next.

PostgreSQL ejecuta commerce dentro de una transacción con bloqueo asesor. Cada variante es una fila de items con categoría relacionada y nombre histórico, compatibilidades y stock. Los importes se guardan en céntimos. La mejor promoción por unidad se aplica una vez. El pedido guarda líneas históricas y preferencias de pago. Reservar incrementa reserved. Aprobar descuenta stock y aumenta sold una vez. Rechazar permite reenvío. Al consultar se liberan reservas vencidas pendientes o rechazadas. Consulta DATABASE.md para las transiciones, contratos de reserva y restricciones.

Mensajes, pedidos y panel se actualizan mediante consultas periódicas. El chat identifica al navegador por cookie. El panel obtiene colecciones filtradas por rol. El registro de auditoría conserva acciones de gestión.

## Fase 05

El constructor mantiene selección y dedicatoria en el mismo cambio de estado. La ficha usa estimate y storedCart para contar el SKU dentro y fuera de cajas. El evento er-cart y pageshow actualizan la disponibilidad. La API conserva la autoridad final. Payment limita la vista previa al objeto File local, revoca la URL al reemplazar la imagen o desmontarse y no la incluye en impresión. El panel distingue una sesión que expiró durante una acción de un intento de MFA incorrecto.
