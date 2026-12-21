# CRM Ropa · continuidad del trabajo

Antes de editar, lee `ESTADO.md`, revisa `git status -sb`, `git log -5 --oneline` y el diff local. Compara con `origin/main` actualizado si hay acceso. No sobrescribas trabajo pendiente. El README es una guía inicial, no el estado de producción.

## Mapa del proyecto
- Next.js App Router, React, Tailwind y Supabase. Las pantallas están en `src/app`, los elementos compartidos en `src/components` y la lógica de negocio en `src/lib`. El CRM no usa la base del ERP.
- Respeta los roles de `permisos.js` y las restricciones por tienda. Mantén la fecha de Lima con `useDiaLima.js` y `/api/hora`. WhatsApp se abre mediante enlaces, no hay confirmación de entrega.
- `CupoDiario.jsx` comparte los contadores de Catálogos y Cumpleaños. Consulta `envios.js` para registros y `cupo.js` para agregados. No confundir aperturas con marcas manuales.
- Prueba con `node --experimental-default-type=module --test *.test.mjs` y `npm run build` en Node 22 con entorno local configurado. No envíes mensajes reales como prueba.
- GitHub `LuccaNadotti-coder/crm-ropa`: `main` activa Vercel. Trabaja en rama separada y valida el SHA desplegado y las rutas afectadas.

## Cierre
Al cerrar cada cambio actualiza `ESTADO.md`: separa lo publicado, lo pendiente y los cambios externos (especialmente Supabase). Registra decisiones, pruebas, limitaciones y siguiente paso. No copies credenciales, datos personales ni archivos de entorno. No publiques sin autorización.
