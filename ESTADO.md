# CRM SFIDA · estado al 21 de diciembre de 2026

## Publicado en main y Vercel
- `22f5995`: Cumpleaños y Catálogos muestran aperturas de WhatsApp por tienda de la clienta, compartidas con Campañas. Aviso desde 32, pausa sugerida desde 40; no bloquea. No mide entregas, chats nuevos ni la cuota oficial. Despliegue verificado; capturas de prueba con datos de ejemplo, no sesión real de tienda.
- `ea2185f`: fecha del servidor vía `/api/hora`, día de Lima y actualización al cambiar el día. No volver a depender del reloj de la PC para cumpleaños.

## Cambio externo a Git
- Supabase CRM-SFIDA (no ERP): se corrigió `public.vista_cumpleanos` directamente en producción. La fecha inválida del 29 de febrero en años no bisiestos rompía la consulta. La vista usa Lima y cuenta el 1 de marzo en esos años. Se verificó la consulta. Falta versionar la definición efectiva; comprobarla antes de ejecutar SQL histórico o recrear la vista.

## Entrega de totales mensuales
- `719cf57` (rama de origen `zoe/totales-mes`). Resumen mensual de aperturas por tienda/origen en ambas pestañas, mes actual hasta hoy (Lima). No equivale al avance manual de catálogos ni al conteo de personas únicas de Reportes. Archivos: `src/components/CupoDiario.jsx`, `src/lib/cupo.js`, `src/lib/envios.js`, `cupo.test.mjs`.
- Pasaron 10 pruebas con `node --experimental-default-type=module --test *.test.mjs` y la compilación local con Node 22 y configuración de prueba. Falta validar con sesión real de tienda y administración. No publicar sin aprobación.

## Siguiente paso
Verificar con ambos roles que el total cambia con la tienda y que los días anteriores más hoy coinciden con las aperturas del mes. No sumar casillas manuales. Actualizar esta nota tras cada entrega y contrastar el estado de despliegue con el commit publicado.
