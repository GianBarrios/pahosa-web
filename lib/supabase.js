import { createClient } from '@supabase/supabase-js';

const supabaseUrl     = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

/**
 * Header Authorization con el token de la sesión actual, para llamar a las
 * rutas /api protegidas con verificarSesion (/api/drive-foto, /api/foto...).
 * Devuelve {} si no hay sesión.
 */
export async function headersDeSesion() {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {};
}
