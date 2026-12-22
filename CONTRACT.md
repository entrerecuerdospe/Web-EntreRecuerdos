# Contrato interno de POST /api · fase 02

JSON con action o multipart para archivos. Respuestas privadas sin caché. Los errores devuelven error y un código HTTP fuera de 2xx. Importes en céntimos PEN. Identificadores UUID salvo código visible de pedido. Consultar src/app/shop.ts y src/app/admin/model.ts para los tipos de respuesta.

## Comprador

- catalog inicia la cookie de invitado y entrega items, categories, settings públicos, descuentos y opiniones visibles. No incluye QR ni cuenta bancaria.
- create recibe name, phone, address si corresponde, notes, cart, idempotency UUID, method yape y total para contrastar con PostgreSQL. Cada entrada es {id,qty} o {box,products:[{id,qty}],message?}. El carrito admite 100 posiciones contando cajas y contenido. Reutilizar la misma clave y datos al reintentar. Devuelve la orden y el token privado.
- track recibe code y opcionalmente token cuando se usa otro navegador. Devuelve los estados y eventos del pedido autorizado. history solo devuelve resúmenes de la sesión. forget elimina la cookie de compra de este navegador. No revoca las claves de ticket.
- proof recibe code, token opcional, file y reference por multipart. review admite code, token opcional, rating y comment tras una entrega pagada. messages, send y seen gestionan la conversación del navegador.

## Personal autorizado

- login con email y password inicia la comprobación del segundo factor. mfa recibe factor y totp de la aplicación autenticadora. recover recibe email. reset requiere access_token, password y totp si ya existe un factor. logout cierra la sesión.
- dashboard devuelve datos según el rol. save admite table y data para categories, items, discounts, settings o reviews. remove archiva por id. upload recibe file público. signed recibe el id del comprobante privado y devuelve una URL temporal. Nunca enviar una ruta de Storage.
- update requiere code. Para resolver review enviar payment y proof_id vigente, más movement en una confirmación o reason en corrección o rechazo. Solo se acepta un cambio de estado por llamada entre payment, status, preparation y delivery_state. El gestor de pedidos también puede cambiar phone, address, internal o archived. reply, close y seen de soporte usan guest de la conversación.
- role recibe data con id de cuenta confirmada y role. Un valor null revoca acceso. role y save de settings necesitan también totp nuevo en el nivel superior. El servidor obtiene la identidad de Supabase Auth.
