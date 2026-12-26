# Entre Recuerdos · Fase 02 · 22 de diciembre de 2026

**Resultado local probado. Pendiente integración con servicios reales aislados. Ventas cerradas.** No se desplegó, modificó el esquema remoto, creó infraestructura, cargó catálogo real ni cambió ninguna credencial. Se mantuvieron AGENTS.md y AUDIT-2026-12-22.md de la primera fase sin sobrescribirlos. Los cambios están en el árbol de trabajo sin commit. La copia e11778f indicada en la auditoría corresponde al estado previo.

## Resolución de la auditoría

| Hallazgo | Corrección local y límite |
|---|---|
| A1 · Reserva liberada durante revisión | Bloqueo de cancelación en review y correction. La transición de preparación exige abono conciliado. Historial separado de pago, pedido, preparación y entrega. |
| A2 · Pedidos duplicados | Clave por intención de compra, huella de la petición y restricción por sesión. Reintento idéntico devuelve la misma orden. El cliente guarda el carrito por pestaña. |
| A3 · Privilegios indivisibles | Cinco roles, verificación de segundo factor y confirmación reforzada para configuración y roles. Pruebas sintéticas. Falta ensayo con Auth real. |
| A4 · Conciliación duplicada | Referencia receptora única y revisión del comprobante vigente. El hash alerta. Confirmar con el negocio si la referencia real es alfanumérica de 6 a 80 caracteres y está disponible en todas las operaciones antes de abrir. |
| A5 · Historial remoto divergente | Comparación y procedimiento en DATABASE.md. Sigue pendiente la reconciliación efectiva. No se alteró el historial remoto. |

Catálogo con dos niveles, variantes por ficha y SKU, galería por enlaces, destacados y stock. Cajas con consumo ponderado, unidades máximas, compatibilidad, dedicatoria opcional y precio base. El carrito admite varias cajas e individuales. La interfaz conserva la identidad previa. El pago es Yape manual. Configuración de contacto, portada y reseñas existente, sin CMS general. Clientes agrupa compras por navegador. La identidad sigue siendo de invitado. No hay cuentas de comprador, CRM independiente ni alta de usuarios de Auth dentro del panel. Las invitaciones siguen en Supabase Auth. La gestión de roles requiere UUID confirmado.

## Verificación

- Se reconsultaron los conectores autorizados. Netlify ready, proyecto y función shop de Supabase activos, tablas públicas con RLS, cero funciones públicas ejecutables por anon o authenticated en el esquema inspeccionado. Bucket proofs privado sin políticas de acceso directo del cliente. Cero pedidos y artículos comerciales observados en las consultas agregadas. Las tres variables del sitio de la auditoría siguen presentes. Sin verificación de credenciales mediante compras reales.
- Node 24.15.0. npm.cmd test pasó 17/17. npm.cmd run lint, typecheck y build finalizaron correctamente con LOCAL_THREADS=1 y NEXT_TELEMETRY_DISABLED=1 locales. Advertencias de transformación TypeScript experimental y estrategia local de workers. Ninguna coincidencia literal del único secreto privado disponible en .env.local en los 17 chunks JS de .next/static. No equivale a una auditoría de todos los secretos.
- node --experimental-transform-types supabase/tests/local.mjs con PGLITE_MODULE apuntando a la instalación local existente de @electric-sql/pglite 0.3.16. No se añadió una dependencia. Las cuatro migraciones pasaron en PostgreSQL en memoria. cart.sql, checkout.sql y operations.sql pasaron con datos sintéticos. Incluyen permisos, dos compradores, rechazo de rol y correo sin verificar, reserva, sobreventa, compatibilidad, capacidad, precios, duplicados, cancelación bloqueada, corrección, referencia repetida, entrega y registro de devolución. El adaptador api.mjs recorrió Next POST, Sharp y las funciones SQL con Auth y Storage simulados. Seis solicitudes en cola en una sola conexión dieron una reserva y cinco rechazos por stock.
- Tras compilar, node tests/browser.mjs y node tests/admin-browser.mjs pasaron en Chromium con PW y PLAYWRIGHT_BROWSERS_PATH apuntando a la instalación existente. La primera prueba usa 375 × 812 y cubre carrito mixto, dedicatoria, límites, descuento por cantidad, recarga, reintento y envío hasta revisión. La segunda cubre acceso con MFA simulado, permisos visibles, alta de categoría y producto. Ambas interceptan la API.
- Pendiente ejecutar supabase/tests/concurrency.mjs en una instancia Supabase local desechable con TEST_DISPOSABLE=yes y TEST_SERVICE_KEY de esa instancia. No se ejecutó contra producción. No hay servicio PostgreSQL multiconexión ni Docker disponible en PATH. PGlite utiliza una conexión y tablas mínimas para representar Auth y Storage. No prueba el servicio HTTP de objetos, entrega de correo, MFA real, caducidad efectiva de enlaces, conciliación bancaria ni latencia y concurrencia reales.

## Archivos de fase 02

- src/app/admin/ — access.tsx, admin.test.mjs, catalog.tsx, model.ts, orders.tsx y panel.tsx.
- src/app/ — api/route.ts, crear/page.tsx, receipt.tsx, shell.tsx, shop.ts y ticket/page.tsx. Servidor en src/server/gateway.ts.
- supabase/migrations/ — 20261222010000_catalog_cart.sql y 20261222020000_secure_operations.sql. Propuestas locales exclusivamente.
- supabase/tests/ — api.mjs, cart.sql, checkout.sql, concurrency.mjs, local.mjs y operations.sql. tests/ — admin-browser.mjs, browser.mjs y gateway.test.mjs.
- CONTRACT.md y docs/ADMINISTRATION.md, ARCHITECTURE.md, DATABASE.md, DEPLOYMENT.md, PROGRESS.md y SECURITY.md.

## Decisiones previas a producción

Confirmar la identidad del propietario, el entorno de pruebas aislado, la referencia de conciliación real y el procedimiento ante pagos en corrección prolongada. Definir datos de las 16 líneas, capacidades, precios, disponibilidad, contacto, entrega, privacidad, conservación, devoluciones y reclamaciones. No hay aprobación implícita para publicar, abrir ventas o migrar el servicio comercial. Seguir DEPLOYMENT.md.

# Fase 03 · UI/UX Pro Max · 22 de diciembre de 2026

**Implementación local validada en Chromium con servicios aislados.** La tienda comercial y las migraciones remotas permanecen en su estado anterior. No se publicaron cambios. Se preservó el trabajo previo sin commit.

## Antes y después

Las primeras capturas mostraron una portada centrada en una sola caja, acceso individual poco visible, modelos sin fotografía presentados como texto, consulta de pedidos sin separación clara entre historial y búsqueda y navegación administrativa difícil de recorrer en móvil. En la validación corregimos el contraste entre el papel de la ilustración y el fondo, el recorte de filtros en teléfonos, el total móvil y la posición de Continuar en escritorio.

- Portada, navegación, pie, chat y sistemas visuales en src/app/page.tsx, shell.tsx, globals.css, boutique.css y public/brand. Se preservaron el logotipo y el favicon. Se añadió apple-icon.png. robots.ts y sitemap.ts apuntan por defecto al sitio verificado en la auditoría.
- Rutas /catalogo y /producto?id=… con filtros, búsqueda, orden, precio, variantes independientes, galería y compatibilidad en catalogo/, producto/, collection.tsx y cart.ts. Los enlaces y categorías dependen de los registros devueltos por la API.
- Constructor, carrito y checkout en crear/page.tsx y crear/builder.css. Pago y seguimiento en receipt.tsx, ticket/page.tsx y private.css. Panel en admin/admin.css, panel.tsx, catalog.tsx y orders.tsx. Se conservan el backend, el control de acceso y las restricciones de fase 02.
- Consultar BRAND.md, DESIGN_SYSTEM.md, BOX_BUILDER.md, CHECKOUT.md, ADMIN_PANEL.md, MOTION_SYSTEM.md y DECISIONS.md. Guía para Taste Skill en BRAND.md y MOTION_SYSTEM.md.

## Evidencia

Entorno local con Node 24, Chromium de Playwright, PW y PLAYWRIGHT_BROWSERS_PATH de la instalación existente. Los anchos de comprobación fueron 360, 390, 430, 768, 1024, 1440 y 1920 px. El directorio output/phase3 está ignorado por Git. Abrir index.html en ese directorio permite comparar 48 capturas de 20 vistas, incluidas cuatro vistas anteriores en dos anchos. La galería se comprobó decodificando las 48 imágenes en Chromium. Las vistas privadas y de producto con registros proceden exclusivamente de datos de prueba.

| Prueba | Resultado |
|---|---|
| npm.cmd test, lint, typecheck y build | 17/17 pruebas, los otros tres comandos terminaron con código 0. LOCAL_THREADS=1 solo para compilación local, con advertencia de Next sobre workers. |
| node tests/store-browser.mjs | 49 combinaciones de vista y ancho. Verificó inicio, tienda cerrada, filtros, búsqueda, galería, agotado, reintento, detalle y carrito. También Escape y retorno de foco al menú, chat, orientación horizontal con letra ampliada, movimiento reducido y enlaces de icono. |
| node tests/browser.mjs con ER_VISUAL=1 | 63 combinaciones del constructor y pago. Se revisaron capacidad, dedicatoria, contenido, acciones móviles, recarga, reintento, datos inválidos y comprobante hasta revisión. |
| node tests/admin-browser.mjs | Login y MFA simulados, creación de categoría y producto, límites de navegación del gestor de catálogo. |
| Revisión adicional con datos aislados durante desarrollo | 77 combinaciones en administración y 42 en consulta privada, pago y preparación. Se revisaron desbordamiento, cronología, foco y exclusión de clave en impresión. No se suman como casos únicos porque algunas vistas coinciden. |
| node --experimental-transform-types supabase/tests/local.mjs | Cuatro migraciones en memoria, tres suites SQL e integración de API con Auth y Storage simulados correctas. |

## Pendientes

- Faltan fotos y registros de venta reales para verificar recortes, orden comercial y cobertura. Las imágenes estáticas de portada son ilustraciones. Los precios de prueba no forman parte del catálogo.
- El comprador sigue siendo invitado. La aplicación no expone un perfil de cuenta editable ni permite descargar la captura enviada. Mantener el acceso restringido hasta tener autorización específica del servidor.
- Las pruebas no acreditan cumplimiento WCAG integral, compatibilidad física con lectores de pantalla, Safari, Firefox ni dispositivos reales. Pendientes rendimiento de campo, MFA y almacenamiento real, pruebas PostgreSQL multiconexión y confirmación del flujo Yape con el propietario.
- Antes de producción siguen vigentes las condiciones de salida de fase 02. Mantener ventas cerradas.
# Hotfix crítico · autenticación administrativa (2026-12-22)

- Causa confirmada en producción: el deploy `48ecc59` esperaba que el RPC `commerce('dashboard')` devolviera `role`. La tabla remota `admins` solo tenía `id`; el código convertía esa incompatibilidad en HTTP 503 y la UI mostraba el login.
- Supabase registraba `early_access`, `commerce` y `admin_invitation`, pero faltaban `catalog_cart` y su dependiente `secure_operations`. Netlify servía `48ecc59`; la Edge Function `shop` estaba activa y autorizaba el RPC. No se halló evidencia de que MFA rechazara el código.
- Preflight antes de modificar DB: una fila administrativa; estructura base compatible; sin pedidos en estados de pago incompatibles. Se aplicaron en orden `catalog_cart` y `secure_operations` mediante el flujo de migración de Supabase. Versiones remotas registradas: `20261222144538` y `20261222144553`.
- Verificación remota: `admins` devuelve un único rol `owner`; `commerce('dashboard')` devuelve `owner`; RLS sigue habilitado en `admins`, `categories`, `items`, `orders` y `proofs`.
- En código local, el estado de error de servicio ahora conserva el contexto de acceso y permite reintentar/cerrar sesión; la API rechaza cualquier rol fuera de la lista explícita. No se quitaron factores MFA ni se ampliaron permisos.
- Validación local: `npm.cmd test` (17/17), lint, typecheck y `next build --webpack` pasan. El build Turbopack estándar no pudo abrir sockets loopback por el sandbox (`EACCES`). No se ejecutó el browser harness: Playwright no está instalado; la prueba PGlite tampoco pudo arrancar porque falta `@electric-sql/pglite`.
- El acceso final con credenciales reales/AAL2 requiere que la propietaria entre en `/admin`; no compartir el código MFA. La migración de base ya está aplicada. Estado UI/API publicado después en el commit `c109041`; la prueba final con la cuenta real/AAL2 sigue pendiente.

# Taste Skill · Fase 04

- Se mantiene la identidad original y se refina el primer nivel de la portada: CTA más directo, categorías dinámicas con fotos administradas y una guía de compra en composición editorial asimétrica. No se inventan artículos ni fotografías. La base remota consultada tiene cero artículos activos y cero categorías.
- Auditoría visual mediante código y activos de marca completada; la inspección renderizada no pudo abrir Chromium/Edge en el sandbox (pipe del navegador se cerró). `next build --webpack` sí compiló el HTML; falta una inspección visual de navegador fuera del sandbox.
- Validación local tras los cambios: `npm.cmd test` (17/17), lint, typecheck y `next build --webpack` pasan. No se ha ejecutado el browser harness porque Playwright no está instalado.
- La capa visual inicial está publicada en producción desde el commit `c109041`. El complemento de movimiento está implementado localmente; falta revisión visual en navegador y publicacion.

## Movimiento editorial · complemento de fase 04

Se integraron reveals con IntersectionObserver, máscara para el hero/categorías, CTA magnético acotado, FLIP del selector del constructor, respuesta de resorte, crossfade de rutas, resumen comercial y elementos compartidos de fotografía con React ViewTransition. Sin dependencias nuevas. Las pruebas automatizadas y compilación de producción pasan; la captura local sigue pendiente porque el navegador del entorno cierra el pipe CDP. Consulta MOTION_SYSTEM.md para límites y refinamientos de fase 06.

## Fase 05 · revisión en rama independiente

- Base de producción revisada en `209fe01`. [Chromium antes del cambio](https://github.com/entrerecuerdospe/Web-EntreRecuerdos/actions/runs/51883490392) mostró la parte inferior de la g cortada, diferencias de píxeles al liberar clip-path, desbordamiento de 17 px al ampliar texto y un control de producto incompatible activo al elegir caja.
- [Validación de la corrección](https://github.com/entrerecuerdospe/Web-EntreRecuerdos/actions/runs/51883772831) en Ubuntu 24.04 con Node 24 y Playwright aislado. Pasaron 17 pruebas, lint, typecheck, compilación Webpack y los recorridos de navegador. El titular mantuvo tamaño y familia, sin diferencia al forzar clip-path a none en 320, 360, 390, 430, 768, 1024, 1280, 1440 y 1920 px. Capturas revisadas en 390, 768 y 1440 px.
- 63 vistas de tienda con API interceptada. Menú y chat con Escape, búsqueda, filtros, selección de foto, stock compartido, carrito, edición, dedicatoria, resumen móvil, validación de contacto, reintento idempotente y captura local antes del envío. La recepción muestra revisión. En el panel se simularon MFA, 503 y recuperación, rol de catálogo, creación de categorías y productos y expiración durante una acción.
- Límites pendientes de aceptación. Acceso AAL2 real por el titular, demás roles con servicios reales, conciliación Yape, contenido comercial definitivo, lector de pantalla, Safari, Firefox y rendimiento de campo. Sin cambios en la autorización de servidor, datos, ventas ni producción. Consultar MOTION_SYSTEM.md antes de la fase 06.
