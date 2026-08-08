import { getSupabaseAdmin } from '../../../lib/supabaseAdmin';

export async function POST(req) {
  try {
    const { email: rawEmail, password, nombre, rol } = await req.json();
    if (!rawEmail || !password || !nombre) {
      return Response.json({ error: 'Faltan campos obligatorios' }, { status: 400 });
    }

    const email = rawEmail.includes('@') ? rawEmail : `${rawEmail}@pahosa.app`;
    const admin = getSupabaseAdmin();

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
      activo:                true,
      must_change_password:  true,
    });
    if (perfilError) throw perfilError;

    return Response.json({ ok: true, id: data.user.id });
  } catch (err) {
    return Response.json({ error: err.message || String(err) }, { status: 400 });
  }
}
