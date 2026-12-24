# Inicio de sesión con Google (Supabase)

Proyecto **NexFin** (`gitospxafaicygwxasxv`). La tabla y la seguridad por fila ya están creadas
(`supabase/schema.sql`). Falta activar Google; hasta entonces la app guarda solo en el dispositivo.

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
4. **Encender el login** — en `src/config.ts`, cambia `LOGIN_ACTIVE` a `true`.

Nunca subas al repositorio la clave `service_role` / `sb_secret_…` ni el *Client Secret* de Google.
