// La URL y la clave "publishable" de Supabase son públicas por diseño:
// los datos los protege la seguridad por fila (supabase/schema.sql).
// Nunca pongas aquí la clave "service_role" ni una "sb_secret_".

/** Poner en true solo cuando Google ya esté activado en Supabase (ver SUPABASE.md). */
const LOGIN_ACTIVE: boolean = false;

export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL ?? (LOGIN_ACTIVE ? 'https://gitospxafaicygwxasxv.supabase.co' : '');
export const SUPABASE_KEY: string = import.meta.env.VITE_SUPABASE_KEY ?? (LOGIN_ACTIVE ? 'sb_publishable_mKryXvP4ZDpdzty4d7Q_ng_wTuklRTO' : '');
