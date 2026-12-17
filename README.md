# InventarioWeb
Pagina web sencilla para el control de archivos del area de sistemas de una agencia aduanal.

## Conexión con Supabase

Las páginas `empleados.html` y `equipos.html` consultan Supabase a través de la Data API y envían el token del usuario autenticado para que RLS aplique sus políticas. La pantalla de equipos lee `equipos`, `empresas` y `empleados`, y permite actualizar registros de `equipos`. La URL REST, la clave publishable y el dominio de login están en `database/supabase-config.js`; la clave publishable está diseñada para usarse en el navegador, pero no reemplaza las políticas de seguridad.

El formulario acepta el nombre corto (por ejemplo, `nancy` o `sistemas`) y agrega `@gestorti.local`; también acepta el correo completo. Las cuentas deben existir previamente en Supabase Auth con sus respectivas contraseñas. Mantén RLS habilitado y crea políticas `SELECT` para el rol `authenticated` en `equipos`, `empresas` y `empleados`; para editar, configura además una política `UPDATE` en `equipos`. Nunca uses una clave `service_role` o Secret en archivos del navegador.

