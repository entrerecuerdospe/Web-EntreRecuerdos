# Despliegue

El proyecto Supabase dedicado usa São Paulo. En instalaciones nuevas aisladas aplica supabase/migrations en orden. Antes de tocar una instalación existente sigue docs/DATABASE.md. Mantén las claves de servicio exclusivamente en infraestructura de servidor.

1. Configura NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY. Para desarrollo aislado puedes usar SUPABASE_SERVICE_ROLE_KEY solo en .env.local.
2. En producción usa SHOP_GATEWAY_TOKEN con 32 bytes aleatorios en hexadecimal. Despliega supabase/functions/shop/index.js reemplazando DEPLOY_SHA256 en memoria con el SHA-256 hexadecimal del token textual. La función autentica la cabecera x-shop-token y requiere verify_jwt=false. No publiques el token. La función ya desplegada no requiere repetir este paso salvo rotación o cambio de código.
3. Comprueba la vinculación de main al sitio existente entrerecuerdos. netlify.toml configura Node 24, npm run build y .next. Usa la integración Next.js de Netlify. No publiques .next como archivos estáticos. Mantén el token solo en producción. El modo LOCAL_THREADS se reserva al entorno local con loopback bloqueado.
4. En Supabase Auth configura la URL de destino de invitaciones en la ruta HTTPS /admin y agrega esa URL a las permitidas. Comprueba recepción y recuperación del correo.
5. Revisa el commit y estado ready en Netlify. Comprueba /, /crear, /ticket y /admin en sesión privada y verifica que el catálogo responde. Si falla una publicación, restaura una versión compatible con el esquema activo. Las migraciones se corrigen con otra migración.

Cuando la red local bloquea Git, la publicación por API de GitHub produce commits distintos del historial local. Para continuar desde la rama remota usa un clon nuevo y conserva el árbol local hasta comparar ambos.

## Puerta de salida de fase 02

La implementación es local. No ejecutar un despliegue automático desde este árbol. El historial local y el remoto tienen identificadores distintos. Comparar el árbol completo contra main de GitHub, integrar en una rama de revisión y evitar un push forzado.

1. Confirmar administrador propietario, compatibilidad del historial de migraciones y respaldo recuperable. Preparar un entorno aislado. No apuntar una preview al backend comercial.
2. Ensayar las cuatro migraciones desde cero y el cambio incremental desde la copia. Verificar Supabase Auth, segundo factor, Storage privado, función shop y cabecera de IP de Netlify. Ensayar inicio, renovación, revocación, recuperación y fallos de red.
3. Ejecutar las pruebas de PROGRESS.md. Probar desde conexiones independientes en una instancia desechable con supabase/tests/concurrency.mjs. Comprobar que no haya acceso cruzado con dos navegadores y que expiren las firmas. Verificar HTTPS y dominio efectivo.
4. Requerir autorización independiente para publicación. Bloquear tráfico hacia versiones antiguas, aplicar la actualización SQL y la API compatible coordinadamente. Invalidar despliegues antiguos con acceso al gateway. Si falla la transición, mantener el servicio en mantenimiento y seguir DATABASE.md.
5. Mantener ventas cerradas hasta validar datos comerciales, legales y de Yape y obtener autorización de apertura.
