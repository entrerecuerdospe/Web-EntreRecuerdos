# Sistema de diseño · Fase 03

## Composición editorial · Fase 04

La portada mantiene la combinación Cormorant Garamond/DM Sans y los tokens existentes. El escaparate de categorías usa una retícula de 12 columnas con anchos alternos; las imágenes vienen del campo administrado de cada categoría y conservan el recorte proporcional del marco. En móvil la retícula pasa a dos columnas. El paso a paso deja las tarjetas iguales y se convierte en una lista editorial con ilustración, texto y etiqueta de paso en filas separadas. No se agregan colores de identidad, familias tipográficas ni dependencias.

La implementación en src/app/globals.css define los valores comunes. boutique.css contiene composiciones públicas. crear/builder.css y private.css resuelven compra y seguimiento. admin/admin.css usa una escala más compacta. Se mantiene un tema claro explícito.

## Color y lectura

| Token | Uso | Contraste calculado |
|---|---|---|
| --ivory #FDF8EE | Fondo original | Base |
| --paper #FFFCF7 | Superficies y formularios | Base |
| --ink #38282D | Texto general | 13.14 a 1 sobre marfil |
| --muted #705E62 | Información secundaria | 5.72 a 1 sobre marfil |
| --wine #88384C | Acciones, foco y énfasis | 7.30 a 1 sobre marfil, 7.73 a 1 con blanco |
| --rose #A75767 | Acento de marca | 4.72 a 1 sobre marfil |
| --blush y --mist | Separadores y bandas | Evitar texto claro encima |
| --success, --danger, --warning | Estados semánticos | Añadir texto explícito |

El borde de control #947E7B tiene contraste 3.71 a 1 sobre papel. Los cálculos corresponden a pares de colores, sin certificación de conformidad.

## Escala y disposición

- Cormorant Garamond 600 para la jerarquía editorial e itálica 600 para un énfasis en portada. DM Sans 400 y 600 para controles, importes y lectura. Fuentes locales, idioma es-PE, importes tabulares en soles.
- El cuerpo parte de 1 rem, interlineado 1.6. H1 general 2.6–4.65 rem, h2 2.2–3.35 rem, h3 1.55–2 rem. La portada adapta su titular por ancho.
- Espaciado común de 8, 16, 24, 32 y 48 px a tamaño base. Contenedor máximo de 80 rem y márgenes fluidos. Catálogo de cuatro, tres o dos columnas según ancho. Filtros apilados en celulares. Compra con resumen lateral que pasa a una acción inferior y diálogo en móvil.
- Radio de control --radius de .45 rem y elevación --float reservada para capas flotantes. Iconografía Lucide. No usar emoji como control.

## Componentes

- Shell comparte navegación, acceso directo al contenido, menú, indicador de carrito, chat y pie. El menú y el chat utilizan dialog nativo. Cierre por Escape y botones visibles. Los iconos de navegación tienen nombre accesible y ayuda nativa en escritorio. Ninguna instrucción esencial depende de un tooltip.
- .cta es la acción principal y .back la ruta secundaria. Controles activos con cambio de contraste y foco visible. Altura objetivo mínima de 44 px. Etiquetas visibles antes del campo, entradas de 16 px, mensajes de estado y errores junto a la operación. Conservar pegado y autocompletado donde corresponda.
- Collection, Photo y Price muestran ficha y precio por variante. Las miniaturas tienen selección programática. Los estados agotados añaden una etiqueta y omiten la compra. Si la consulta excluye artículos sin stock, solo se muestran los devueltos. Orden y filtros utilizan los parámetros de URL.
- Los componentes privados separan consulta, pago, preparación y entrega. No mostrar claves o datos de contacto en el listado. El panel separa navegación, filtros y acciones según el rol. Consultar BOX_BUILDER.md, CHECKOUT.md, ADMIN_PANEL.md y MOTION_SYSTEM.md.
- Verificar los cambios con tests/store-browser.mjs, tests/browser.mjs y tests/admin-browser.mjs sobre el HTML recién compilado. Los datos de prueba se interceptan en el navegador.

## Fase 05

Marfil #fdf8ee y papel #fffcf7 son superficies. Tinta #38282d, vino #88384c y baya #692337 definen lectura, acción y énfasis. Mantener DM Sans para controles y cifras tabulares. El titular usa --leading-display (1.09) con la escala fluida original. --leading-title (1.14) aporta espacio vertical en títulos de tienda, pedidos y gestión. La guía compacta dispone la ilustración junto al paso y su explicación. Revisar a 150 % y con fuentes alternativas.
