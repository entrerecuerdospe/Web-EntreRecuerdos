# Seguridad y conservación

Las tablas comerciales tienen RLS y acceso limitado al servidor. La API valida la sesión con Auth y comprueba admins. Cookies HttpOnly, SameSite Lax y Secure en HTTPS. Los tickets requieren el navegador original o una clave aleatoria cuya huella se guarda en PostgreSQL. Evita copiar enlaces o claves en soporte.

Los comprobantes se decodifican y convierten a WebP. El bucket proofs es privado y los enlaces de revisión duran 120 segundos. No subir comprobantes al catálogo público. Los límites por minuto dependen de la IP facilitada por Netlify. La función shop valida un token de servidor independiente. Rota ese token reemplazando la huella y el valor de Netlify coordinadamente.

Para atender una solicitud de eliminación, verifica al titular por un canal acordado. Identifica las obligaciones de conservación antes de actuar. Archivar no borra datos. Tras autorización elimina objetos privados en Storage, depura referencias, mensajes y direcciones, anonimiza los datos personales del pedido y revisa auditoría y copias de respaldo. Registra la intervención sin copiar información personal. No hay borrado automático.

Ante una incidencia cierra ventas, revoca acceso en admins, cierra sesiones y revisa los registros. No registres cabeceras privadas, formularios ni cuerpos de solicitudes.