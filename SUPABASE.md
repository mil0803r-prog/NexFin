# Inicio de sesión con Google (Supabase)

Proyecto **NexFin** (`gitospxafaicygwxasxv`). La tabla y la seguridad por fila ya están creadas
(`supabase/schema.sql`) y el acceso con Google está activado. Estos son los pasos que se siguieron.

1. **Google** — https://console.cloud.google.com/auth/clients
   - Si lo pide, completa la pantalla de consentimiento: nombre `NexFin`, usuarios *externos* y *publicar la app*.
   - Crea un cliente OAuth de tipo *Aplicación web*.
   - Origen autorizado: `https://nex-fin-inky.vercel.app`
   - URI de redirección: `https://gitospxafaicygwxasxv.supabase.co/auth/v1/callback`
2. **Supabase** — https://supabase.com/dashboard/project/gitospxafaicygwxasxv/auth/providers
   - Activa *Google* y pega el *Client ID* y el *Client Secret*.
   - Desactiva *Email*, para que solo se entre con Google.
3. **Direcciones** — https://supabase.com/dashboard/project/gitospxafaicygwxasxv/auth/url-configuration
   - *Site URL*: `https://nex-fin-inky.vercel.app`
   - *Redirect URLs*: `https://nex-fin-inky.vercel.app/**`
4. **Login encendido** — `LOGIN_ACTIVE` en `src/config.ts`.

Nunca subas al repositorio la clave `service_role` / `sb_secret_…` ni el *Client Secret* de Google.

## Notificaciones al celular
Ejecuta `supabase/migrations/avisos.sql` una vez (cambia la dirección del proyecto si usas otro) y despliega la función `supabase/functions/avisos` sin verificación de JWT. Las claves de envío se crean solas y quedan en la base de datos.
