<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Entre Recuerdos
- Usa Node 24, npm y TypeScript estricto. Comprueba npm test, npm run lint, npm run typecheck y npm run build.
- Usa únicamente el proyecto dedicado. Nunca pongas datos de prueba en el esquema comercial.
- Cambios de SQL en migraciones nuevas. No publiques credenciales, datos de clientes ni imágenes de comprobantes.
- Lee docs/SECURITY.md y docs/ADMINISTRATION.md antes de cambiar permisos o estados.
## Transformación 360°
- Lee docs/AUDIT-2026-12-22.md y docs/REQUIREMENTS.md. La fase 1 es de diagnóstico. Espera aprobación del propietario para transformar y autorización separada para producción.
- Preserva cambios locales, marca y datos históricos. No inventes catálogo, precios ni políticas. Nuevas compras previstas solo en PEN con Yape y conciliación manual. Mantén privados los comprobantes.
- Antes de integrar, compara main remoto y migraciones reales. Verifica permisos y concurrencia en aislamiento. Documenta pruebas ejecutadas y límites.
