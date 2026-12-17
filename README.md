# InventarioWeb
Pagina web sencilla para el control de archivos del area de sistemas de una agencia aduanal.

## Conexión con Supabase

La página `empleados.html` consulta la tabla `empleados` a través de la Data API de Supabase y envía el token del usuario autenticado para que RLS pueda aplicar sus políticas. La URL REST, la clave publishable y el dominio de login están en `database/supabase-config.js`; la clave publishable está diseñada para usarse en el navegador, pero no reemplaza las políticas de seguridad.

El formulario acepta el nombre corto (por ejemplo, `nancy` o `sistemas`) y agrega `@gestorti.local`; también acepta el correo completo. Las cuentas deben existir previamente en Supabase Auth con sus respectivas contraseñas. Mantén RLS habilitado y configura una política `SELECT` para el rol `authenticated`. Nunca uses una clave `service_role` o Secret en archivos del navegador.

