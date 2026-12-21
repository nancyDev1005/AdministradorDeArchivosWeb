# InventarioWeb
Pagina web sencilla para el control de archivos del area de sistemas de una agencia aduanal.

## Tickets de soporte

- `tickets.html` muestra las solicitudes y requiere iniciar sesión.
- `nuevo-ticket.html` es el formulario público para compartir con los empleados; permite elegir nombre y correo y no requiere iniciar sesión.
- Antes de compartir el formulario, ejecuta `database/tickets-rls.sql` en el SQL Editor de Supabase (vuelve a ejecutarlo para aplicar los campos, permisos y estados de cierre si ya habías configurado los tickets). El formulario guarda el tema de ayuda en `tickets.tema_ayuda`; el script agrega esa columna si hace falta. La vista pública solo expone los nombres y correos necesarios para el formulario; el acceso anónimo puede crear tickets con estado `nuevo` y el personal autenticado puede consultarlos, cambiar el estado a `nuevo` o `en revisión`, y cerrarlos con un comentario y fecha. El script agrega los campos de cierre y los permisos de actualización. También reemplaza las restricciones de estado y detalle para ajustarlas al formulario y corrige el límite horario del trigger `limitar_tickets` para usar la llave `correo_empleadoT`.
- El script no elimina tickets ni reemplaza políticas existentes; habilita RLS y agrega las políticas que falten. Revisa las políticas actuales antes de ejecutarlo, ya que otras políticas permisivas seguirán vigentes.
- La tabla `tickets` debe generar automáticamente `id` y `creado_en`.


