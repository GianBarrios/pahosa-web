import { createClient } from '@supabase/supabase-js';

export function getSupabaseAdmin() {
  const url     = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!service) throw new Error('Falta SUPABASE_SERVICE_ROLE_KEY en variables de entorno');
  return createClient(url, service, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
