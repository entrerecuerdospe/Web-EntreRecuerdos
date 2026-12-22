# Seguridad y conservación

Las tablas comerciales tienen RLS y acceso limitado al servidor. La API valida la sesión con Auth y comprueba admins. Cookies HttpOnly, SameSite Lax y Secure en HTTPS. Los tickets requieren el navegador original o una clave aleatoria cuya huella se guarda en PostgreSQL. Evita copiar enlaces o claves en soporte.

Los comprobantes se decodifican y convierten a WebP. El bucket proofs es privado y los enlaces de revisión duran 120 segundos. No subir comprobantes al catálogo público. Los límites por minuto dependen de la IP facilitada por Netlify. La función shop valida un token de servidor independiente. Rota ese token reemplazando la huella y el valor de Netlify coordinadamente.

Para atender una solicitud de eliminación, verifica al titular por un canal acordado. Identifica las obligaciones de conservación antes de actuar. Archivar no borra datos. Tras autorización elimina objetos privados en Storage, depura referencias, mensajes y direcciones, anonimiza los datos personales del pedido y revisa auditoría y copias de respaldo. Registra la intervención sin copiar información personal. No hay borrado automático.

Ante una incidencia cierra ventas, revoca acceso en admins, cierra sesiones y revisa los registros. No registres cabeceras privadas, formularios ni cuerpos de solicitudes.

## Controles locales de fase 02

- Los permisos se resuelven en el servidor por operación. La API verifica el portador con Auth, el factor TOTP registrado y la sesión AAL2. No lee roles de metadatos editables. El SQL comprueba membresía vigente. Las sesiones previas de primer factor duran como máximo cinco minutos en la cookie del panel. El alta del primer factor debe supervisarse. Confirmar [TOTP en Supabase](https://supabase.com/docs/guides/auth/auth-mfa/totp), recuperación y revocación de cuentas en aislamiento antes de habilitarlo.
- La API filtra campos por acción, exige origen válido y limita tamaño y frecuencia. El carrito y la dedicatoria se guardan en sessionStorage de la pestaña. No almacena allí teléfonos, direcciones ni claves de seguimiento. Cerrar la sesión de compra elimina la cookie en ese navegador y el carrito de esa pestaña. Las claves privadas ya entregadas continúan válidas. Pendiente revocación individual y limpieza de otros dispositivos.
- Comprobantes de hasta 4 MiB y 20 megapíxeles. Extensión y tipo declarado deben coincidir con el contenido JPEG, PNG o WebP. Solo una imagen por archivo. Hasta diez envíos por orden. Solo se admite reenvío en rechazo o corrección. El verificador recibe una firma por ID autorizado, con acceso temporal a la imagen. Nunca compartir la URL firmada ni registrar la respuesta. Revisar en Storage la expiración y la caché efectiva, y conciliar objetos huérfanos antes de cualquier limpieza. Ver [buckets privados](https://supabase.com/docs/guides/storage/buckets/fundamentals).
- Comprobar el movimiento real en la cuenta receptora. [Yape documenta el código de tres dígitos](https://www.yape.com.pe/preguntas-frecuentes/yape-negocios/como-puedo-verificar-que-he-recibido-un-pago-por-yape). El código ayuda al contraste y nunca autentica al comprador. La referencia privada que ingresa el verificador es distinta.
- El token de gateway también interviene en la derivación HMAC de la clave privada por invitado e intento. Su rotación puede impedir que se reproduzca una respuesta antigua en un reintento. Las claves ya emitidas se contrastan por huella. Mantener sesión y revisar el historial ante respuestas perdidas.
- No mezclar versiones del API. Retirar el acceso de versiones anteriores de funciones o previews a las credenciales comerciales durante el cambio. Cerrar ventas no sustituye la suspensión de operaciones administrativas.
# Incidente de acceso administrativo · 2026-12-22

- Hallazgo: Supabase production no tenía `admins.role` ni la versión de `commerce` que lo devuelve en `dashboard`; `/api` respondía 503 y la interfaz retornaba al formulario. El problema no era una omisión deliberada de MFA.
- MFA permanece exigido en servidor: la API verifica el challenge TOTP, valida el token resultante por Auth y exige `aal2` además de la fila administrativa. Roles se leen de `public.admins`, no de metadatos editables.
- Se aplicaron las migraciones pendientes `catalog_cart` y `secure_operations` en orden. Preflight confirmó un administrador. Tras la migración, la fila existente queda como `owner` según el SQL existente; el RPC devuelve `owner` y RLS sigue activo en tablas privadas.
- La UI ahora separa errores 401/403 de indisponibilidad del servicio y ofrece reintento sin presentar un 503 como rechazo de MFA. Cambio local requiere publicación para estar activo.
- No se imprimieron ni cambiaron claves, factores o códigos. No se probó un inicio de sesión real con la cuenta de la propietaria; hacer esa última prueba personalmente sin compartir el código.
