// La URL y la clave "publishable" (anon) de Supabase son públicas por diseño:
// los datos los protege la seguridad por fila (supabase/schema.sql).
// Nunca pongas aquí la clave "service_role" ni una "sb_secret_".
export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL ?? '';
export const SUPABASE_KEY: string = import.meta.env.VITE_SUPABASE_KEY ?? '';
