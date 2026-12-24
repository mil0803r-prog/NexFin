# Activar el inicio de sesión con Google (Supabase)

Sin estos pasos la app funciona como antes: sin cuentas y con los datos en el dispositivo.

1. **Proyecto:** crea un proyecto gratuito en https://supabase.com/dashboard.
2. **Base de datos:** en *SQL Editor*, pega todo `supabase/schema.sql` y pulsa *Run*.
3. **Google:** en https://console.cloud.google.com/auth/clients crea un cliente OAuth de tipo *Aplicación web*.
   - Origen autorizado: `https://nex-fin-inky.vercel.app`
   - URI de redirección: la *Callback URL* que muestra Supabase en *Authentication → Sign In / Providers → Google*.
4. **Supabase:** en esa misma pantalla de Google pega el *Client ID* y el *Client Secret* y actívalo.
5. **Direcciones:** en *Authentication → URL Configuration*, pon `https://nex-fin-inky.vercel.app` como *Site URL* y en *Redirect URLs*.
6. **Conectar la app:** pon la *Project URL* y la clave *publishable* en `src/config.ts`
   (o como `VITE_SUPABASE_URL` y `VITE_SUPABASE_KEY` en Vercel).

Nunca subas al repositorio la clave `service_role` / `sb_secret_…` ni el *Client Secret* de Google.
