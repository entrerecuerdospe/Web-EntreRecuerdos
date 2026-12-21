# Despliegue

El proyecto Supabase dedicado usa São Paulo. En instalaciones nuevas aplica supabase/migrations en orden. Mantén las claves de servicio exclusivamente en infraestructura de servidor.

1. Configura NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY. Para desarrollo aislado puedes usar SUPABASE_SERVICE_ROLE_KEY solo en .env.local.
2. En producción usa SHOP_GATEWAY_TOKEN con 32 bytes aleatorios en hexadecimal. Despliega supabase/functions/shop/index.js reemplazando DEPLOY_SHA256 en memoria con el SHA-256 hexadecimal del token textual. La función autentica la cabecera x-shop-token y requiere verify_jwt=false. No publiques el token. La función ya desplegada no requiere repetir este paso salvo rotación o cambio de código.
3. Vincula main del repositorio a entre-recuerdos-c1k6. netlify.toml configura Node 24, npm run build y .next. Usa la integración Next.js de Netlify. No publiques .next como archivos estáticos. Mantén el token solo en producción. El modo LOCAL_THREADS se reserva al entorno local con loopback bloqueado.
4. En Supabase Auth configura la URL de destino de invitaciones en la ruta HTTPS /admin y agrega esa URL a las permitidas. Comprueba recepción y recuperación del correo.
5. Revisa el commit y estado ready en Netlify. Comprueba /, /crear, /ticket y /admin en sesión privada y verifica que el catálogo responde. Si falla una publicación, revierte el commit con git revert y publica la corrección. Las migraciones se corrigen con otra migración.

Cuando la red local bloquea Git, la publicación por API de GitHub produce commits distintos del historial local. Para continuar desde la rama remota usa un clon nuevo y conserva el árbol local hasta comparar ambos.
