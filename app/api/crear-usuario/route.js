import { getSupabaseAdmin } from '../../../lib/supabaseAdmin';
import { verificarSupervisor } from '../../../lib/verificarSupervisor';

export async function POST(req) {
  try {
    const admin = getSupabaseAdmin();
    const { error: errAuth, status } = await verificarSupervisor(req, admin);
    if (errAuth) return Response.json({ error: errAuth }, { status });

    const { email, password, nombre, rol, empresa } = await req.json();
    if (!email || !password || !nombre) {
      return Response.json({ error: 'Faltan campos obligatorios' }, { status: 400 });
    }

    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { nombre, rol },
    });
    if (error) throw error;

    const { error: perfilError } = await admin.from('profiles').upsert({
      id:                    data.user.id,
      nombre:                nombre.trim().toUpperCase(),
      rol:                   rol || 'tecnico',
      empresa:               empresa || null,
      activo:                true,
      must_change_password:  true,
    });
    if (perfilError) throw perfilError;

    return Response.json({ ok: true, id: data.user.id });
  } catch (err) {
    return Response.json({ error: err.message || String(err) }, { status: 400 });
  }
}
