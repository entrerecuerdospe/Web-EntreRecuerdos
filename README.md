# Entre Recuerdos

Tienda de regalos personalizados en Next.js con administración privada y pagos de verificación manual.

## Desarrollo
Node 24 y npm. Ejecuta `npm ci`, copia .env.example a .env.local y configura un entorno aislado según docs/DEPLOYMENT.md. Ejecuta `npm run dev`. La tienda parte cerrada. Sin conexión configurada el catálogo queda vacío y las escrituras se bloquean.

- Tienda en /, configuración de caja en /crear y seguimiento en /ticket.
- Panel en /admin. Consulta docs/ADMINISTRATION.md.
- Validación con `npm test`, `npm run lint`, `npm run typecheck` y `npm run build`.
- Tras compilar, ejecuta `node tests/browser.mjs` con Playwright y Chromium instalados. PW admite una ruta al módulo. La prueba intercepta las peticiones en memoria.
- Solo en una base desechable, aplica las migraciones y ejecuta supabase/tests/checkout.sql. La prueba paralela requiere Supabase local y TEST_SERVICE_KEY local. Ejecuta `node supabase/tests/concurrency.mjs`.

Consulta docs para diseño, requisitos, seguridad y despliegue. CONTRACT.md resume el protocolo interno.