# InventarioWeb
Pagina web sencilla para el control de archivos del area de sistemas de una agencia aduanal.

## Conexión con Supabase

Las páginas `empleados.html` y `equipos.html` consultan Supabase a través de la Data API y envían el token del usuario autenticado para que RLS aplique sus políticas. El directorio permite consultar y editar datos de empleados, incluida su cuenta de Office, y muestra los equipos asignados. La pantalla de equipos lee `equipos`, `empresas` y `empleados`, y permite crear y actualizar registros de `equipos`. La URL REST, la clave publishable y el dominio de login están en `database/supabase-config.js`; la clave publishable está diseñada para usarse en el navegador, pero no reemplaza las políticas de seguridad.



